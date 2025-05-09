import {
  BeforeUpdate,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity()
export class Warning {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, (user) => user.warnedUsers, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  givenBy?: User;

  @ManyToOne(() => User, (user) => user.warnings, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  givenTo: User;

  @Column({ type: 'varchar', length: 255 })
  reason: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt: Date;

  @BeforeUpdate()
  updateTimestamp() {
    this.updatedAt = new Date();
  }
}
