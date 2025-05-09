import { Module } from '@nestjs/common';
import { WarnCommand } from './warn.command';
import { UsersModule } from 'src/users/users.module';

@Module({
  providers: [WarnCommand],
  exports: [WarnCommand],
  imports: [UsersModule],
})
export class WarnModule {}
