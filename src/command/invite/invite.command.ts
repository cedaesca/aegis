import { Injectable } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { Command } from '../core/command';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { SubCommands } from './enums/subcommands.enum';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import { InvitesService } from 'src/invites/invites.service';
import { UsersService } from 'src/users/users.service';
import { User } from 'src/users/entities/user.entity';
import * as moment from 'moment-timezone';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WhatsappEvents } from 'src/whatsapp/enums/whatsapp-events.enum';

@Injectable()
@IsCommand()
export class InviteCommand extends Command {
  protected name = 'inv';
  protected description = 'Invite a un nuevo participante al grupo.';
  protected enforceGroupCooldown = true;
  protected visibility = CommandVisibility.Private;

  private readonly MIN_AUTHORIZE_REPUTATION = 5;
  private readonly MAX_NEGATIVE_REPUTATION = 0;
  private readonly INVITE_DAYS_COOLDOWN = 30;

  private sender: User;
  private daysSinceLastInvite: number;

  public constructor(
    private readonly invitesService: InvitesService,
    private readonly usersService: UsersService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super();
  }

  public setSender(sender: User): this {
    this.sender = sender;

    return this;
  }

  public getUsage(): string {
    const subCommands = [
      `- /${this.name} *${SubCommands.Create}* _numeroDeTelefono_ - Autorizas la invitación para una persona.\n\n`,
      `- /${this.name} *${SubCommands.Revoke}* _numeroDeTelefono_ - Revocas la invitación (no usada) de una persona.\n`,
    ];

    const examples = [
      `- _/${this.name} ${SubCommands.Create} 584141234567_\n`,
      `- _/${this.name} ${SubCommands.Revoke} 584141234567_\n`,
    ];

    return `Con el comando _${this.name}_ puede invitar a un nuevo participante al grupo.\n\nUna vez autorizado por alguien del grupo, la persona invitada deberá utilizar el enlace de invitación que un administrador puede facilitarle.\n\n*Una vez que el participante fue aceptado en el grupo, no podrá revocar la invitación.*\n\nCiertos requisitos deben cumplirse:\n\n- Debe tener al menos 5 de reputación positiva.\n- No debe tener reputación negativa.\n- Solo puede invitar a una persona al mes.\n- El invitado no debe haber sido baneado.\n\nAdicionalmente:\n\n- La reputación negativa que reciba el nuevo participante afectará directamente a la persona que lo invitó.\n- Si el participante pertenecía antes al grupo y salió (no baneado), su reputación se conserva, si ya tenía reputación negativa, ésta afectará a la persona que lo invitó nuevamente.\n\nGuía de uso:\n\n${subCommands.join('')}\n\nEjemplos:\n\n${examples.join('')}`;
  }

  public async execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction> {
    const [subCommand, target] = args;

    if (context.isGroup) {
      return { private: this.getCommandForbiddenReactionAction() };
    }

    this.invitesService.setInviter(context.sender);
    this.setSender(context.sender);

    if (target === context.botJid) {
      return { private: this.getCommandForbiddenReactionAction() };
    }

    if (!subCommand || !target) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const sanitizedTarget = target.replace('+', '').replace('-', '');

    if (!Number.isInteger(+sanitizedTarget)) {
      return { private: this.getCommandErrorReactionAction() };
    }

    if (subCommand === SubCommands.Create) {
      const meetsReputationRequirements =
        await this.meetsReputationRequirements();

      if (!meetsReputationRequirements) {
        return {
          private: {
            text: `No cumples los requisitos de reputación para invitar a una persona al grupo. Debes tener mínimo *${this.MIN_AUTHORIZE_REPUTATION}* de reputación positiva y no más de *${this.MAX_NEGATIVE_REPUTATION}* reputación negativa.`,
            type: ReplyActionType.Message,
          },
        };
      }

      return this.authorizeInvite(sanitizedTarget);
    }

    if (subCommand === SubCommands.Revoke) {
      return this.revokeInvite(sanitizedTarget);
    }

    return { private: this.getCommandErrorReactionAction() };
  }

