import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../core/command';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { CommandAuthorization } from '../enums/command-authorization.enum';

@Injectable()
@IsCommand()
export class Aegis extends Command {
  protected name = 'aegis';
  protected description = 'Ejecuta acciones de configuración de Aegis.';
  protected groupCooldown = null;
  protected personalCooldown = null;
  protected visibility = CommandVisibility.All;
  protected authorization = CommandAuthorization.Admin;

  public async execute(): Promise<string> {
    return 'test';
  }

  public getUsage(): string {
    return `*/${this.name}* block _@participante_ - Bloquea a un participante de interactuar con Aegis.\n\n*/${this.name}* unblock _@participante_ - Permite a un participante interactuar con Aegis nuevamente.\n*/${this.name}* _blocklist_ - Muestra la lista de participantes bloqueados.`;
  }
}
