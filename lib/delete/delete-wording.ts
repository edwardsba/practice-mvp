import { couldNot } from "@/lib/ui/message-words"
/** Shared delete wording. A count of 1 uses the singular. */

export function counted(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`
}

export function usesCount(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one} uses` : `${n} ${many} use`
}

export const CHECK_FAILED =
  couldNot("delete", "The check wasn’t completed.")

export const CLIENT_REPORTS_CONFIRM =
  "Extra confirmation required: this client has reports or plans on file."

export const APPOINTMENT_ATTACHED_CONFIRM =
  "Extra confirmation required: this appointment has clinical data attached."

/** Deleting a draft never sounds as if the document goes (DP-11). */
export const DELETE_DRAFT = "Delete draft"

export function deletesDraft(stays: { versionNumber: number } | null): string {
  return stays
    ? `This deletes the draft. Version ${stays.versionNumber} stays in use.`
    : "This deletes the draft. No version of it has been finalised."
}
