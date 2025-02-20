import { forwardRef, Module } from '@nestjs/common';
import { HelpCommand } from './help.command';
import { CommandModule } from '../command.module';

@Module({
  providers: [HelpCommand],
  exports: [HelpCommand],
  imports: [forwardRef(() => CommandModule)],
})
export class HelpModule {}
