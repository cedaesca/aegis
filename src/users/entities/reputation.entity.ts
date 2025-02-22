import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  Unique,
  BeforeUpdate,
} from 'typeorm';
import { User } from './user.entity';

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

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt: Date;

  @BeforeUpdate()
  updateTimestamp() {
    this.updatedAt = new Date();
  }
}
