import { Module } from '@nestjs/common';
import { CommandService } from './command.service';
import { DiscoveryModule } from '@nestjs/core';
import { HelpModule } from './help/help.module';
import { CreditsModule } from './credits/credits.module';
import { AegisModule } from './aegis/aegis.module';
import { UsersModule } from 'src/users/users.module';
import { ReputationModule } from './reputation/reputation.module';
import { InviteModule } from './invite/invite.module';
import { WarnModule } from './warn/warn.module';
import { MuteModule } from './mute/mute.module';
import { UnmuteModule } from './unmute/unmute.module';
import { CleanseModule } from './cleanse/cleanse.module';

@Module({
  providers: [CommandService],
  imports: [
    DiscoveryModule,
    HelpModule,
    CreditsModule,
    AegisModule,
    UsersModule,
    ReputationModule,
    InviteModule,
    WarnModule,
    MuteModule,
    UnmuteModule,
    CleanseModule,
  ],
  exports: [CommandService],
})
export class CommandModule {}
