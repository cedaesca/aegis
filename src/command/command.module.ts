import { Module } from '@nestjs/common';
import { CommandService } from './command.service';
import { DiscoveryModule } from '@nestjs/core';
import { HelpModule } from './help/help.module';
import { CreditsModule } from './credits/credits.module';

@Module({
  providers: [CommandService],
  imports: [DiscoveryModule, HelpModule, CreditsModule],
  exports: [CommandService],
})
export class CommandModule {}
