import { Module } from '@nestjs/common';
import { CleanseCommand } from './cleanse.command';
import { UsersModule } from 'src/users/users.module';

@Module({
  imports: [UsersModule],
  exports: [CleanseCommand],
  providers: [CleanseCommand],
})
export class CleanseModule {}
