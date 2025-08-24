import { Inject, Injectable } from '@nestjs/common';
import { User } from './entities/user.entity';
import { Reputation } from './entities/reputation.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsWhere, IsNull, Not, Repository } from 'typeorm';
import * as moment from 'moment-timezone';
import { ConfigService } from '@nestjs/config';
import { Warning } from './entities/warning.entity';
import { REDIS_CLIENT_KEY } from 'src/redis/redis.constants';
import Redis from 'ioredis';
import { MUTED_USER_KEY_PREFIX } from './users.constants';

@Injectable()
export class UsersService {
  private user?: User;

  constructor(
    @InjectRepository(Reputation)
    private readonly reputationRepository: Repository<Reputation>,
    @InjectRepository(Warning)
    private readonly warningRepository: Repository<Warning>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly configService: ConfigService,
    @Inject(REDIS_CLIENT_KEY)
    private readonly redisClient: Redis,
  ) {}

  public getUser(): User {
    return this.user;
  }

  public async createUser(properties: {
    jid: string;
    isAdmin: boolean;
    phoneNumber: string;
  }): Promise<User> {
    const user = new User();

    user.jid = properties.jid;
    user.isAdmin = properties.isAdmin;
    user.phoneNumber = properties.phoneNumber;

    await this.userRepository.save(user);

    return user;
  }

  public setUser(user: User): this {
    this.user = user;

    return this;
  }

  public async giveReputation(
    receiver: User,
    isPositive: boolean,
  ): Promise<void> {
    let reputation = await this.reputationRepository.findOne({
      where: { giver: this.user, receiver: receiver },
    });

    if (reputation) {
      reputation.isPositive = isPositive;
    } else {
      reputation = new Reputation();

      reputation.giver = this.user;
      reputation.receiver = receiver;
      reputation.isPositive = isPositive;
    }

    await this.reputationRepository.save(reputation);
  }

  public async getPositiveReputationCount(user: User): Promise<number> {
    return this.reputationRepository.count({
      where: { receiver: user, isPositive: true },
    });
  }

  public async getNegativeReputationCount(user: User): Promise<number> {
    return this.reputationRepository.count({
      where: { receiver: user, isPositive: false },
    });
  }

  public async getReputationCount(
    user: User,
  ): Promise<{ positive: number; negative: number }> {
    const [positiveReputations, negativeReputations] = await Promise.all([
      this.getPositiveReputationCount(user),
      this.getNegativeReputationCount(user),
    ]);

    return {
      positive: positiveReputations,
      negative: negativeReputations,
    };
  }

  public async deleteReputation(target: User): Promise<void> {
    await this.reputationRepository.delete({
      giver: this.user,
      receiver: target,
    });
  }

  public async createOrUpdateUsers(
    participants: {
      jid: string;
      isAdmin: boolean;
      phoneNumber: string;
    }[],
  ): Promise<User[]> {
    const users = await Promise.all(
      participants.map(async (participant) => {
        const user = await this.userRepository.findOne({
          where: { jid: participant.jid },
        });

        if (!user) {
          return this.createUser({
            jid: participant.jid,
            isAdmin: participant.isAdmin,
            phoneNumber: participant.phoneNumber,
          });
        }

        return user;
      }),
    );

    return users;
  }

