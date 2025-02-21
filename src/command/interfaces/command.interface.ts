export interface Command {
  execute(args: any[]): Promise<string>;
  getName(): string;
  getDescription(): string;
  getUsage(): string;
  getPersonalCooldown(): number | null;
  getGroupCooldown(): number | null;
  getGlobalCooldown(): number | null;
  isPublicOnly(): boolean;
}
