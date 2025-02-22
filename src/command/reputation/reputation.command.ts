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

    if (action === Actions.Remove) {
      return this.removeReputation(target);
    }

    return { private: this.getCommandErrorReactionAction() };
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puede otorgar reputación positiva o negativa a otro participante.\n\n- /${this.name} dar _@participante_ _${Values.Negative}_ / _${Values.Positive}_ - Da reputación a un participante.\n\n- /${this.name} quitar @participante - Quita su reputación a un participante.\n\nEjemplos:\n\n- _/${this.name} dar @Fulanito ${Values.Positive}_\n\n- _/${this.name} quitar @Menganito_`;
  }

  private async removeReputation(target: string): Promise<ReplyAction> {
    if (!target) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const targetUser = await this.usersService.getUserByJid(target);

    if (!targetUser || targetUser.id === this.usersService.getUser().id) {
      return { private: this.getCommandErrorReactionAction() };
    }

    await this.usersService.deleteReputation(targetUser);

    return { private: this.getCommandApprovedReactionAction() };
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
      ![Values.Positive as string, Values.Negative as string].includes(
        value.toLocaleLowerCase(),
      )
    ) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const targetUser = await this.usersService.getUserByJid(target);

    if (!targetUser || targetUser.id === this.usersService.getUser().id) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const isPositiveRep = value === Values.Positive;
    await this.usersService.giveReputation(targetUser, isPositiveRep);

    return { private: this.getCommandApprovedReactionAction() };
  }
}