  public async isAdmin(jid: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { jid },
    });

    if (!user) {
      return false;
    }

    return user.isAdmin;
  }

  public async getUserByJid(jid: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { jid },
    });
  }

  public async getUserByPhoneNumber(
    phoneNumber: string,
    whereOptions: FindOptionsWhere<User> = {},
  ): Promise<User | null> {
    return this.userRepository.findOne({
      where: { phoneNumber, ...whereOptions },
    });
  }

  public async blockUser(target: User): Promise<void> {
    target.blockedAt = new Date();
    target.blockedBy = this.user;

    this.userRepository.save(target);
  }

  public async unblockUser(target: User): Promise<void> {
    target.blockedAt = null;
    target.blockedBy = null;

    this.userRepository.save(target);
  }

  public async getTotalReputationGivenToday(): Promise<number> {
    const timezone = this.configService.get<string>('TZ');
    const startOfDay = moment().tz(timezone).startOf('day').toDate();
    const endOfDay = moment().tz(timezone).endOf('day').toDate();

    const count = await this.reputationRepository.count({
      where: { giver: this.user, createdAt: Between(startOfDay, endOfDay) },
    });

    return count;
  }

  public async getReceivedReputationFrom(
    target: User,
  ): Promise<Reputation | null> {
    return this.reputationRepository.findOne({
      where: { giver: target, receiver: this.user },
    });
  }

  public async getGivenReputationTo(target: User): Promise<Reputation | null> {
    return this.reputationRepository.findOne({
      where: { giver: this.user, receiver: target },
    });
  }

  public async markAsLeaverByJid(jid: string): Promise<boolean> {
    const now = moment().toDate();

    const user = await this.userRepository.findOne({
      where: { jid },
    });

    if (!user) {
      return false;
    }

    user.leftAt = now;
    await this.userRepository.save(user);

    return true;
  }

  public async isGroupMember(jid: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { jid },
    });

    if (!user || user?.leftAt || user?.blockedAt) {
      return false;
    }

    return true;
  }

  public async handleUserJoinedGroup(
    jid: string,
    phoneNumber: string,
    inviter: User = null,
  ): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { jid },
    });

    if (!user) {
      return this.createUser({
        jid,
        isAdmin: false,
        phoneNumber,
      });
    }

    user.leftAt = null;
    user.blockedAt = null;

    if (inviter) {
      user.invitedBy = inviter;
    }

    await this.userRepository.save(user);

    return user;
  }

  public async getAllAdmins(): Promise<User[]> {
    const botJid = this.configService.get<string>('BOT_JID');

    return this.userRepository.find({
      where: { isAdmin: true, jid: Not(botJid) },
    });
  }

  public async getIsUserInGroupByPhoneNumber(
    phoneNumber: string,
  ): Promise<User | null> {
    return this.userRepository.findOne({
      where: {
        phoneNumber,
        leftAt: IsNull(),
        bannedAt: IsNull(),
      },
    });
  }

  public async markUserAsBanned(
    targetJid: string,
    issuedByJid: string,
  ): Promise<User> {
    const [banner, banned] = await Promise.all([
      this.userRepository.findOneBy({ jid: issuedByJid }),
      this.userRepository.findOneBy({ jid: targetJid }),
    ]);

    banned.bannedAt = moment().toDate();
    banned.bannedBy = banner;

    await this.userRepository.save(banned);

    return banned;
  }

  public async giveWarningToJid(
    targetJid: string,
    reason: string,
  ): Promise<Warning | null> {
    const target = await this.userRepository.findOneBy({ jid: targetJid });

    if (target.isAdmin) {
      return null;
    }

    const warning = new Warning();
    warning.givenTo = target;
    warning.givenBy = this.user;
    warning.reason = reason;

    await this.warningRepository.save(warning);

    return warning;
  }

  public async giveWarningToPhoneNumber(
    targetPhoneNumber: string,
    reason: string,
  ): Promise<Warning | null> {
    const target = await this.userRepository.findOneBy({
      phoneNumber: targetPhoneNumber,
    });

    if (target.isAdmin) {
      return null;
    }

    const warning = new Warning();
    warning.givenTo = target;
    warning.givenBy = this.user;
    warning.reason = reason;

    await this.warningRepository.save(warning);

    return warning;
  }

  public async removeWarningFrom(
    targetJid: string,
    warningId: number,
  ): Promise<boolean> {
    const target = await this.userRepository.findOneBy({ jid: targetJid });

    const warning = await this.warningRepository.findOneBy({
      id: warningId,
      givenTo: target,
    });

    if (!warning) {
      return false;
    }

    await this.warningRepository.delete(warningId);

    return true;
  }

  public async getUserWarningsByJid(targetJid: string): Promise<Warning[]> {
    const target = await this.userRepository.findOneBy({ jid: targetJid });

    if (!target) {
      return [];
    }

    const warnings = await this.warningRepository.find({
      where: { givenTo: target },
      relations: { givenBy: true },
    });

    return warnings;
  }

  public async getUserWarningsByPhoneNumber(
    targetPhoneNumber: string,
  ): Promise<Warning[]> {
    const target = await this.userRepository.findOneBy({
      phoneNumber: targetPhoneNumber,
    });

    if (!target) {
      return [];
    }

    const warnings = await this.warningRepository.find({
      where: { givenTo: target },
      relations: { givenBy: true },
    });

    return warnings;
  }

  public async getWarningsCount(targetJid: string): Promise<number> {
    const target = await this.userRepository.findOneBy({ jid: targetJid });

    if (!target) {
      return 0;
    }

    const warningsCount = await this.warningRepository.count({
      where: { givenTo: target },
    });

    return warningsCount;
  }

  public async removeWarningByJid(
    targetJid: string,
    warningId: number,
  ): Promise<Warning | null> {
    const target = await this.userRepository.findOneBy({ jid: targetJid });

    if (!target) {
      return null;
    }

    const warning = await this.warningRepository.findOneBy({
      id: warningId,
      givenTo: target,
    });

    if (!warning) {
      return null;
    }

    await this.warningRepository.delete(warningId);

    return warning;
  }

  public async removeWarningByPhoneNumber(
    targetPhoneNumber: string,
    warningId: number,
  ): Promise<Warning | null> {
    const target = await this.userRepository.findOneBy({
      phoneNumber: targetPhoneNumber,
    });

    if (!target) {
      return null;
    }

    const warning = await this.warningRepository.findOneBy({
      id: warningId,
      givenTo: target,
    });

    if (!warning) {
      return null;
    }

    await this.warningRepository.delete(warningId);

    return warning;
  }

  public async muteUser(
    targetJid: string,
    hours: number,
  ): Promise<User | null> {
    const target = await this.userRepository.findOneBy({ jid: targetJid });

    if (!target) {
      return null;
    }

    target.mutedAt = moment().toDate();
    target.mutedBy = this.user;
    target.mutedUntil = moment().add(hours, 'hours').toDate();

    await Promise.all([
      await this.userRepository.save(target),
      this.redisClient.set(
        `${MUTED_USER_KEY_PREFIX}:${targetJid}`,
        '1',
        'EX',
        hours * 60 * 60,
      ),
      this.redisClient.set(
        `${MUTED_USER_KEY_PREFIX}:${targetJid}:attempts`,
        0,
        'EX',
        2 * 60,
      ),
    ]);

    return target;
  }

  public async unmuteUser(targetJid: string): Promise<User | null> {
    const target = await this.userRepository.findOneBy({ jid: targetJid });

    if (!target) {
      return null;
    }

    target.mutedAt = null;
    target.mutedBy = null;
    target.mutedUntil = null;

    await Promise.all([
      await this.userRepository.save(target),
      this.redisClient.del(`${MUTED_USER_KEY_PREFIX}:${targetJid}`),
      this.redisClient.del(`${MUTED_USER_KEY_PREFIX}:${targetJid}:attempts`),
    ]);

    return target;
  }

  public async getUsersWithNoReputationActivity(
    months: number | null = null,
  ): Promise<User[]> {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .where('user.bannedAt IS NULL')
      .andWhere('user.leftAt IS NULL');

    qb.andWhere((qbSub) => {
      const sub = qbSub
        .subQuery()
        .select('DISTINCT rep.receiverId')
        .from(Reputation, 'rep')
        .where('rep.receiverId IS NOT NULL')
        .getQuery();

      return 'user.id NOT IN ' + sub;
    });

    if (months !== null) {
      const threshold = moment().subtract(months, 'months').toDate();
      qb.andWhere('user.createdAt <= :threshold', { threshold });
    }

    return qb.getMany();
  }
}
