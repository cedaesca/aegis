import { User } from 'src/users/entities/user.entity';

export interface InteractionContext {
  sender: User;
  isGroup: boolean;
  botJid: string;
  groupJid: string;
}
