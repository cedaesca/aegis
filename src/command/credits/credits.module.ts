import { Module } from '@nestjs/common';
import { CreditsCommand } from './credits.command';

@Module({
  providers: [CreditsCommand],
  exports: [CreditsCommand],
})
export class CreditsModule {}
