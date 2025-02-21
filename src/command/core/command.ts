import {
  COMMAND_DEFAULT_GROUP_COOLDOWN,
  COMMAND_DEFAULT_PERSONAL_COOLDOWN,
} from '../constants/general-constants';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import { CommandVisibility } from '../enums/command-visibility.enum';
import { ReplyAction } from '../interfaces/reply-action.interface';

export abstract class Command {
  protected name = 'command';
  protected description = 'Command description';
  protected groupCooldown?: number = null;
  protected personalCooldown?: number = null;
  protected globalCooldown?: number = null;
  protected visibility: CommandVisibility = CommandVisibility.All;
  protected authorization: CommandAuthorization = CommandAuthorization.Everyone;

  private readonly defaultPersonalCooldown = COMMAND_DEFAULT_PERSONAL_COOLDOWN;
  private readonly defaultGroupCooldown = COMMAND_DEFAULT_GROUP_COOLDOWN;

  abstract execute(args: string[]): Promise<ReplyAction>;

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
    return this.personalCooldown || this.defaultPersonalCooldown;
  }

  public getGroupCooldown(): number | null {
    return this.groupCooldown || this.defaultGroupCooldown;
  }

  public getGlobalCooldown(): number | null {
    return this.globalCooldown;
  }

  public isAdminsOnly(): boolean {
    return this.authorization === CommandAuthorization.Admin;
  }
}
