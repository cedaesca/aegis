import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Reputation } from './entities/reputation.entity';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Reputation])],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
