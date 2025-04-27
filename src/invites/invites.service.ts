import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from 'src/users/entities/user.entity';
import { Invite } from './entities/invite.entity';
import { In, IsNull, Not, Repository } from 'typeorm';
import * as moment from 'moment-timezone';

@Injectable()
export class InvitesService {
  private inviter: User;

  public constructor(
    @InjectRepository(Invite)
    private readonly inviteRepository: Repository<Invite>,
  ) {}

  public setInviter(inviter: User): this {
    this.inviter = inviter;
    return this;
  }

  public async isPendingInvite(invitedPhoneNumber: string): Promise<boolean> {
    const pendingInvite = await this.inviteRepository.findOne({
      where: { invitedPhoneNumber, usedAt: null },
    });

    return !!pendingInvite;
  }

  public async createInvite(
    invitedPhoneNumber: string,
    systemInvite: boolean = false,
  ): Promise<Invite | boolean> {
    const [pendingInvite, alreadyInvited] = await Promise.all([
      this.inviteRepository.findOne({
        where: { invitedPhoneNumber, usedAt: null },
      }),
      this.inviteRepository.findOne({
        where: { invitedPhoneNumber, usedAt: Not(null) },
      }),
    ]);

    if (pendingInvite) {
      return false;
    }

    if (alreadyInvited && !systemInvite) {
      return false;
    }

    const invite = new Invite();

    invite.invitedPhoneNumber = invitedPhoneNumber;
    invite.createdBy = this.inviter;
    invite.isSystemInvite = systemInvite;

    await this.inviteRepository.save(invite);

    return invite;
  }

  public async deleteInvite(phoneNumber: string): Promise<boolean> {
    const invite = await this.inviteRepository.findOne({
      where: { invitedPhoneNumber: phoneNumber, createdBy: this.inviter },
    });

    if (!invite) {
      return false;
    }

    if (invite.usedAt) {
      return false;
    }

    const result = await this.inviteRepository.delete({
      invitedPhoneNumber: phoneNumber,
    });

    return result.affected > 0;
  }

  public async getInviterLatestIssuedInvitation(): Promise<Invite | null> {
    const latestInvite = await this.inviteRepository.findOne({
      where: { createdBy: this.inviter },
      order: { createdAt: 'DESC' },
    });

    if (!latestInvite) {
      return null;
    }

    return latestInvite;
  }

  public async getPendingInvite(
    invitedPhoneNumber: string,
  ): Promise<Invite | null> {
    const invite = await this.inviteRepository.findOne({
      where: { invitedPhoneNumber, usedAt: IsNull() },
      relations: ['createdBy'],
    });

    if (!invite) {
      return null;
    }

    return invite;
  }

  public async markInviteAsUsed(invite: Invite): Promise<Invite | null> {
    invite.usedAt = moment().toDate();

    await this.inviteRepository.save(invite);

    return invite;
  }

  public async getPendingInvitesByPhoneNumbers(
    invitedPhoneNumbers: string[],
  ): Promise<Invite[]> {
    return this.inviteRepository.find({
      where: {
        invitedPhoneNumber: In(invitedPhoneNumbers),
        usedAt: IsNull(),
      },
    });
  }
}
