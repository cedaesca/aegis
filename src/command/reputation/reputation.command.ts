import { Injectable } from '@nestjs/common';
import { Command } from '../core/command';
import { IsCommand } from '../decorators/is-command.decorator';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import { UsersService } from 'src/users/users.service';
import { Actions } from './enums/actions.enum';
import { Values } from './enums/values.enum';
import { User } from 'src/users/entities/user.entity';

@Injectable()
@IsCommand()
export class ReputationCommand extends Command {
  protected name = 'rep';
  protected description = 'Comando de reputación/recomendaciones';

  private giveReputationLimit = 4;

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
      return this.giveReputation(target, value, context);
    }

    if (action === Actions.Remove) {
      return this.removeReputation(target, context);
    }

    if (action === Actions.Show) {
      return this.showReputation(target);
    }

    return { private: this.getCommandErrorReactionAction() };
  }

  public getUsage(): string {
    return `Con el comando _${this.name}_ puede otorgar reputación positiva o negativa a otro participante.\n\nUn participante solo puede recibir un voto de otro participante, que luego puede ser modificado para ser positivo o negativo, o revocado, por el participante que otorgó el punto de reputación.\n\n- /${this.name} dar _@participante_ _${Values.Negative}_ / _${Values.Positive}_ - Da reputación a un participante.\n\n- /${this.name} quitar @participante - Quita su reputación a un participante.\n\n- /${this.name} mostrar @participante - Muestra la reputación de un participante.\n\nEjemplos:\n\n- _/${this.name} dar @Fulanito ${Values.Positive}_\n\n- _/${this.name} quitar @Menganito_\n\n- _/${this.name} mostrar @Juan_`;
  }

  private async showReputation(target: string): Promise<ReplyAction> {
    if (!target) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const targetUser = await this.getUserByCommandParam(target);

    if (!targetUser) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const reputation = await this.usersService.getReputationCount(targetUser);

    return {
      private: {
        text: `🔼 ${reputation.positive} | 🔽 ${reputation.negative}`,
        type: ReplyActionType.Message,
      },
    };
  }

  private async removeReputation(
    target: string,
    context: InteractionContext,
  ): Promise<ReplyAction> {
    if (!context.isGroup) {
      return {
        private: this.getCommandShouldBeUsedInGroupChatReactionAction(),
      };
    }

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
    context: InteractionContext,
  ): Promise<ReplyAction> {
    if (!context.isGroup) {
      return {
        private: this.getCommandShouldBeUsedInGroupChatReactionAction(),
      };
    }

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

    const givenReputationCount =
      await this.usersService.getTotalReputationGivenToday();

    if (givenReputationCount >= this.giveReputationLimit) {
      return { private: this.getCommandLimitedReactionAction() };
    }

    const isPositiveRep = value === Values.Positive;
    await this.usersService.giveReputation(targetUser, isPositiveRep);

    return { private: this.getCommandApprovedReactionAction() };
  }

  private async getUserByCommandParam(target: string): Promise<User | null> {
    if (target === Values.Myself) {
      return this.usersService.getUser();
    }

    let user = await this.usersService.getUserByJid(target);

    if (!user) {
      const formattedPhoneNumber = target
        .replace('@', '')
        .replace('+', '')
        .replace('-', '');

      user = await this.usersService.getUserByPhoneNumber(formattedPhoneNumber);
    }

    return user;
  }
}
