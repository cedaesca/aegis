import {
  COMMAND_APPROVED_EMOJI,
  COMMAND_DEFAULT_GROUP_COOLDOWN,
  COMMAND_DEFAULT_PERSONAL_COOLDOWN,
  COMMAND_ERROR_EMOJI,
  COMMAND_FORBIDDEN_EMOJI,
  COMMAND_LIMITED_EMOJI,
  COMMAND_PUBLIC_ONLY_MESSAGE,
} from '../constants/general-constants';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import { CommandVisibility } from '../enums/command-visibility.enum';
import {
  ReplyAction,
  ReplyActionType,
} from '../interfaces/reply-action.interface';
import { InteractionContext } from '../interfaces/interaction-context.interface';

export abstract class Command {
  protected name = 'command';
  protected description = 'Command description';
  protected groupCooldown? = COMMAND_DEFAULT_GROUP_COOLDOWN;
  protected personalCooldown? = COMMAND_DEFAULT_PERSONAL_COOLDOWN;
  protected globalCooldown?: number = null;
  protected visibility: CommandVisibility = CommandVisibility.All;
  protected authorization: CommandAuthorization = CommandAuthorization.Everyone;
  protected enforceGroupCooldown = false;

  abstract execute(
    args: string[],
    context: InteractionContext,
  ): Promise<ReplyAction>;

  public isPublicOnly(): boolean {
    return this.visibility === CommandVisibility.Public;
  }

  public getDescription(): string {
    return this.description;
  }

  public getName(): string {
    return this.name;
  }

  public getUsage(): string {
    return `/${this.name}`;
  }

  public getPersonalCooldown(): number | null {
    return this.personalCooldown;
  }

  public getGroupCooldown(): number | null {
    return this.groupCooldown;
  }

  public getGlobalCooldown(): number | null {
    return this.globalCooldown;
  }

  public isAdminsOnly(): boolean {
    return this.authorization === CommandAuthorization.Admin;
  }

  public shouldEnforceGroupCooldown(): boolean {
    return this.enforceGroupCooldown;
  }

  protected getCommandShouldBeUsedInGroupChatReactionAction(): {
    text: string;
    type: ReplyActionType;
  } {
    return {
      text: COMMAND_PUBLIC_ONLY_MESSAGE,
      type: ReplyActionType.Message,
    };
  }

  protected getCommandApprovedReactionAction(): {
    text: string;
    type: ReplyActionType;
  } {
    return {
      text: COMMAND_APPROVED_EMOJI,
      type: ReplyActionType.Reaction,
    };
  }

  protected getCommandForbiddenReactionAction(): {
    text: string;
    type: ReplyActionType;
  } {
    return {
      text: COMMAND_FORBIDDEN_EMOJI,
      type: ReplyActionType.Reaction,
    };
  }

  protected getCommandErrorReactionAction(): {
    text: string;
    type: ReplyActionType;
  } {
    return {
      text: COMMAND_ERROR_EMOJI,
      type: ReplyActionType.Reaction,
    };
  }

  protected getCommandLimitedReactionAction(): {
    text: string;
    type: ReplyActionType;
  } {
    return {
      text: COMMAND_LIMITED_EMOJI,
      type: ReplyActionType.Reaction,
    };
  }
}
