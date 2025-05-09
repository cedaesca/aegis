import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Reputation } from './entities/reputation.entity';
import { UsersService } from './users.service';
import { Warning } from './entities/warning.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Reputation, Warning])],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
