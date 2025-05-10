import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DiscoveryService, Reflector } from '@nestjs/core';
import {
  COMMAND_FORBIDDEN_EMOJI,
  COMMAND_NOT_FOUND_EMOJI,
  COMMAND_NOT_FOUND_MESSAGE,
  COMMAND_PUBLIC_ONLY_MESSAGE,
  IS_COMMAND_METAKEY,
} from './constants/general-constants';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { WAMessage } from '@whiskeysockets/baileys';
import Redis from 'ioredis';
import { REDIS_CLIENT_KEY } from 'src/redis/redis.constants';
import { CommandEvents } from './enums/command-events.enum';
import { WhatsappEvents } from 'src/whatsapp/enums/whatsapp-events.enum';
import { Command } from './core/command';
import { ReplyActionType } from './interfaces/reply-action.interface';
import { UsersService } from 'src/users/users.service';
import { ConfigService } from '@nestjs/config';
import { MUTED_USER_KEY_PREFIX } from 'src/users/users.constants';
import * as moment from 'moment-timezone';
import { MAX_WARNINGS } from './warn/warn.constants';

@Injectable()
export class CommandService implements OnModuleInit {
  private commands = new Map<string, Command>();
  private readonly logger = new Logger(CommandService.name);
  private readonly botJid: string;
  private readonly groupJid: string;
  private readonly autoBanSpamReason =
    'Spam mientras estaba muteado por el bot.';

  constructor(
    private readonly discoveryService: DiscoveryService,
    private readonly reflector: Reflector,
    private readonly eventEmitter: EventEmitter2,
    @Inject(REDIS_CLIENT_KEY)
    private readonly redisClient: Redis,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {
    this.botJid = this.configService.get<string>('BOT_JID');
    this.groupJid = this.configService.get<string>('GROUP_ID');
  }

  onModuleInit() {
    this.organizeCommands();
  }

  @OnEvent(WhatsappEvents.IncomingMessage)
  public async handleIncomingMessage(
    message: WAMessage,
    isGroupMessage: boolean,
  ): Promise<void> {
    const senderJid = message.key.remoteJid;
    let incomingMessage =
      message.message?.conversation ||
      message.message?.extendedTextMessage?.text;

    const commandName = incomingMessage?.split(' ')[0]?.slice(1);
    const command = this.getCommand(commandName);

    const sender = await this.usersService.getUserByJid(
      isGroupMessage ? message.key.participant : senderJid,
    );

    const isSenderAdmin = sender?.isAdmin;
    const isSenderBlocked = sender?.blockedAt ? true : false;
    const isSenderMuted = sender?.mutedAt ? true : false;

    if (isGroupMessage && isSenderMuted) {
      const isExpiredMute = moment().isAfter(moment(sender.mutedUntil));

      console.log('isExpiredMute', isExpiredMute);

      if (!isExpiredMute) {
        this.handleMutedUserMessage(message);
        return;
      }

      await this.usersService.unmuteUser(sender.jid);
    }

    if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid) {
      incomingMessage = this.replaceMentionWithJid(
        incomingMessage,
        message.message.extendedTextMessage.contextInfo.mentionedJid[0],
      );
    }

    if (!incomingMessage || !incomingMessage.startsWith('/')) {
      return;
    }

    if (isSenderBlocked) {
      return;
    }

    if (!command) {
      if (isGroupMessage) {
        this.eventEmitter.emit(
          CommandEvents.HANDLED_REACTION,
          senderJid,
          COMMAND_NOT_FOUND_EMOJI,
          message.key,
        );

        return;
      }

      this.eventEmitter.emit(CommandEvents.HANDLED_MESSAGE, {
        jid: senderJid,
        message: COMMAND_NOT_FOUND_MESSAGE,
      });

      return;
    }

    if (command.isAdminsOnly() && !isSenderAdmin) {
      this.eventEmitter.emit(
        CommandEvents.HANDLED_REACTION,
        senderJid,
        COMMAND_FORBIDDEN_EMOJI,
        message.key,
      );

      return;
    }

    if (command.isPublicOnly() && !isGroupMessage) {
      this.eventEmitter.emit(CommandEvents.HANDLED_MESSAGE, {
        jid: senderJid,
        message: COMMAND_PUBLIC_ONLY_MESSAGE,
      });

      return;
    }

    const isOnCooldown = await this.isOnCooldown(
      command,
      sender.jid,
      isGroupMessage,
    );

    if (isOnCooldown) {
      return;
    }

    const args = incomingMessage
      .split(' ')
      .slice(1)
      .filter((word) => word.length > 0);

    const result = await command.execute(args, {
      sender,
      isGroup: isGroupMessage,
      botJid: this.botJid,
      groupJid: this.groupJid,
    });

    this.setCooldown(command, sender.jid, isGroupMessage);

    if (isGroupMessage) {
      const replyAction = result.public ?? result.private;

      if (replyAction.type === ReplyActionType.Message) {
        this.eventEmitter.emit(CommandEvents.HANDLED_MESSAGE, {
          jid: senderJid,
          message: replyAction.text,
          quoted: message,
        });
      } else {
        this.eventEmitter.emit(
          CommandEvents.HANDLED_REACTION,
          senderJid,
          replyAction.text,
          message.key,
        );
      }

      return;
    }

    if (result.private.type === ReplyActionType.Reaction) {
      this.eventEmitter.emit(
        CommandEvents.HANDLED_REACTION,
        senderJid,
        result.private.text,
        message.key,
      );

      return;
    }

    this.eventEmitter.emit(CommandEvents.HANDLED_MESSAGE, {
      jid: senderJid,
      message: result.private.text,
      quoted: message,
    });
  }

