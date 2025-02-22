import { Module } from '@nestjs/common';
import { ReputationCommand } from './reputation.command';
import { UsersModule } from 'src/users/users.module';

@Module({
  providers: [ReputationCommand],
  exports: [ReputationCommand],
  imports: [UsersModule],
})
export class ReputationModule {}
