import { Boom } from '@hapi/boom';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import makeWASocket, {
  AnyMessageContent,
  useMultiFileAuthState,
  WASocket,
  DisconnectReason,
  ConnectionState,
} from '@whiskeysockets/baileys';

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  private socket: WASocket;
  private saveCreds: () => Promise<void>;

  public constructor(private readonly eventEmitter: EventEmitter2) {}

  public async onModuleInit() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_aegis');

    this.saveCreds = saveCreds;
    this.socket = makeWASocket({
      printQRInTerminal: true,
      auth: state,
    });

    this.registerEvents();
  }

  public async sendMessage(jid: string, content: AnyMessageContent) {
    return this.socket.sendMessage(jid, content);
  }

  private async registerEvents(): Promise<void> {
    this.socket.ev.on('messages.upsert', (message) => {
      this.logger.log('New message received');
      this.eventEmitter.emit('whatsapp.message', message);
    });

    this.socket.ev.on('creds.update', this.saveCreds);

    this.socket.ev.on('connection.update', (update) =>
      this.connectionUpdateHandler(update),
    );
  }

  private connectionUpdateHandler(updateEvent: Partial<ConnectionState>): void {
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
      this.logger.log('Opened connection');
    }
  }
}
