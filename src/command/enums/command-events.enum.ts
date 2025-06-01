export enum CommandEvents {
  HANDLED_MESSAGE = 'whatsapp.commandHandled.message',
  HANDLED_REACTION = 'whatsapp.commandHandled.reaction',
  MAX_WARNINGS_REACHED = 'whatsapp.commandHandled.maxWarningsReached',
  MUTED_USER_MESSAGE_ATTEMPT = 'whatsapp.commandHandled.mutedUserMessageAttempt',
  PARTICIPANT_WARNED_BY_AEGIS = 'whatsapp.commandHandled.participantWarnedByAegis',
  REMOVE_PARTICIPANT = 'whatsapp.commandHandled.removeParticipant',
}
