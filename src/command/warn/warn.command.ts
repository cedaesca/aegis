import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import { UsersService } from 'src/users/users.service';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import { ReplyAction } from '../interfaces/reply-action.interface';

@IsCommand()
@Injectable()
export class WarnCommand extends Command {
  protected name = 'warn';
  protected description = 'Da una advertencia a un usuario.';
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
    //
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puedes dar advertencia a otro usuario.\n\n/${this.name} dar _@participante_ - Da una advertencia a un usuario.\n\n/${this.name} quitar _@participante_ - Quita una advertencia a un usuario.\n\n/${this.name} check _@participante_ - Verifica las advertencias de un usuario.`;
  }
}
