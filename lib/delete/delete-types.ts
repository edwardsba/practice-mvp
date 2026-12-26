export type WhyBlockedResult = {
  blockedReason?: string
  extraConfirm?: boolean
  confirmationMessage?: string
  clientId?: string | null
}

export type DeleteRecordResult = {
  success?: boolean
  error?: string
  blockedReason?: string
  hasReports?: boolean
  clientId?: string | null
}
