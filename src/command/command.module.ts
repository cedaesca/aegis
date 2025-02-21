import { Module } from '@nestjs/common';
import { CommandService } from './command.service';
import { DiscoveryModule } from '@nestjs/core';
import { HelpModule } from './help/help.module';
import { CreditsModule } from './credits/credits.module';
import { AegisModule } from './aegis/aegis.module';
import { UsersModule } from 'src/users/users.module';

@Module({
  providers: [CommandService],
  imports: [
    DiscoveryModule,
    HelpModule,
    CreditsModule,
    AegisModule,
    UsersModule,
  ],
  exports: [CommandService],
})
export class CommandModule {}
