import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../interfaces/command.interface';

@Injectable()
@IsCommand()
export class CreditsCommand implements Command {
  private readonly name = 'creditos';
  private readonly description = 'Muestra información sobre el desarrollador.';
  private readonly groupCooldown = 120;
  private readonly publicOnly = false;

  public async execute(): Promise<string> {
    return `*Aegis*\n\nDesarollado por: César Escudero\n\nGitHub: https://github.com/cedaesca`;
  }

  public getName(): string {
    return this.name;
  }

  public getDescription(): string {
    return this.description;
  }

  public getUsage(): string {
    return `*/${this.name}*`;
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
