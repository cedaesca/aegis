import { Injectable } from '@nestjs/common';
import { Command } from '../core/command';
import { IsCommand } from '../decorators/is-command.decorator';
import { ReplyAction } from '../interfaces/reply-action.interface';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import { UsersService } from 'src/users/users.service';
import { Actions } from './enums/actions.enum';
import { Values } from './enums/values.enum';

@Injectable()
@IsCommand()
export class ReputationCommand extends Command {
  protected name = 'rep';
  protected description = 'Comando de reputación/recomendaciones';
  protected visibility = CommandVisibility.Public;

  constructor(private readonly usersService: UsersService) {
    super();
  }

  async execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction> {
    const [action, target, value] = args;

    if (target === context.botJid) {
      return { private: this.getCommandForbiddenReactionAction() };
    }

    this.usersService.setUser(context.sender);

    if (action === Actions.Give) {
      return this.giveReputation(target, value);
    }
  }

  private async giveReputation(
    target: string,
    value: string,
  ): Promise<ReplyAction> {
    if (!target) {
      return { private: this.getCommandErrorReactionAction() };
    }

    if (
      !value ||
      [Values.Positive as string, Values.Negative as string].includes(value)
    ) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const targetUser = await this.usersService.getUserByJid(target);

    if (!targetUser) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const isPositiveRep = value === Values.Positive;
    await this.usersService.giveReputation(targetUser, isPositiveRep);

    return { private: this.getCommandApprovedReactionAction() };
  }
}
