import { isUuid } from "@/lib/is-uuid"

/** True when the path id is a UUID shape (invalid → treat as not found). */
export function isAgreementAcceptanceId(value: string): boolean {
  return isUuid(value.trim())
}

export class AgreementAcceptanceNotFoundError extends Error {
  constructor() {
    super("Agreement acceptance not found.")
    this.name = "AgreementAcceptanceNotFoundError"
  }
}
