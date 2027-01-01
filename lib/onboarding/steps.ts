/** What is still to come from a new client, for the Onboarding card (CP-13). Pure. */

import { formatDate } from "@/lib/dates/format"
import { practiceDayOf } from "@/lib/dates/practice-time"
import { isClaimPeriodActive } from "@/lib/funding/claim-period-active"
import { isMedicareClaim } from "@/lib/funding/format"

export type OnboardingStepId = "welcome" | "intake" | "agreement" | "referral"

export type OnboardingStep = {
  id: OnboardingStepId
  name: string
  /** Empty when the status says it all. */
  detail: string
  /** A key of `ONBOARDING_STATUS_CONFIG`. */
  status: "sent" | "not_sent" | "waiting" | "link_ended" | "completed" | "needed"
}

export type OnboardingFacts = {
  today: string
  welcomeSentAt: Date | null
  /** The client has a session note, so they are no longer new. */
  hasSessionNote: boolean
  intake: { submittedAt: Date | null; linkEndsAt: Date | null; resultId: string | null } | null
  /** There is an agreement, and the client hasn't accepted the one in use. */
  needsAgreement: boolean
  /** They accepted an earlier one. Then the Agreement card has it. */
  acceptedBefore: boolean
  claims: readonly {
    claimId: string
    typeCode: string | null
    endDate: string | null
    approvals: readonly { approvalStatus: string; endDate: string | null }[]
  }[]
}

export type Onboarding = {
  steps: OnboardingStep[]
  /** What one link would ask the client for. Empty when nothing is left to send. */
  codes: ("INTAKE" | "AGREEMENT")[]
  /** The Medicare claim a referral goes on. */
  referralClaimId: string | null
}

/** An active Medicare claim with no approval in use. */
export function claimNeedingReferral(facts: Pick<OnboardingFacts, "claims" | "today">): string | null {
  const claim = facts.claims.find(
    (item) =>
      isMedicareClaim(item.typeCode) &&
      isClaimPeriodActive(item.endDate, facts.today) &&
      !item.approvals.some(
        (approval) => approval.approvalStatus === "active" && isClaimPeriodActive(approval.endDate, facts.today)
      )
  )
  return claim?.claimId ?? null
}

/** Null when there is nothing left to do, and the card isn't shown. */
export function onboardingOf(facts: OnboardingFacts): Onboarding | null {
  const { intake } = facts
  const intakeDone = Boolean(intake?.submittedAt)
  // Someone already being seen, who was never sent an intake, doesn't need one now.
  const intakeLeft = !intakeDone && (intake !== null || !facts.hasSessionNote)
  const agreementLeft = facts.needsAgreement && !facts.acceptedBefore
  const referralClaimId = claimNeedingReferral(facts)
  if (!intakeLeft && !agreementLeft && (!referralClaimId || facts.hasSessionNote)) return null

  const steps: OnboardingStep[] = []
  if (facts.welcomeSentAt) {
    steps.push({ id: "welcome", name: "Welcome email", detail: `Sent ${formatDate(facts.welcomeSentAt)}`, status: "sent" })
  } else if (!facts.hasSessionNote && !intakeDone) {
    // Once the intake is in, there is nothing left for it to ask.
    steps.push({ id: "welcome", name: "Welcome email", detail: "", status: "not_sent" })
  }
  if (intake?.submittedAt) {
    steps.push({ id: "intake", name: "Intake", detail: `Completed ${formatDate(intake.submittedAt)}`, status: "completed" })
  } else if (intakeLeft) {
    const ends = intake?.linkEndsAt ?? null
    const ended = ends !== null && practiceDayOf(ends) < facts.today
    steps.push({
      id: "intake",
      name: "Intake",
      detail: ends ? `Link ${ended ? "ended" : "ends"} ${formatDate(ends)}` : "",
      status: !ends ? "not_sent" : ended ? "link_ended" : "waiting",
    })
  }
  if (agreementLeft) {
    steps.push({
      id: "agreement",
      name: "Agreement",
      detail: intakeLeft ? "Follows the intake" : "Not accepted yet",
      status: "needed",
    })
  }
  if (referralClaimId) {
    steps.push({ id: "referral", name: "Referral", detail: "Medicare needs one", status: "needed" })
  }
  return {
    steps,
    codes: [...(intakeLeft ? (["INTAKE"] as const) : []), ...(agreementLeft ? (["AGREEMENT"] as const) : [])],
    referralClaimId,
  }
}
