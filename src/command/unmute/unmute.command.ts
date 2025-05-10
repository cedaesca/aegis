import { Injectable } from '@nestjs/common';
import { Command } from '../core/command';
import { IsCommand } from '../decorators/is-command.decorator';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import { UsersService } from 'src/users/users.service';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';

@IsCommand()
@Injectable()
export class UnmuteCommand extends Command {
  protected name = 'unmute';
  protected description = 'Quita el silencio de un participante del grupo.';
  protected enforceGroupCooldown = true;
  protected visibility = CommandVisibility.Public;
  protected authorization = CommandAuthorization.Admin;

  public constructor(private readonly usersService: UsersService) {
    super();
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puede quitar el silencio a un participante del grupo.\n\nGuía de uso:\n\n- /${this.name} _etiquetaParticipante_ - Quita el silencio a un participante del grupo.`;
  }

  public async execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction> {
    const [target] = args;

    if (target === context.botJid) {
      return { private: this.getCommandForbiddenReactionAction() };
    }

    if (!target) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    this.usersService.setUser(context.sender);

    const unmutedUser = this.usersService.unmuteUser(target);

    if (!unmutedUser) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    return {
      private: this.getCommandApprovedReactionAction(),
    };
  }
}
