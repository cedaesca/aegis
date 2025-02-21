import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Reputation } from './entities/reputation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Reputation])],
})
export class UsersModule {}
