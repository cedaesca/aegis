import { Module } from '@nestjs/common';
import { AegisCommand } from './aegis.command';
import { UsersModule } from 'src/users/users.module';

@Module({
  providers: [AegisCommand],
  exports: [AegisCommand],
  imports: [UsersModule],
})
export class AegisModule {}
