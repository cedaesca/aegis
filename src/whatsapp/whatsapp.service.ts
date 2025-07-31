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
  WAMessageStubType,
} from '@whiskeysockets/baileys';
import { UsersService } from 'src/users/users.service';
import { WhatsappEvents } from './enums/whatsapp-events.enum';
import { CommandEvents } from 'src/command/enums/command-events.enum';
import { User } from 'src/users/entities/user.entity';
import { InvitesService } from 'src/invites/invites.service';
import { Invite } from 'src/invites/entities/invite.entity';

const qrcode = require('qrcode-terminal');

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  private socket: WASocket;
  private saveCreds: () => Promise<void>;

  private isSyncingGroupParticipants = true;
  private groupId: string;

  public constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
    private readonly invitesService: InvitesService,
  ) {}

  public async onModuleInit() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_aegis');

    this.groupId = this.configService.get<string>('GROUP_ID');

    this.saveCreds = saveCreds;
    this.socket = makeWASocket({ auth: state });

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
      react: { text: reaction, key: messageKey },
    });
  }

  @OnEvent(CommandEvents.MAX_WARNINGS_REACHED)
  public async handleMaxWarningsReachedEvent(
    participantJid: string,
  ): Promise<void> {
    this.socket.sendMessage(this.groupId, {
      text: `El participante @${this.getPhoneNumberFromJid(
        participantJid,
      )} ha sido expulsado del grupo por exceder el límite de advertencias.`,
      mentions: [participantJid],
    });

    this.removeParticipant(participantJid);
  }

  @OnEvent(CommandEvents.REMOVE_PARTICIPANT)
  public async removeParticipant(participantJid: string): Promise<void> {
    this.socket.groupParticipantsUpdate(
      this.groupId,
      [participantJid],
      'remove',
    );
  }

  @OnEvent(WhatsappEvents.InvitationCreated)
  public async handleInvitationCreatedEvent(invite: Invite) {
    const pendingMembersList = await this.getPendingMembersList();

    const invitedParticipant = pendingMembersList.find((member) => {
      const memberPhoneNumber = this.getPhoneNumberFromJid(member.jid);

      return memberPhoneNumber === invite.invitedPhoneNumber;
    });

    if (!invitedParticipant) {
      return;
    }

    this.approvePendingInvite(invitedParticipant.jid, invite);
  }

  @OnEvent(CommandEvents.MUTED_USER_MESSAGE_ATTEMPT)
  public async deleteMutedUserMessage(message: WAMessage): Promise<void> {
    this.socket.sendMessage(this.groupId, {
      delete: {
        remoteJid: this.groupId,
        fromMe: false,
        id: message.key.id,
        participant: message.key.participant,
      },
    });
  }

  @OnEvent(CommandEvents.PARTICIPANT_WARNED_BY_AEGIS)
  public async broadcastWarningMessage(message: WAMessage): Promise<void> {
    this.socket.sendMessage(this.groupId, {
      text: `El participante @${this.getPhoneNumberFromJid(message.key.participant)} ha sido advertido por el bot debido a spam mientras estaba muteado.`,
      mentions: [message.key.participant],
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

        if (this.isParticipantLeftEvent(message)) {
          return this.handleParticipantLeft(message);
        }

        if (this.isParticipantAddedEvent(message)) {
          return this.handleParticipantJoinedGroup(message);
        }

        if (this.isParticipantWaitingForApprovalEvent(message)) {
          return this.handleWaitingList(message);
        }

        if (this.isParticipantKickedEvent(message)) {
          return this.handleParticipantKicked(message);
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
    const { connection, lastDisconnect, qr } = updateEvent;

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
      this.syncPendingMembersList();

      this.logger.log('Opened connection');
    }

    if (qr) {
      qrcode.generate(qr, { small: true });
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
        await this.usersService.isGroupMember(senderJid);

      if (!doesSenderBelongsToGroup) {
        return false;
      }
    }

    return true;
  }

  private async getPendingMembersList(): Promise<{ [key: string]: string }[]> {
    const list = await this.socket.groupRequestParticipantsList(
      this.configService.get<string>('GROUP_ID'),
    );

    return list;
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
        phoneNumber: this.getPhoneNumberFromJid(participant.id),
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

  private async handleParticipantLeft(message: WAMessage) {
    const groupId = message.key.remoteJid;

    if (groupId !== this.groupId) {
      return;
    }

    this.usersService.markAsLeaverByJid(message.key.participant);
  }

  private async handleParticipantKicked(message: WAMessage) {
    const groupId = message.key.remoteJid;

    if (groupId !== this.groupId) {
      return;
    }

    const kickedParticipantJid = message.messageStubParameters.find((param) => {
      if (param.includes('@s.whatsapp.net')) {
        return param;
      }
    });

    const kickedByJid = message.key.participant;

    this.usersService.markUserAsBanned(kickedParticipantJid, kickedByJid);
  }

  private async handleParticipantJoinedGroup(
    message: WAMessage,
  ): Promise<User | boolean> {
    const groupId = message.key.remoteJid;

    if (groupId !== this.groupId) {
      return false;
    }

    const jid = message.messageStubParameters.find((param) => {
      if (param.includes('@s.whatsapp.net')) {
        return param;
      }
    });

    const phoneNumber = this.getPhoneNumberFromJid(jid);

    const user = this.usersService.handleUserJoinedGroup(jid, phoneNumber);

    return user;
  }

  private isParticipantLeftEvent(message: WAMessage): boolean {
    return (
      message.messageStubType === WAMessageStubType.GROUP_PARTICIPANT_LEAVE
    );
  }

  private isParticipantAddedEvent(message: WAMessage): boolean {
    return message.messageStubType === WAMessageStubType.GROUP_PARTICIPANT_ADD;
  }

  private isParticipantWaitingForApprovalEvent(message: WAMessage): boolean {
    return (
      message.messageStubType ===
      WAMessageStubType.GROUP_MEMBERSHIP_JOIN_APPROVAL_REQUEST_NON_ADMIN_ADD
    );
  }

  private isParticipantKickedEvent(message: WAMessage): boolean {
    return (
      message.messageStubType === WAMessageStubType.GROUP_PARTICIPANT_REMOVE
    );
  }

  private async handleWaitingList(message: WAMessage): Promise<void> {
    const groupId = message.key.remoteJid;

    if (groupId !== this.groupId) {
      return;
    }

    const isCreated = message.messageStubParameters.find((param) => {
      if (param.includes('created')) {
        return param;
      }
    });

    if (!isCreated) {
      return;
    }

    const newMemberJid = message.messageStubParameters.find((param) => {
      if (param.includes('@s.whatsapp.net')) {
        return param;
      }
    });

    const phoneNumber = this.getPhoneNumberFromJid(newMemberJid);

    const pendingInvite =
      await this.invitesService.getPendingInvite(phoneNumber);

    if (!pendingInvite) {
      return;
    }

    this.approvePendingInvite(newMemberJid, pendingInvite);
  }

  private async approvePendingInvite(
    newMemberJid: string,
    invite: Invite,
  ): Promise<void> {
    const inviter = invite.createdBy;
    const inviterPhoneNumber = await this.getPhoneNumberFromJid(inviter.jid);
    const groupAdmins = await this.usersService.getAllAdmins();

    const adminsJids = groupAdmins
      .map((admin) => admin.jid)
      .filter((jid) => jid !== inviter.jid);

    await this.usersService.handleUserJoinedGroup(
      newMemberJid,
      invite.invitedPhoneNumber,
      inviter,
    );

    await this.invitesService.markInviteAsUsed(invite);

    await this.socket.groupRequestParticipantsUpdate(
      this.groupId,
      [newMemberJid],
      'approve',
    );

    await this.socket.sendMessage(this.groupId, {
      text: `@${invite.invitedPhoneNumber} ha sido invitado al grupo por @${inviterPhoneNumber}\n\nRecuerda leer las reglas disponibles en la descripción del grupo.`,
      mentions: [newMemberJid, inviter.jid, ...adminsJids],
    });
  }

  private getPhoneNumberFromJid(jid: string): string {
    return jid.split('@')[0];
  }

  private async syncPendingMembersList() {
    const pendingMembersList = await this.getPendingMembersList();
    let totalInvitesHandled = 0;

    if (pendingMembersList.length === 0) {
      this.logger.log('No pending members to sync');

      return;
    }

    for (const member of pendingMembersList) {
      const phoneNumber = this.getPhoneNumberFromJid(member.jid);

      const pendingInvite =
        await this.invitesService.getPendingInvite(phoneNumber);

      if (!pendingInvite) {
        continue;
      }

      this.approvePendingInvite(member.jid, pendingInvite);
      totalInvitesHandled++;
    }

    this.logger.log(`Total waitlist members handled: ${totalInvitesHandled}`);
  }
}
