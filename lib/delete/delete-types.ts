export type WhyBlockedResult = {
  blockedReason?: string
  extraConfirm?: boolean
  confirmationMessage?: string
  hasReports?: boolean
  clientId?: string | null
  nameOnScreen?: string
}

export type DeleteRecordResult = {
  success?: boolean
  error?: string
  blockedReason?: string
  hasReports?: boolean
  clientId?: string | null
}
