import { UsersService } from 'src/users/users.service';
import { Command } from '../core/command';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { InteractionContext } from '../interfaces/interaction-context.interface';
import { ReplyAction } from '../interfaces/reply-action.interface';
import { Injectable, Logger } from '@nestjs/common';
import { IsCommand } from '../decorators/is-command.decorator';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CommandEvents } from '../enums/command-events.enum';

@Injectable()
@IsCommand()
export class CleanseCommand extends Command {
  protected name = 'depurar';
  protected description = 'Elimina participantes sin actividad de reputación.';
  protected enforceGroupCooldown = true;
  protected visibility = CommandVisibility.Public;
  protected authorization = CommandAuthorization.Admin;
  private readonly MIN_DELAY_SECONDS = 5;
  private readonly MAX_DELAY_SECONDS = 8;
  private readonly logger = new Logger(CleanseCommand.name);

  public constructor(
    private readonly usersService: UsersService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    super();
  }

  public getUsage(): string {
    return `Depuración :).`;
  }

  public async execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction> {
    const [inactivityThreshold] = args;

    if (!inactivityThreshold) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const parsedThreshold = parseInt(inactivityThreshold, 10);

    if (isNaN(parsedThreshold) || parsedThreshold <= 0) {
      return { private: this.getCommandErrorReactionAction() };
    }

    const inactiveUsers =
      await this.usersService.getUsersWithNoReputationActivity(parsedThreshold);

    for (const user of inactiveUsers) {
      if (user.jid === context.botJid) {
        continue;
      }

      this.eventEmitter.emit(CommandEvents.REMOVE_PARTICIPANT, user.jid);

      this.usersService.markUserAsBanned(user.jid, context.botJid);

      const delay = this.getDelayMs(
        this.MIN_DELAY_SECONDS,
        this.MAX_DELAY_SECONDS,
      );

      this.logger.log(
        `Removed user ${user.jid}. Waiting ${delay}ms before next removal.`,
      );

      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    return { private: this.getCommandApprovedReactionAction() };
  }

  private getDelayMs(minSeconds: number, maxSeconds: number): number {
    const minMs = minSeconds * 1000;
    const maxMs = maxSeconds * 1000;

    return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  }
}
