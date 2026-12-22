/**
 * Wording we wrote for the practitioner. Database errors and other thrown
 * text stay off the screen (PV-2).
 */

export class UserMessage extends Error {
  constructor(message: string) {
    super(message)
    this.name = "UserMessage"
  }
}

/** The message only when we wrote it. Anything else uses the fallback. */
export function messageForUser(error: unknown, fallback: string): string {
  return error instanceof UserMessage ? error.message : fallback
}
