import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../core/command';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';
import { UsersService } from 'src/users/users.service';
import { InteractionContext } from '../interfaces/interaction-context.interface';

@Injectable()
@IsCommand()
export class AegisCommand extends Command {
  protected name = 'aegis';
  protected description = 'Ejecuta acciones de configuración de Aegis.';
  protected groupCooldown = null;
  protected personalCooldown = null;
  protected visibility = CommandVisibility.All;
  protected authorization = CommandAuthorization.Admin;

  constructor(private readonly usersService: UsersService) {
    super();
  }

  public async execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction> {
    const [action, target] = args;
    const botJid = context.botJid;

    if (target === botJid) {
      return {
        private: {
          text: 'No puedes bloquear a Aegis.',
          type: ReplyActionType.Message,
        },
        public: this.getCommandForbiddenReactionAction(),
      };
    }

    this.usersService.setUser(context.sender);

    if (action === 'block') {
      return this.block(target);
    }

    if (action === 'unblock') {
      return this.unblock(target);
    }

    return this.getInvalidTargetAction();
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puedes cambiar la configuración de Aegis y determinar de qué manera interactuan los participantes.\n\n/${this.name} block _@participante_ - Bloquea a un participante de interactuar con Aegis.\n\n/${this.name} unblock _@participante_ - Permite a un participante interactuar con Aegis nuevamente.`;
  }

  private async block(target: string): Promise<ReplyAction> {
    if (!target) {
      return this.getInvalidTargetAction();
    }

    const user = await this.usersService.getUserByJid(target);

    if (!user) {
      return this.getInvalidTargetAction();
    }

    await this.usersService.blockUser(user);

    return {
      private: {
        text: 'Se ha prohibido al participante la interacción con Aegis.',
        type: ReplyActionType.Message,
      },
      public: this.getCommandApprovedReactionAction(),
    };
  }

  private async unblock(target: string): Promise<ReplyAction> {
    if (!target) {
      return this.getInvalidTargetAction();
    }

    const user = await this.usersService.getUserByJid(target);

    if (!user) {
      return this.getInvalidTargetAction();
    }

    await this.usersService.unblockUser(user);

    return {
      private: {
        text: 'Se ha permitido al participante la interacción con Aegis nuevamente.',
        type: ReplyActionType.Message,
      },
      public: this.getCommandApprovedReactionAction(),
    };
  }

  private getInvalidTargetAction(): ReplyAction {
    return {
      private: {
        text: 'Debe especificar un objetivo válido. Utilice _/ayuda aegis_ para obtener más información.',
        type: ReplyActionType.Message,
      },
      public: this.getCommandErrorReactionAction(),
    };
  }
}
