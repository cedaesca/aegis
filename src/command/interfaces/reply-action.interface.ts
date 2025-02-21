export enum ReplyActionType {
  Message = 'message',
  Reaction = 'reaction',
}

export interface ReplyAction {
  private: {
    type: ReplyActionType;
    text: string;
  };
  public?: {
    type: ReplyActionType;
    text: string;
  };
}
