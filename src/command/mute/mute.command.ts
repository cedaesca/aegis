import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../core/command';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';
import { UsersService } from 'src/users/users.service';
import { CommandAuthorization } from '../enums/command-authorization.enum';

@IsCommand()
@Injectable()
export class MuteCommand extends Command {
  protected name = 'mute';
  protected description = 'Silencia a un participante del grupo.';
  protected enforceGroupCooldown = true;
  protected visibility = CommandVisibility.Public;
  protected authorization = CommandAuthorization.Admin;

  public constructor(private readonly usersService: UsersService) {
    super();
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puede silenciar a un participante del grupo.\n\nGuía de uso:\n\n- /${this.name} _numeroDeTelefono_ _tiempo(horas)_ - Silencia a un participante del grupo por un tiempo determinado.\n- /${this.name} _numeroDeTelefono_ - Silencia a un participante del grupo indefinidamente.`;
  }

  public async execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction> {
    const [target, value] = args;

    if (target === context.botJid) {
      return { private: this.getCommandForbiddenReactionAction() };
    }

    if (!target) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    if (!value) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    if (!Number.isInteger(+value)) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    this.usersService.setUser(context.sender);

    const mutedUser = this.usersService.muteUser(target, +value);

    if (!mutedUser) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    return {
      private: {
        type: ReplyActionType.Message,
        text: `El participante ha sido silenciado por ${value} hora(s).\n\n🚨Si spamea mensajes en el grupo mientras está muteado, recibirá advertencias de forma automática.`,
      },
    };
  }
}