  public getCommand(name: string): Command | undefined {
    return this.commands.get(name);
  }

  public getCommands(): Command[] {
    return Array.from(this.commands.values());
  }

  private replaceMentionWithJid(message: string, jid: string): string {
    return message.replace(/@(\d+)/g, jid);
  }

  private async setCooldown(
    command: Command,
    jid: string,
    isGroup: boolean,
  ): Promise<void> {
    const individualKey = this.getCooldownKey(command, jid);

    const groupKey = this.getCooldownKey(command, this.groupJid);

    let key = individualKey;

    let cooldown = null;

    if (isGroup && command.shouldEnforceGroupCooldown()) {
      key = groupKey;

      cooldown = command.getGroupCooldown();
    } else {
      cooldown = command.getPersonalCooldown();
    }

    if (!cooldown) {
      return;
    }

    this.redisClient.set(key, '1', 'EX', cooldown);
  }

  private async isOnCooldown(
    command: Command,
    jid: string,
    isGroup: boolean,
  ): Promise<boolean> {
    const individualKey = this.getCooldownKey(command, jid);

    const groupKey = this.getCooldownKey(command, this.groupJid);

    let key = individualKey;

    if (command.shouldEnforceGroupCooldown() && isGroup) {
      key = groupKey;
    }

    const exists = await this.redisClient.exists(key);

    if (exists === 1) {
      return true;
    }

    return false;
  }

  private getCooldownKey(command: Command, jid: string): string {
    return `cooldown:${command.getName()}:${jid}`;
  }

  private async handleMutedUserMessage(message: WAMessage) {
    const attemptsKey = `${MUTED_USER_KEY_PREFIX}:${message.key.participant}:attempts`;
    const attempts = +(await this.redisClient.get(attemptsKey));

    if (!attempts) {
      await this.redisClient.set(attemptsKey, 0, 'EX', 2 * 60);
    }

    this.redisClient.incr(attemptsKey);

    this.eventEmitter.emit(CommandEvents.MUTED_USER_MESSAGE_ATTEMPT, message);

    if (Number(attempts + 1) >= 3) {
      this.redisClient.del(attemptsKey);

      const bot = await this.usersService.getUserByJid(this.botJid);
      this.usersService.setUser(bot);

      await this.usersService.giveWarningToJid(
        message.key.participant,
        this.autoBanSpamReason,
      );

      this.eventEmitter.emit(
        CommandEvents.PARTICIPANT_WARNED_BY_AEGIS,
        message,
      );
    }

    const totalWarnings = await this.usersService.getWarningsCount(
      message.key.participant,
    );

    if (totalWarnings >= MAX_WARNINGS) {
      this.eventEmitter.emit(
        CommandEvents.MAX_WARNINGS_REACHED,
        message.key.participant,
      );
    }

    return;
  }

  private discoverCommands(): Command[] {
    const providers = this.discoveryService.getProviders();

    const providerInstances = providers.map((wrapper) => wrapper.instance);

    const commandInstances = providerInstances.filter((instance) => {
      if (!instance) {
        return;
      }

      return this.reflector.get(IS_COMMAND_METAKEY, instance.constructor);
    });

    return commandInstances;
  }

  private organizeCommands(): void {
    const commandInstances = this.discoverCommands();

    commandInstances.forEach((command) => {
      this.logger.log(`Registering command ${command.getName()}`);
      this.commands.set(command.getName(), command);
    });
  }
}
