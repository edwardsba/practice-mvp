/**
 * MD.1.4: every undoable line starts, Links, Undoes, and ends as it started.
 * Broken kinds prove the test reports the faults it was written for (GU-10).
 */

import assert from "node:assert/strict"

import {
  applyUndoPlan,
  livingClientRecord,
  undoableLineKinds,
  type MemoryClientRecord,
  type UndoableLineKind,
  type UndoableStart,
} from "@/lib/client-background/client-decision-undo"

const STARTS: UndoableStart[] = ["recorded", "empty", "same"]

function sameLiving(a: MemoryClientRecord, b: MemoryClientRecord) {
  assert.deepEqual(livingClientRecord(a), livingClientRecord(b))
}

export function roundTripFaults(kind: UndoableLineKind): string[] {
  const faults: string[] = []
  for (const point of STARTS) {
    const start = kind.start(point)
    const linked = kind.link(start)
    const ended = kind.undo(linked)
    try {
      sameLiving(start, ended)
    } catch {
      faults.push(`${kind.fieldKey}: ${point} did not end as it started`)
    }
    if (Object.keys(ended.decisions).length > 0) {
      faults.push(`${kind.fieldKey}: ${point} left a decision`)
    }
  }

  const start = kind.start("recorded")
  const linked = kind.link(start)
  const changed = kind.laterChange(linked)
  const after = kind.undo(changed)
  const livingChanged = livingClientRecord(changed)
  const livingAfter = livingClientRecord(after)
  const livingLinked = livingClientRecord(linked)
  const laterKept =
    JSON.stringify(livingAfter) !== JSON.stringify(livingLinked) &&
    laterChangeStillThere(kind, livingChanged, livingAfter)
  if (!laterKept) {
    faults.push(`${kind.fieldKey}: a later change was not kept`)
  }
  return faults
}

function laterChangeStillThere(
  kind: UndoableLineKind,
  changed: ReturnType<typeof livingClientRecord>,
  after: ReturnType<typeof livingClientRecord>
) {
  if (kind.fieldKey.includes("health_fund")) {
    const claim = after.claims.find((row) => row.claimId === "claim-new")
    return claim?.insuranceReferenceNumber === "REF-9" && claim.startDate === "2026-01-01"
  }
  if (kind.fieldKey.includes("plan_manager")) {
    return after.claims.find((row) => row.claimId === "claim-ndis")?.insuranceOrganisationId === "org-later"
  }
  if (kind.fieldKey.includes("prescriber")) {
    return after.supervisingProfessionalId === "doc-later"
  }
  if (kind.fieldKey === "intake.instance.gp" && kind.stores.includes("Main")) {
    return after.contacts.some((row) => row.professionalId === "gp-later" && row.isMain)
  }
  if (kind.fieldKey.includes("professional")) {
    return after.contacts.some((row) => row.professionalId === "pro-new" && row.notes === "added after")
  }
  return JSON.stringify(changed) === JSON.stringify(after) || after.contacts.some((row) => row.notes === "added after")
}

const reported: string[] = []
for (const [name, kind] of Object.entries(undoableLineKinds)) {
  const faults = roundTripFaults(kind)
  assert.deepEqual(faults, [], `${name}: ${faults.join("; ")}`)
  reported.push(name)
}
assert.deepEqual(reported.sort(), Object.keys(undoableLineKinds).sort())

const restoresNothing: UndoableLineKind = {
  ...undoableLineKinds.prescriber,
  undo: (record) => {
    const next = {
      ...record,
      contacts: record.contacts.map((row) => ({ ...row })),
      claims: record.claims.map((row) => ({ ...row })),
      issues: record.issues.map((row) => ({ ...row })),
      decisions: {},
    }
    return next
  },
}
assert.ok(
  roundTripFaults(restoresNothing).some((fault) => fault.includes("did not end as it started")),
  "an Undo that restores nothing must be reported"
)

const removesLaterChange: UndoableLineKind = {
  ...undoableLineKinds.claim,
  undo: (record) =>
    applyUndoPlan(record, undoableLineKinds.claim.fieldKey, {
      status: "undo",
      clearDecision: true,
      audit: "intake_item.unlinked",
      restorePrescriber: null,
      restoreMainProfessionalId: undefined,
      removeMedicalContactId: null,
      deleteClaimId: "claim-new",
      restorePlanManager: null,
      deleteHistoryIssueId: null,
    }),
}
assert.ok(
  roundTripFaults(removesLaterChange).some((fault) => fault.includes("later change was not kept")),
  "an Undo that removes a later change must be reported"
)

console.log("client-decision-undo-roundtrip.selftest.ts: ok")
