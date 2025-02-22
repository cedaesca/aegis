import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { CommandService } from '../command.service';
import { COMMAND_NOT_FOUND_MESSAGE } from '../constants/general-constants';
import { Command } from '../core/command';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';

@Injectable()
@IsCommand()
export class HelpCommand extends Command {
  protected name = 'ayuda';
  protected description = 'Muestra todos los comandos disponibles.';
  protected enforceGroupCooldown = true;

  constructor(private readonly commandService: CommandService) {
    super();
  }

  public async execute(args: string[]): Promise<ReplyAction> {
    const commandName = args[0];

    if (commandName) {
      const command = this.commandService.getCommand(commandName);

      if (!command) {
        return {
          private: {
            text: COMMAND_NOT_FOUND_MESSAGE,
            type: ReplyActionType.Message,
          },
        };
      }

      return {
        private: {
          text: command.getUsage(),
          type: ReplyActionType.Message,
        },
      };
    }

    const commands = this.commandService.getCommands();
    const mappedCommands = commands
      .map((command) => `*${command.getName()}*: ${command.getDescription()}`)
      .join('\n');

    return {
      private: {
        text: `Utiliza _/${this.name} [comando]_ para obtener más información sobre un comando específico.\n\n${mappedCommands}\n\n_Todos los comandos tienen limitadores de tiempo para evitar abusos. Los limitadores pueden ser por persona o por comando en general._`,
        type: ReplyActionType.Message,
      },
    };
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puedes saber cómo interactuar con Aegis.\n\n/${this.name}\n\n/${this.name} _[comando]_\n\nEjemplo: _/${this.name} rep_`;
  }
}
