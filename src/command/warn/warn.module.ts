import { Module } from '@nestjs/common';
import { WarnCommand } from './warn.command';

@Module({
  providers: [WarnCommand],
  exports: [WarnCommand],
})
export class WarnModule {}
