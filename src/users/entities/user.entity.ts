import {
  Column,
  PrimaryGeneratedColumn,
  OneToMany,
  Entity,
  ManyToOne,
  BeforeUpdate,
} from 'typeorm';
import { Reputation } from './reputation.entity';
import { Invite } from 'src/invites/entities/invite.entity';
import { Warning } from './warning.entity';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  jid: string;

  @Column({ unique: true })
  phoneNumber: string;

  @Column({ default: false })
  isAdmin: boolean;

  @OneToMany(() => Reputation, (reputation) => reputation.receiver)
  receivedReputations: Reputation[];

  @OneToMany(() => Reputation, (reputation) => reputation.giver)
  givenReputations: Reputation[];

  @ManyToOne(() => User, (user) => user.invitedUsers, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  invitedBy?: User;

  @OneToMany(() => User, (user) => user.invitedBy)
  invitedUsers: User[];

  @OneToMany(() => Invite, (invite) => invite.createdBy)
  invites: Invite[];

  @Column({ type: 'timestamp', nullable: true, default: null })
  blockedAt?: Date;

  @ManyToOne(() => User, (user) => user.blockedUsers, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  blockedBy?: User;

  @ManyToOne(() => Warning, (warning) => warning.givenBy, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  warnedUsers: User[];

  @ManyToOne(() => Warning, (warning) => warning.givenTo, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  warnings: Warning[];

  @OneToMany(() => User, (user) => user.blockedBy)
  blockedUsers: User[];

  @Column({ type: 'timestamp', nullable: true, default: null })
  leftAt?: Date;

  @Column({ type: 'timestamp', nullable: true, default: null })
  bannedAt?: Date;

  @ManyToOne(() => User, (user) => user.bannedUsers, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  bannedBy?: User;

  @OneToMany(() => User, (user) => user.bannedBy)
  bannedUsers: User[];

  @ManyToOne(() => User, (user) => user.mutedUsers, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  mutedBy?: User;

  @OneToMany(() => User, (user) => user.mutedBy)
  mutedUsers: User[];

  @Column({ type: 'timestamp', nullable: true, default: null })
  mutedAt?: Date;

  @Column({ type: 'timestamp', nullable: true, default: null })
  mutedUntil?: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt: Date;

  @BeforeUpdate()
  updateTimestamp() {
    this.updatedAt = new Date();
  }
}
