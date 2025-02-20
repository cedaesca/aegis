import { Module } from '@nestjs/common';
import { CommandService } from './command.service';
import { DiscoveryModule } from '@nestjs/core';

@Module({
  providers: [CommandService],
  imports: [DiscoveryModule],
})
export class CommandModule {}
