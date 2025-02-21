import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { CommandService } from '../command.service';
import { COMMAND_NOT_FOUND_MESSAGE } from '../constants/general-constants';
import { Command } from '../core/command';

@Injectable()
@IsCommand()
export class HelpCommand extends Command {
  protected name = 'ayuda';
  protected description = 'Muestra todos los comandos disponibles.';

  constructor(private readonly commandService: CommandService) {
    super();
  }

  public async execute(args: any[]): Promise<string> {
    const commandName = args[0];

    if (commandName) {
      const command = this.commandService.getCommand(commandName);

      if (!command) {
        return COMMAND_NOT_FOUND_MESSAGE;
      }

      return `*Comando: ${command.getName()}*\n\n${command.getDescription()}\n\n${command.getUsage()}`;
    }

    const commands = this.commandService.getCommands();

    return commands
      .map((command) => `/${command.getName()} - ${command.getDescription()}`)
      .join('\n');
  }

  public getUsage(): string {
    return `*/${this.name}*\n*/${this.name}* _[comando]_\n\nEjemplo: _/${this.name} rep_`;
  }
}