  private async authorizeInvite(target: string): Promise<ReplyAction> {
    const targetUser = await this.usersService.getUserByPhoneNumber(target);

    if (target.length > 20) {
      return {
        private: this.getCommandErrorReactionAction(),
      };
    }

    if (target === this.sender.phoneNumber) {
      return {
        private: {
          text: 'No puede invitarse a usted mismo.',
          type: ReplyActionType.Message,
        },
      };
    }

    const hasInviteCooldown = await this.hasInviteCooldown();

    if (hasInviteCooldown) {
      return {
        private: {
          text: `Debes esperar *${this.INVITE_DAYS_COOLDOWN}* días desde la última invitación para poder invitar a una nueva persona.\n\n_Han pasado *${this.daysSinceLastInvite}* días desde la última invitación._`,
          type: ReplyActionType.Message,
        },
      };
    }

    if (targetUser && !targetUser?.leftAt && !targetUser?.bannedAt) {
      return {
        private: {
          text: `La persona ya es parte del grupo.`,
          type: ReplyActionType.Message,
        },
      };
    }

    if (targetUser?.bannedAt) {
      return {
        private: {
          text: 'Esta persona fue expulsada del grupo por un administrador y no podrá ser invitada de vuelta.',
          type: ReplyActionType.Message,
        },
      };
    }

    const pendingInvite = await this.invitesService.isPendingInvite(target);

    if (pendingInvite) {
      return {
        private: {
          text: `La persona ya tiene una invitación pendiente.`,
          type: ReplyActionType.Message,
        },
      };
    }

    const invite = await this.invitesService.createInvite(target);

    if (!invite) {
      return { private: this.getCommandErrorReactionAction() };
    }

    this.eventEmitter.emit(WhatsappEvents.InvitationCreated, invite);

    let wasMemberCopy = '';

    if (targetUser) {
      const reputation = await this.usersService.getReputationCount(targetUser);

      wasMemberCopy = `\n\n_Esta persona ya formaba parte del grupo antes, una vez se una al grupo, usted aparecerá como su referidor y su reputación negativa *(${reputation.negative})* pasará a afectarle directamente a usted._`;
    }

    return {
      private: {
        text: `La invitación para ${target} ha sido creada.\n\nSi ya estaba en la lista de espera, será aceptado automáticamente, sino, puede enviarle el enlace de invitación.\n\n🚨 Si la persona aún no se ha unido, puede revocar la invitación con el comando _/${this.name} ${SubCommands.Revoke} ${target}_${wasMemberCopy}`,
        type: ReplyActionType.Message,
      },
    };
  }

  private async revokeInvite(target: string): Promise<ReplyAction> {
    const invite = await this.invitesService.deleteInvite(target);

    if (!invite) {
      return { private: this.getCommandErrorReactionAction() };
    }

    return {
      private: {
        text: `La invitación para ${target} ha sido revocada.`,
        type: ReplyActionType.Message,
      },
    };
  }

  private async meetsReputationRequirements(): Promise<boolean> {
    const inviterReputation = await this.usersService.getReputationCount(
      this.sender,
    );

    if (
      inviterReputation.positive < this.MIN_AUTHORIZE_REPUTATION ||
      inviterReputation.negative > this.MAX_NEGATIVE_REPUTATION
    ) {
      return false;
    }

    return true;
  }

  private async hasInviteCooldown(): Promise<boolean> {
    const latestInvite =
      await this.invitesService.getInviterLatestIssuedInvitation();

    if (!latestInvite) {
      return false;
    }

    const daysSinceLatestInvite = moment().diff(
      moment(latestInvite.createdAt),
      'days',
    );

    if (daysSinceLatestInvite < this.INVITE_DAYS_COOLDOWN) {
      this.daysSinceLastInvite = daysSinceLatestInvite;
      return true;
    }

    return false;
  }
}
