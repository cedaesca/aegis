import { Module } from '@nestjs/common';
import { MuteCommand } from './mute.command';
import { UsersModule } from 'src/users/users.module';

@Module({
  exports: [MuteCommand],
  providers: [MuteCommand],
  imports: [UsersModule],
})
export class MuteModule {}
