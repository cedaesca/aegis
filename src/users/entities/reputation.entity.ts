import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  Unique,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import { User } from './user.entity';
import * as moment from 'moment-timezone';

@Entity()
@Unique(['receiver', 'giver'])
export class Reputation {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, (user) => user.receivedReputations, {
    onDelete: 'CASCADE',
  })
  receiver: User;

  @ManyToOne(() => User, (user) => user.givenReputations, {
    onDelete: 'CASCADE',
  })
  giver: User;

  @Column()
  isPositive: boolean;

  @Column({ type: 'timestamp' })
  createdAt: Date;

  @Column({ type: 'timestamp' })
  updatedAt: Date;

  @BeforeInsert()
  setCreationDate() {
    this.createdAt = moment().tz('America/Caracas').toDate();
  }

  @BeforeInsert()
  @BeforeUpdate()
  updateTimestamp() {
    this.updatedAt = moment().tz('America/Caracas').toDate();
  }
}
