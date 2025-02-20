export interface Command {
  execute(): Promise<void>;
  getName(): string;
  getDescription(): string;
}
