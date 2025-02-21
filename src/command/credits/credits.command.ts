import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../core/command';

@Injectable()
@IsCommand()
export class CreditsCommand extends Command {
  protected name = 'creditos';
  protected description = 'Muestra información sobre el desarrollador.';
  protected groupCooldown = 120;

  public async execute(): Promise<string> {
    return `*Aegis*\n\nDesarollado por: César Escudero\n\nGitHub: https://github.com/cedaesca`;
  }
}
