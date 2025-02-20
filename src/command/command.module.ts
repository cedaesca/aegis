import { Module } from '@nestjs/common';
import { CommandService } from './command.service';
import { DiscoveryModule } from '@nestjs/core';
import { HelpModule } from './help/help.module';

@Module({
  providers: [CommandService],
  imports: [DiscoveryModule, HelpModule],
  exports: [CommandService],
})
export class CommandModule {}
