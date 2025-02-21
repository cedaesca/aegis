import { Module } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';
import { UsersModule } from 'src/users/users.module';

@Module({
  providers: [WhatsappService],
  exports: [WhatsappService],
  imports: [UsersModule],
})
export class WhatsappModule {}
