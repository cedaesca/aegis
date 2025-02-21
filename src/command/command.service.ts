import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Command } from './interfaces/command.interface';
import { DiscoveryService, Reflector } from '@nestjs/core';
import {
  COMMAND_NOT_FOUND_EMOJI,
  COMMAND_NOT_FOUND_MESSAGE,
  COMMAND_PUBLIC_ONLY_MESSAGE,
  IS_COMMAND_METAKEY,
} from './constants/general-constants';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { WAMessage } from '@whiskeysockets/baileys';
import Redis from 'ioredis';
import { REDIS_CLIENT_KEY } from 'src/redis/redis.constants';

@Injectable()
export class CommandService implements OnModuleInit {
  private commands = new Map<string, Command>();
  private readonly logger = new Logger(CommandService.name);

  constructor(
    private readonly discoveryService: DiscoveryService,
    private readonly reflector: Reflector,
    private readonly eventEmitter: EventEmitter2,
    @Inject(REDIS_CLIENT_KEY)
    private readonly redisClient: Redis,
  ) {}

  onModuleInit() {
    this.organizeCommands();
  }

  @OnEvent('whatsapp.message')
  public async handleIncomingMessage(
    message: WAMessage,
    isGroupMessage: boolean,
  ): Promise<void> {
    const senderJid = message.key.remoteJid;
    const incomingMessage = message.message.conversation;
    const commandName = incomingMessage.split(' ')[0].slice(1);
    const command = this.getCommand(commandName);

    if (!incomingMessage || !incomingMessage.startsWith('/')) {
      return;
    }

    if (!command) {
      if (isGroupMessage) {
        this.eventEmitter.emit(
          'whatsapp.commandHandled.reaction',
          senderJid,
          COMMAND_NOT_FOUND_EMOJI,
          message.key,
        );

        return;
      }

      this.eventEmitter.emit('whatsapp.commandHandled.message', {
        jid: senderJid,
        message: COMMAND_NOT_FOUND_MESSAGE,
      });

      return;
    }

    if (command.isPublicOnly() && !isGroupMessage) {
      this.eventEmitter.emit('whatsapp.commandHandled.message', {
        jid: senderJid,
        message: COMMAND_PUBLIC_ONLY_MESSAGE,
      });

      return;
    }

    const args = incomingMessage.split(' ').slice(1);

    this.logger.log(`Handling command ${commandName} with args ${args}`);

    const result = await command.execute(args);

    this.eventEmitter.emit('whatsapp.commandHandled.message', {
      jid: senderJid,
      message: result,
      quoted: message,
    });
  }

  public getCommand(name: string): Command | undefined {
    return this.commands.get(name);
  }

  public getCommands(): Command[] {
    return Array.from(this.commands.values());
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
