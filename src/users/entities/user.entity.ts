import { Column, PrimaryGeneratedColumn, OneToMany, Entity } from 'typeorm';
import { Reputation } from './reputation.entity';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  jid: string;

  @OneToMany(() => Reputation, (reputation) => reputation.receiver)
  receivedReputations: Reputation[];

  @OneToMany(() => Reputation, (reputation) => reputation.giver)
  givenReputations: Reputation[];

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt: Date;
}
