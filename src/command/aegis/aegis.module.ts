import { Module } from '@nestjs/common';
import { AegisCommand } from './aegis.command';

@Module({
  providers: [AegisCommand],
  exports: [AegisCommand],
})
export class AegisModule {}
