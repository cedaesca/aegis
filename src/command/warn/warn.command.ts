import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import { UsersService } from 'src/users/users.service';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';
import { Command } from '../core/command';
import { SubCommands } from './enums/subcommands.enum';
import * as moment from 'moment-timezone';

@IsCommand()
@Injectable()
export class WarnCommand extends Command {
  protected name = 'warning';
  protected description = 'Da una advertencia a un usuario.';
  protected groupCooldown = null;
  protected personalCooldown = null;
  protected visibility = CommandVisibility.All;
  protected authorization = CommandAuthorization.Admin;

  private readonly maxWarningsLimit = 3;

  constructor(private readonly usersService: UsersService) {
    super();
  }

  public async execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction> {
    const [action, target, value] = args;

    if (!target) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    if (target === context.botJid) {
      return { private: this.getCommandForbiddenReactionAction() };
    }

    this.usersService.setUser(context.sender);

    if (action === SubCommands.Give) {
      return this.giveWarning(target, context, args);
    }

    if (action === SubCommands.Check) {
      return this.checkWarnings(target);
    }

    return {
      private: {
        text: 'No puedes advertir a Aegis.',
        type: ReplyActionType.Message,
      },
    };
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puedes dar advertencia a otro usuario.\n\n/${this.name} dar _@participante_ [motivo] - Da una advertencia a un usuario.\n\n/${this.name} quitar _@participante_ - Quita una advertencia a un usuario.\n\n/${this.name} check _@participante_ - Verifica las advertencias de un usuario.`;
  }

  private async giveWarning(
    target: string,
    context: InteractionContext,
    args: string[],
  ): Promise<ReplyAction> {
    const reason = this.buildReasonFromArgs(args);

    if (reason.length < 4) {
      return {
        private: {
          text: 'El motivo de la advertencia debe tener al menos 4 caracteres.',
          type: ReplyActionType.Message,
        },
      };
    }

    if (reason.length > 255) {
      return {
        private: {
          text: 'El motivo de la advertencia no puede tener más de 255 caracteres.',
          type: ReplyActionType.Message,
        },
      };
    }

    const givenWarning = await this.usersService.giveWarningTo(target, reason);

    if (!givenWarning) {
      return {
        private: this.getCommandForbiddenReactionAction(),
      };
    }

    const warningsCount = await this.usersService.getWarningsCount(target);

    if (warningsCount >= this.maxWarningsLimit) {
      await this.usersService.markUserAsBanned(target, context.sender.jid);
      return {
        private: {
          text: `El usuario ha sido expulsado del grupo por exceder el límite de advertencias.`,
          type: ReplyActionType.Message,
        },
      };
    }

    return {
      private: this.getCommandApprovedReactionAction(),
    };
  }

  private async checkWarnings(target: string): Promise<ReplyAction> {
    const warnings = await this.usersService.getUserWarnings(target);

    if (!warnings) {
      return {
        private: {
          text: 'No se encontraron advertencias para este usuario.',
          type: ReplyActionType.Message,
        },
      };
    }

    const warningsList = warnings
      .map((warning) => {
        const formattedWarningDate = moment(warning.createdAt)
          .tz('America/Caracas')
          .format('DD/MM/YY [a las] HH:mm')
          .toString();

        const formattedWarnings = `🔴 ID: ${warning.id}\n↪️ Motivo: ${warning.reason}\n↪️ Recibida: ${formattedWarningDate}`;

        return formattedWarnings;
      })
      .join('\n\n');

    return {
      private: {
        text: `Historial de advertencias:\n\n${warningsList}\n\nAdvertencias totales: ${warnings.length}/${this.maxWarningsLimit}`,
        type: ReplyActionType.Message,
      },
    };
  }

  private buildReasonFromArgs(args: string[]): string {
    const reason = args.slice(2).join(' ');

    return reason;
  }
}
