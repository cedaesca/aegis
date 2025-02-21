export interface Command {
  execute(args: any[]): Promise<string>;
  getName(): string;
  getDescription(): string;
  getUsage(): string;
  getGlobalCooldown(): number | null;
  getPersonalCooldown(): number | null;
  isPublicOnly(): boolean;
}
