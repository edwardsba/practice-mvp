import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import type { TreatmentPlanLinked } from "@/lib/treatment-plans/sections"

/**
 * What has changed since a document was finalised, one sentence each (DP-11).
 * Compares only what the document shows. Pure: nothing is read or saved here.
 */

export type FrozenCrisisPlan = { contacts: EmergencyContactRow[] }

const same = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim() === (b ?? "").trim()

export function crisisPlanChanges(
  frozen: FrozenCrisisPlan,
  contacts: EmergencyContactRow[]
): string[] {
  const changes: string[] = []
  const now = new Map(contacts.map((contact) => [contact.contactId, contact]))
  for (const before of frozen.contacts) {
    const after = now.get(before.contactId)
    if (!after) {
      changes.push(`${before.name} is no longer an emergency contact.`)
      continue
    }
    const facts = [
      same(before.name, after.name) ? null : "name",
      same(before.role, after.role) ? null : "role",
      same(before.phone, after.phone) ? null : "phone number",
      same(before.email, after.email) ? null : "email address",
    ].filter((fact): fact is string => fact !== null)
    if (facts.length > 0) {
      changes.push(
        `${before.name}: the ${listed(facts)} ${facts.length === 1 ? "has" : "have"} changed.`
      )
    }
  }
  const before = new Set(frozen.contacts.map((contact) => contact.contactId))
  for (const contact of contacts) {
    if (!before.has(contact.contactId)) {
      changes.push(`${contact.name} is a new emergency contact.`)
    }
  }
  return changes
}

export function treatmentPlanChanges(
  frozen: TreatmentPlanLinked,
  now: TreatmentPlanLinked
): string[] {
  const changes: string[] = []
  if (!same(frozen.medicationLine, now.medicationLine)) {
    changes.push("Medication supervision has changed.")
  }
  if (frozen.crisisPlan?.crisisPlanId !== now.crisisPlan?.crisisPlanId) {
    changes.push(
      !now.crisisPlan
        ? "The crisis plan is no longer in use."
        : frozen.crisisPlan
          ? "The client has a newer crisis plan."
          : "The client has a crisis plan now."
    )
  }
  return changes
}

type Result = { name: string; id: string | null; shown: string }

function resultsOf(context: SessionNoteViewContext): Result[] {
  const scored = [...context.assessments, ...(context.assistResult ? [context.assistResult] : [])]
  return [
    ...scored.map((result) => ({
      name: result.name,
      id: result.assessmentResultId,
      shown: JSON.stringify([
        result.score,
        result.maxScore,
        result.severity,
        result.functionalImpairmentLabel,
      ]),
    })),
    ...(context.otherResults ?? []).map((result) => ({
      name: result.name,
      id: result.assessmentResultId,
      shown: JSON.stringify([result.score, result.severity]),
    })),
    {
      name: "ASQ",
      id: context.asqResult?.assessmentResultId ?? null,
      shown: JSON.stringify([context.asqResult?.score, context.asqResult?.acuteRiskRating]),
    },
    {
      name: "BTP",
      id: context.btpTargets.length > 0 ? "btp" : null,
      shown: JSON.stringify(context.btpTargets.map((row) => [row.target, row.score])),
    },
    {
      name: "Mental status examination",
      id: context.mseInstance?.sentence ? context.mseInstance.assessmentInstanceId : null,
      shown: context.mseInstance?.sentence ?? "",
    },
    {
      name: "LRAMP",
      id: context.lrampInstance?.assessmentInstanceId ?? null,
      shown: context.lrampInstance?.summaryLine ?? "",
    },
  ]
}

/** Late or changed results. Later appointments and plans don't make a note out of date. */
export function sessionNoteChanges(
  frozen: SessionNoteViewContext,
  now: SessionNoteViewContext
): string[] {
  // A measure that is only listed when it's done has no row to have been empty.
  const listedWhenDone = new Set(frozen.otherResults ? now.otherResults?.map((result) => result.name) : [])
  const before = new Map(resultsOf(frozen).map((result) => [result.name, result]))
  return resultsOf(now).flatMap((result) => {
    const was = before.get(result.name)
    // Not on the note when it was finalised, such as ASSIST before the plan asked for it.
    if (!was) return listedWhenDone.has(result.name) ? [`${result.name}: a result has arrived.`] : []
    if (!result.id) return was.id ? [`${result.name}: the result is no longer here.`] : []
    if (!was.id) return [`${result.name}: a result has arrived.`]
    return was.shown === result.shown ? [] : [`${result.name}: the result has changed.`]
  })
}

function listed(words: string[]): string {
  if (words.length < 2) return words.join("")
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
}
