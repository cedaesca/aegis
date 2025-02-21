import { Injectable, Logger } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../core/command';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';
import {
  COMMAND_APPROVED_EMOJI,
  COMMAND_FORBIDDEN_EMOJI,
} from '../constants/general-constants';
import { ConfigService } from '@nestjs/config';

@Injectable()
@IsCommand()
export class AegisCommand extends Command {
  protected name = 'aegis';
  protected description = 'Ejecuta acciones de configuración de Aegis.';
  protected groupCooldown = null;
  protected personalCooldown = null;
  protected visibility = CommandVisibility.All;
  protected authorization = CommandAuthorization.Admin;

  private readonly logger = new Logger(AegisCommand.name);

  constructor(private readonly configService: ConfigService) {
    super();
  }

  public async execute(args: string[]): Promise<ReplyAction> {
    const [action, target] = args;
    const botJid = this.configService.get<string>('BOT_JID');

    if (target === botJid) {
      return {
        private: {
          text: 'No puedes bloquear a Aegis.',
          type: ReplyActionType.Message,
        },
        public: {
          text: COMMAND_FORBIDDEN_EMOJI,
          type: ReplyActionType.Reaction,
        },
      };
    }

    if (action === 'block') {
      return this.block(target);
    }

    return {
      private: {
        text: 'Debe especificar una acción y un objetivo válido. Utilice _/ayuda aegis_ para obtener más información.',
        type: ReplyActionType.Message,
      },
      public: {
        text: COMMAND_FORBIDDEN_EMOJI,
        type: ReplyActionType.Reaction,
      },
    };
  }

  public getUsage(): string {
    return `*/${this.name}* block _@participante_ - Bloquea a un participante de interactuar con Aegis.\n\n*/${this.name}* unblock _@participante_ - Permite a un participante interactuar con Aegis nuevamente.\n*/${this.name}* _blocklist_ - Muestra la lista de participantes bloqueados.`;
  }

  private async block(target: string): Promise<ReplyAction> {
    return {
      private: {
        text: 'Se ha prohibido al participante la interacción con Aegis.',
        type: ReplyActionType.Message,
      },
      public: {
        text: COMMAND_APPROVED_EMOJI,
        type: ReplyActionType.Reaction,
      },
    };
  }
}
