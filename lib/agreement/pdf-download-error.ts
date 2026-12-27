/**
 * Map PDF download failures to client-safe HTTP responses (CP-12).
 * Pure — never includes underlying error text.
 */

import { pdfCouldNotBeMade } from "@/lib/ui/message-words"

export type AgreementPdfDownloadFailure =
  | { kind: "not_found" }
  | { kind: "pdf_failed" }

export function agreementPdfDownloadErrorResponse(
  failure: AgreementPdfDownloadFailure
): { status: 404 | 500; error: string } {
  if (failure.kind === "not_found") {
    return { status: 404, error: "Not found." }
  }
  return {
    status: 500,
    error: pdfCouldNotBeMade(),
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** True when the path id is a UUID shape (invalid → treat as not found). */
export function isAgreementAcceptanceId(value: string): boolean {
  return UUID_RE.test(value.trim())
}

export class AgreementAcceptanceNotFoundError extends Error {
  constructor() {
    super("Agreement acceptance not found.")
    this.name = "AgreementAcceptanceNotFoundError"
  }
}
