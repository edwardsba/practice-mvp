"use server"

import { requirePractitionerContext } from "@/lib/auth"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { loadEmail } from "@/lib/communications/load"
import { emailWordsForScreen } from "@/lib/email/email-types"
import { isUuid } from "@/lib/is-uuid"

/** One email for its panel. Its words leave the server only when it is opened. */
export async function openEmail(communicationId: string) {
  const { practiceId } = await requirePractitionerContext()
  const row = isUuid(communicationId) ? await loadEmail(communicationId, practiceId) : null
  if (!row) return null
  const { firstName, preferredName, lastName, messageText, ...email } = row
  return {
    ...email,
    clientName: clientNameOnScreen({ firstName, preferredName, lastName }),
    words: messageText?.trim() ? emailWordsForScreen(email.templateType, messageText) : null,
  }
}
