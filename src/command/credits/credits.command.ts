import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../core/command';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';

@Injectable()
@IsCommand()
export class CreditsCommand extends Command {
  protected name = 'creditos';
  protected description = 'Muestra información sobre el desarrollador.';
  protected groupCooldown = 120;
  protected enforceGroupCooldown = true;

  public async execute(): Promise<ReplyAction> {
    return {
      private: {
        text: `*Aegis*\n\nDesarollado por: César Escudero\n\nGitHub: https://github.com/cedaesca`,
        type: ReplyActionType.Message,
      },
    };
  }
}
