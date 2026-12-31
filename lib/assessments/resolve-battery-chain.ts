import {
  clientNeedsAgreement,
  loadCurrentAgreementVersion,
} from "@/lib/agreement/load"
import { withAgreementStep } from "@/lib/agreement/chain"
import { loadOwnQuestions } from "@/lib/assessments/load-new-form"
import { loadSendableAssessmentByUpperCode } from "@/lib/assessments/load-sendable-assessments"
import {
  orderSendableAssessments,
  type SendableAssessment,
} from "@/lib/assessments/sendable-assessments"

export type ResolveBatteryChainResult =
  | { ok: true; codes: string[]; smartGoals: string[] }
  | { ok: false; error: string }

/**
 * Validate requested codes against sendable DB definitions, canonicalise to
 * the database's exact assessment_code, order for the chain, and drop BTP when
 * there are no SMART goals.
 */
export async function resolveBatteryChainCodes(
  clientId: string,
  practiceId: string,
  requestedCodes: string[]
): Promise<ResolveBatteryChainResult> {
  const sendableByUpper = await loadSendableAssessmentByUpperCode()
  const smartGoals = await loadOwnQuestions(clientId, practiceId)

  const matched: SendableAssessment[] = []
  const seenUpper = new Set<string>()

  for (const raw of requestedCodes) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const upper = trimmed.toUpperCase()
    if (seenUpper.has(upper)) continue

    const sendable = sendableByUpper.get(upper)
    if (!sendable) {
      return {
        ok: false,
        error: `${trimmed} can't be sent to a client.`,
      }
    }

    seenUpper.add(upper)
    matched.push(sendable)
  }

  const ordered = orderSendableAssessments(matched)
  const codes = ordered
    .map((item) => item.assessmentCode)
    .filter((code) => {
      if (code.toUpperCase() !== "BTP") return true
      return smartGoals.length > 0
    })

  const needsAgreement = await clientNeedsAgreement(clientId, practiceId)
  const withAgreement = withAgreementStep(codes, needsAgreement)

  if (withAgreement.some((code) => code.toUpperCase() === "AGREEMENT")) {
    const current = await loadCurrentAgreementVersion(practiceId)
    if (!current) {
      return {
        ok: false,
        error: "There's no current agreement to send.",
      }
    }
  }

  return { ok: true, codes: withAgreement, smartGoals }
}
