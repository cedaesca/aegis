import { Boom } from '@hapi/boom';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import makeWASocket, {
  AnyMessageContent,
  useMultiFileAuthState,
  WASocket,
  DisconnectReason,
  ConnectionState,
  WAMessage,
} from '@whiskeysockets/baileys';
import { UsersService } from 'src/users/users.service';
import { WhatsappEvents } from './enums/whatsapp-events.enum';
import { CommandEvents } from 'src/command/enums/command-events.enum';

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  private socket: WASocket;
  private saveCreds: () => Promise<void>;

  private isSyncingGroupParticipants = true;

  public constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  public async onModuleInit() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_aegis');

    this.saveCreds = saveCreds;
    this.socket = makeWASocket({
      printQRInTerminal: true,
      auth: state,
    });

    this.registerEvents();
  }

  @OnEvent(CommandEvents.HANDLED_MESSAGE)
  public async sendText({
    jid,
    message,
    quoted,
  }: {
    jid: string;
    message: string;
    quoted: WAMessage;
  }) {
    this.sendMessage(jid, { text: message }, quoted);
  }

  @OnEvent(CommandEvents.HANDLED_REACTION)
  public async reactToMessage(
    jid: string,
    reaction: string,
    messageKey: object,
  ) {
    this.socket.sendMessage(jid, {
      react: {
        text: reaction,
        key: messageKey,
      },
    });
  }

  private async sendMessage(
    jid: string,
    content: AnyMessageContent,
    quoted?: WAMessage,
  ) {
    return this.socket.sendMessage(jid, content, { quoted });
  }

  private async registerEvents(): Promise<void> {
    this.socket.ev.on('messages.upsert', async (upsert) => {
      upsert.messages.forEach(async (message) => {
        const shouldHandleMessage = await this.shouldHandleMessage(message);

        if (!shouldHandleMessage) {
          return;
        }

        this.eventEmitter.emit(
          WhatsappEvents.IncomingMessage,
          message,
          this.isGroupMessage(message),
        );
      });
    });

    this.socket.ev.on('creds.update', this.saveCreds);

    this.socket.ev.on('connection.update', (update) =>
      this.connectionUpdateHandler(update),
    );
  }

  private async connectionUpdateHandler(
    updateEvent: Partial<ConnectionState>,
  ): Promise<void> {
    const { connection, lastDisconnect } = updateEvent;

    if (connection === 'close') {
      const shouldReconnect =
        (lastDisconnect.error as Boom)?.output?.statusCode !==
        DisconnectReason.loggedOut;

      this.logger.log(
        `Connection closed due to ${lastDisconnect.error}, reconnecting ${shouldReconnect}`,
      );

      if (shouldReconnect) {
        this.onModuleInit();
      }

      return;
    }

    if (connection === 'open') {
      this.syncGroupParticipants();

      this.logger.log('Opened connection');
    }
  }

  private async shouldHandleMessage(message: WAMessage): Promise<boolean> {
    const senderJid = message.key.remoteJid;
    const isGroupMessage = this.isGroupMessage(message);
    const isMe = message.key.fromMe;

    if (isMe || this.isSyncingGroupParticipants) {
      return false;
    }

    if (!isGroupMessage) {
      const doesSenderBelongsToGroup =
        await this.doesSenderBelongsToGroup(senderJid);

      if (!doesSenderBelongsToGroup) {
        return false;
      }
    }

    return true;
  }

  private isGroupMessage(message: WAMessage): boolean {
    return message.key.remoteJid.includes('-');
  }

  private async syncGroupParticipants() {
    this.logger.log('Syncing group participants');

    const groupMetadata = await this.socket.groupMetadata(
      this.configService.get<string>('GROUP_ID'),
    );

    const participants = groupMetadata.participants.map((participant) => {
      return {
        jid: participant.id,
        isAdmin: participant.admin === 'admin',
        phoneNumber: participant.id.split('@')[0],
      };
    });

    await this.usersService.createOrUpdateUsers(participants);

    this.isSyncingGroupParticipants = false;
  }

  private async doesSenderBelongsToGroup(senderJid: string): Promise<boolean> {
    const groupMetadata = await this.socket.groupMetadata(
      this.configService.get<string>('GROUP_ID'),
    );

    return groupMetadata.participants.some(
      (participant) => participant.id === senderJid,
    );
  }
}
