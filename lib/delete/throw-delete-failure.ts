import { UserMessage } from "@/lib/ui/user-message"

/** The delete button's step: our own blocked or error wording is shown. */
export function throwDeleteFailure(result: {
  error?: string
  blockedReason?: string
} | void): void {
  if (!result) return
  const wording = result.error ?? result.blockedReason
  if (wording) throw new UserMessage(wording)
}
