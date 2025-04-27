import { Module } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';
import { UsersModule } from 'src/users/users.module';
import { InvitesModule } from 'src/invites/invites.module';

@Module({
  providers: [WhatsappService],
  exports: [WhatsappService],
  imports: [UsersModule, InvitesModule],
})
export class WhatsappModule {}
