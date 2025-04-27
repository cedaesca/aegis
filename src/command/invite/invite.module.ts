import { Module } from '@nestjs/common';
import { InviteCommand } from './invite.command';
import { InvitesModule } from 'src/invites/invites.module';
import { UsersModule } from 'src/users/users.module';

@Module({
  exports: [InviteCommand],
  providers: [InviteCommand],
  imports: [InvitesModule, UsersModule],
})
export class InviteModule {}
