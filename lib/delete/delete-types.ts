/** The version in use, which stays when a draft document is deleted. */
export type DraftOf = { stays: { id: string; versionNumber: number } | null }

export type WhyBlockedResult = {
  blockedReason?: string
  extraConfirm?: boolean
  confirmationMessage?: string
  hasReports?: boolean
  clientId?: string | null
  nameOnScreen?: string
  /** Set for a draft document: deleting it takes the draft alone (DP-11). */
  draftOf?: DraftOf
}

export type DeleteRecordResult = {
  success?: boolean
  error?: string
  blockedReason?: string
  hasReports?: boolean
  clientId?: string | null
  draftOf?: DraftOf
}
