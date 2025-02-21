import {
  COMMAND_DEFAULT_GROUP_COOLDOWN,
  COMMAND_DEFAULT_PERSONAL_COOLDOWN,
} from '../constants/general-constants';
import { CommandAuthorization } from '../enums/command-authorization.enum';
import { CommandVisibility } from '../enums/command-visibility.enum';

export abstract class Command {
  protected name = 'command';
  protected description = 'Command description';
  protected groupCooldown?: number = null;
  protected personalCooldown?: number = null;
  protected globalCooldown?: number = null;
  protected visibility: CommandVisibility = CommandVisibility.Public;
  protected authorization: CommandAuthorization = CommandAuthorization.Everyone;

  private readonly defaultPersonalCooldown = COMMAND_DEFAULT_PERSONAL_COOLDOWN;
  private readonly defaultGroupCooldown = COMMAND_DEFAULT_GROUP_COOLDOWN;

  abstract execute(args: any[]): Promise<string>;

  protected isPublicOnly(): boolean {
    return this.visibility === CommandVisibility.Public;
  }

  protected getDescription(): string {
    return this.description;
  }

  protected getName(): string {
    return this.name;
  }

  protected getUsage(): string {
    return `/${this.name}`;
  }

  protected getPersonalCooldown(): number | null {
    return this.personalCooldown || this.defaultPersonalCooldown;
  }

  protected getGroupCooldown(): number | null {
    return this.groupCooldown || this.defaultGroupCooldown;
  }

  protected getGlobalCooldown(): number | null {
    return this.globalCooldown;
  }

  protected isAdminsOnly(): boolean {
    return this.authorization === CommandAuthorization.Admin;
  }
}
