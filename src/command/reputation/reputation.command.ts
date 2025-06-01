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
import * as moment from 'moment-timezone';
import { COMMAND_APPROVED_EMOJI } from '../constants/general-constants';

@Injectable()
@IsCommand()
export class ReputationCommand extends Command {
  protected name = 'rep';
  protected description = 'Comando de reputación/recomendaciones';

  private giveReputationLimit = 4;

  private readonly positiveValues = ['positiva', 'positivo', 'positive'];
  private readonly negativeValues = ['negativa', 'negativo', 'negative'];
  private readonly repValues = [...this.positiveValues, ...this.negativeValues];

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
      return this.giveReputation(target, context, value);
    }

    if (action === Actions.Remove) {
      return this.removeReputation(target, context);
    }

    if (action === Actions.Show) {
      return this.showReputation(target);
    }

    if (action === Actions.Check) {
      return this.checkReputation(target, context, value);
    }

    return { private: this.getCommandErrorReactionAction() };
  }

  public getUsage(): string {
    const subCommands = [
      `- /${this.name} *${Actions.Give}* _@participante_ _${Values.Negative}_ / _${Values.Positive}_ - Da reputación a un participante.\n\n`,
      `- /${this.name} *${Actions.Remove}* _@participante_ - Quita su reputación a un participante.\n\n`,
      `- /${this.name} *${Actions.Show}* _@participante/numeroTelefonico_ - Muestra la reputación de un participante.\n\n`,
      `- /${this.name} *${Actions.Check}* _@participante/numeroTelefonico_ - Indica si le has dado reputación a ese participante.\n\n`,
      `- /${this.name} *${Actions.Check}* _@participante/numeroTelefonico_ *yo* - Indica si has recibido reputación de ese participante.`,
    ];

    const examples = [
      `- _/${this.name} ${Actions.Give} @Fulanito ${Values.Positive}_\n\n`,
      `- _/${this.name} ${Actions.Remove} @Menganito_\n\n`,
      `- _/${this.name} ${Actions.Show} @Juan_\n\n`,
      `- _${this.name} ${Actions.Check} 584145555555 yo_\n\n`,
      `- _/${this.name} check 58412-6666666_`,
    ];

    return `Con el comando _${this.name}_ puede otorgar reputación positiva o negativa a otro participante, entre otras cosas.\n\nUn participante solo puede recibir un voto de otro participante, que luego puede ser modificado para ser positivo o negativo, o revocado, por el participante que otorgó el punto de reputación.\n\n${subCommands.join('')}\n\nEjemplos:\n\n${examples.join('')}`;
  }

  private async showReputation(target: string): Promise<ReplyAction> {
    if (!target) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const targetUser = await this.getUserByCommandParam(target);

    if (!targetUser) {
      return {
        private: {
          text: this.getCorrectPhoneNumberUsageText(),
          type: ReplyActionType.Message,
        },
        public: this.getCommandErrorReactionAction(),
      };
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
    context: InteractionContext,
    value?: string,
  ): Promise<ReplyAction> {
    let isPositiveRep = true;

    if (!context.isGroup) {
      return {
        private: this.getCommandShouldBeUsedInGroupChatReactionAction(),
      };
    }

    if (!target) {
      return { private: this.getCommandErrorReactionAction() };
    }

    if (value && !this.repValues.includes(value.toLocaleLowerCase())) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const targetUser = await this.usersService.getUserByJid(target);

    if (!targetUser || targetUser.id === this.usersService.getUser().id) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const givenReputationCount =
      await this.usersService.getTotalReputationGivenToday();

    if (
      !context.sender.isAdmin &&
      givenReputationCount >= this.giveReputationLimit
    ) {
      return { private: this.getCommandLimitedReactionAction() };
    }

    if (value && this.negativeValues.includes(value.toLocaleLowerCase())) {
      isPositiveRep = false;
    }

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

  private async checkReputation(
    target: string,
    context: InteractionContext,
    extra?: string,
  ): Promise<ReplyAction> {
    if (context.isGroup) {
      return {
        private: this.getCommandForbiddenReactionAction(),
      };
    }

    if (!target) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const targetUser = await this.getUserByCommandParam(target);

    if (!targetUser) {
      return {
        private: {
          text: this.getCorrectPhoneNumberUsageText(),
          type: ReplyActionType.Message,
        },
      };
    }

    if (extra && extra === Values.Myself) {
      const receivedReputation =
        await this.usersService.getReceivedReputationFrom(targetUser);

      if (receivedReputation) {
        const fromNow = moment(receivedReputation.updatedAt)
          .locale('es')
          .tz('America/Caracas')
          .fromNow();

        return {
          private: {
            text: `Ésta persona le dió una reputación ${receivedReputation.isPositive ? 'positiva' : 'negativa'} ${fromNow}.`,
            type: ReplyActionType.Message,
          },
        };
      }

      return {
        private: {
          text: 'Ésta persona no le ha dado reputación.',
          type: ReplyActionType.Message,
        },
      };
    }

    const givenReputation =
      await this.usersService.getGivenReputationTo(targetUser);

    if (givenReputation) {
      const fromNow = moment(givenReputation.updatedAt)
        .locale('es')
        .tz('America/Caracas')
        .fromNow();

      return {
        private: {
          text: `Usted le dió una reputación ${givenReputation.isPositive ? 'positiva' : 'negativa'} a ésta persona ${fromNow}.`,
          type: ReplyActionType.Message,
        },
      };
    }

    return {
      private: {
        text: 'Usted no le ha dado reputación a ésta persona.',
        type: ReplyActionType.Message,
      },
    };
  }

  private getCorrectPhoneNumberUsageText(): string {
    return `No se encontró ningún participante con ese número de télefono. Asegúrese de poner el número de forma correcta y sin espacios y de incluir el código de pais (58 en Venezuela):\n\n- 584145555555 ${COMMAND_APPROVED_EMOJI}\n- 58412-4444444 ${COMMAND_APPROVED_EMOJI}\n- +584167777777 ${COMMAND_APPROVED_EMOJI}`;
  }
}
