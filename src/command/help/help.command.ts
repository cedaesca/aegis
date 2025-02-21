import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../interfaces/command.interface';
import { CommandService } from '../command.service';
import { COMMAND_NOT_FOUND_MESSAGE } from '../constants/general-constants';

@Injectable()
@IsCommand()
export class HelpCommand implements Command {
  private readonly name = 'ayuda';
  private readonly description = 'Muestra todos los comandos disponibles.';
  private readonly groupCooldown = 60;
  private readonly publicOnly = false;

  constructor(private readonly commandService: CommandService) {}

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

  public getName(): string {
    return this.name;
  }

  public getDescription(): string {
    return this.description;
  }

  public getUsage(): string {
    return `*/${this.name}*\n*/${this.name}* _[comando]_\n\nEjemplo: _/${this.name} rep_`;
  }

  public getGlobalCooldown(): number | null {
    return null;
  }

  public getGroupCooldown(): number | null {
    return this.groupCooldown;
  }

  public getPersonalCooldown(): number | null {
    return null;
  }

  public isPublicOnly(): boolean {
    return this.publicOnly;
  }
}
