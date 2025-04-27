import { Module } from '@nestjs/common';
import { InvitesService } from './invites.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Invite } from './entities/invite.entity';
import { UsersModule } from 'src/users/users.module';

@Module({
  providers: [InvitesService],
  imports: [TypeOrmModule.forFeature([Invite]), UsersModule],
  exports: [InvitesService],
})
export class InvitesModule {}
