import { Module } from '@nestjs/common';
import { UnmuteCommand } from './unmute.command';
import { UsersModule } from 'src/users/users.module';

@Module({
  exports: [UnmuteCommand],
  providers: [UnmuteCommand],
  imports: [UsersModule],
})
export class UnmuteModule {}
