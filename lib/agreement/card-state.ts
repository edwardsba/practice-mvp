import { formatAcceptedTime } from "@/lib/dates/format"

export type AgreementCardStatus = "needed" | "accepted"

export type AgreementCardModel = {
  status: AgreementCardStatus
  /** Primary line under the title (current version). */
  primaryLine: string
  /** Optional second line when an older version was accepted. */
  secondaryLine: string | null
  showSend: boolean
  /** The latest acceptance, whose PDF can be previewed. */
  accepted: { id: string; versionNumber: number } | null
}

export type AgreementCardInput = {
  currentVersionNumber: number
  currentIsDraft: boolean
  /** True when the client has accepted the current version. */
  currentAccepted: boolean
  latestAcceptance: {
    agreementAcceptanceId: string
    versionNumber: number
    acceptedAt: Date
  } | null
}

/**
 * Pure card state for the client page Agreement card (CP-12).
 * Returns null when there is no current version (no card).
 */
export function agreementCardModel(
  input: AgreementCardInput | null
): AgreementCardModel | null {
  if (!input) return null

  const draftSuffix = input.currentIsDraft ? " · Draft, for testing only" : ""

  if (input.currentAccepted && input.latestAcceptance) {
    return {
      status: "accepted",
      primaryLine: `Version ${input.latestAcceptance.versionNumber}, ${formatAcceptedTime(input.latestAcceptance.acceptedAt)}${draftSuffix}`,
      secondaryLine: null,
      showSend: false,
      accepted: {
        id: input.latestAcceptance.agreementAcceptanceId,
        versionNumber: input.latestAcceptance.versionNumber,
      },
    }
  }

  if (
    input.latestAcceptance &&
    input.latestAcceptance.versionNumber !== input.currentVersionNumber
  ) {
    return {
      status: "needed",
      primaryLine: `Version ${input.currentVersionNumber} not accepted yet${draftSuffix}`,
      secondaryLine: `Version ${input.latestAcceptance.versionNumber} accepted ${formatAcceptedTime(input.latestAcceptance.acceptedAt)}`,
      showSend: true,
      accepted: {
        id: input.latestAcceptance.agreementAcceptanceId,
        versionNumber: input.latestAcceptance.versionNumber,
      },
    }
  }

  return {
    status: "needed",
    primaryLine: `Version ${input.currentVersionNumber} not accepted yet${draftSuffix}`,
    secondaryLine: null,
    showSend: true,
    accepted: null,
  }
}
