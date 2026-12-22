/**
 * MD.1.3: Undo puts a client decision back. Pure plans, no database.
 */

import assert from "node:assert/strict"

import {
  intakeDecisionCanUndo,
  planClientDecisionUndo,
  type ClientDecisionUndoSnapshot,
} from "@/lib/client-background/client-decision-undo"
import type { InterviewClientDecision } from "@/lib/client-background/interview-answers"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
}

const at = "2026-12-23T00:00:00.000Z"

function base(decision: InterviewClientDecision | null): ClientDecisionUndoSnapshot {
  return {
    fieldKey: "intake.instance.prescriber.0",
    decision,
    supervisingProfessionalId: "doc-new",
    takingMedication: "yes",
    clientProfessionalIds: ["doc-old", "doc-new", "gp-old", "gp-new"],
    mainProfessionalId: "gp-new",
    contacts: [
      { medicalContactId: "mc-old", professionalId: "doc-old", isMain: false, notes: null },
      { medicalContactId: "mc-new", professionalId: "doc-new", isMain: false, notes: null },
      { medicalContactId: "mc-gp-old", professionalId: "gp-old", isMain: false, notes: null },
      { medicalContactId: "mc-gp-new", professionalId: "gp-new", isMain: true, notes: null },
    ],
    otherDecisions: [],
    claims: [{
    claimId: "claim-1",
    active: true,
    claimTypeId: "type-fund",
    insuranceOrganisationId: "org-new",
    insuranceReferenceNumber: null,
    startDate: null,
    endDate: null,
    planManagement: null,
  }],
    claimDeleteBlock: null,
    contactDeleteBlock: null,
    historyIssueId: null,
  }
}

const prescriberDecision: InterviewClientDecision = {
  choice: "used",
  at,
  recordId: "mc-new",
  restore: {
    kind: "prescriber",
    previousProfessionalId: "doc-old",
    previousTakingMedication: "yes",
    createdContact: true,
    linkedProfessionalId: "doc-new",
    medicalContactId: "mc-new",
  },
}

const replaced = planClientDecisionUndo(base(prescriberDecision))
check("prescriber replaced restores previous doctor", replaced.status === "undo" && replaced.restorePrescriber, {
  supervisingProfessionalId: "doc-old",
  takingMedication: "yes",
})
check("prescriber replaced removes the contact Link created", replaced.status === "undo" && replaced.removeMedicalContactId, "mc-new")

const noneBefore = planClientDecisionUndo(
  base({
    ...prescriberDecision,
    restore: {
      kind: "prescriber",
      previousProfessionalId: null,
      previousTakingMedication: "yes",
      createdContact: true,
      linkedProfessionalId: "doc-new",
      medicalContactId: "mc-new",
    },
  })
)
check("prescriber with none before goes back to none", noneBefore.status === "undo" && noneBefore.restorePrescriber?.supervisingProfessionalId, null)

const emptyTaking = planClientDecisionUndo(
  base({
    ...prescriberDecision,
    restore: {
      kind: "prescriber",
      previousProfessionalId: null,
      previousTakingMedication: null,
      createdContact: false,
      linkedProfessionalId: "doc-new",
      medicalContactId: "mc-new",
    },
  })
)
check("takingMedication empty before is restored", emptyTaking.status === "undo" && emptyTaking.restorePrescriber?.takingMedication, null)

const changedSince = planClientDecisionUndo({
  ...base(prescriberDecision),
  supervisingProfessionalId: "doc-later",
})
check("prescriber changed since is left", changedSince.status === "undo" && changedSince.restorePrescriber, null)
check("changed since still clears the decision", changedSince.status === "undo" && changedSince.clearDecision, true)

const removedSince = planClientDecisionUndo({
  ...base(prescriberDecision),
  clientProfessionalIds: ["doc-new"],
})
check(
  "previous doctor removed since leaves prescribing doctor empty",
  removedSince.status === "undo" && removedSince.restorePrescriber?.supervisingProfessionalId,
  null
)

const gpDecision: InterviewClientDecision = {
  choice: "used",
  at,
  recordId: "mc-gp-new",
  restore: {
    kind: "gp",
    previousMainProfessionalId: "gp-old",
    createdContact: true,
    contactCreatedByLink: true,
    linkedProfessionalId: "gp-new",
    medicalContactId: "mc-gp-new",
  },
}
const gpReplaced = planClientDecisionUndo({
  ...base(gpDecision),
  fieldKey: "intake.instance.gp",
})
check("GP replaced restores previous main", gpReplaced.status === "undo" && gpReplaced.restoreMainProfessionalId, "gp-old")

const gpNone = planClientDecisionUndo({
  ...base({
    ...gpDecision,
    restore: {
      kind: "gp",
      previousMainProfessionalId: null,
      createdContact: false,
      contactCreatedByLink: false,
      linkedProfessionalId: "gp-new",
      medicalContactId: "mc-gp-new",
    },
  }),
  fieldKey: "intake.instance.gp",
})
check("GP with none before leaves nobody Main", gpNone.status === "undo" && gpNone.restoreMainProfessionalId, null)

const gpChanged = planClientDecisionUndo({
  ...base(gpDecision),
  fieldKey: "intake.instance.gp",
  mainProfessionalId: "gp-later",
})
check("GP changed since is left", gpChanged.status === "undo" && gpChanged.restoreMainProfessionalId, undefined)

const createdProfessional: InterviewClientDecision = {
  choice: "used",
  at,
  recordId: "mc-new",
  restore: {
    kind: "professional",
    createdContact: true,
    contactCreatedByLink: true,
    linkedProfessionalId: "doc-new",
    medicalContactId: "mc-new",
  },
}
const created = planClientDecisionUndo({
  ...base(createdProfessional),
  fieldKey: "intake.instance.professional.0",
  supervisingProfessionalId: null,
})
check("professional Link created is removed", created.status === "undo" && created.removeMedicalContactId, "mc-new")

const alreadyListed = planClientDecisionUndo({
  ...base({
    ...createdProfessional,
    restore: {
      kind: "professional",
      createdContact: false,
      contactCreatedByLink: false,
      linkedProfessionalId: "doc-new",
      medicalContactId: "mc-new",
    },
  }),
  fieldKey: "intake.instance.professional.0",
  supervisingProfessionalId: null,
})
check("professional already on the list stays", alreadyListed.status === "undo" && alreadyListed.removeMedicalContactId, null)

const sharedFirst = planClientDecisionUndo({
  ...base(createdProfessional),
  fieldKey: "intake.instance.professional.0",
  supervisingProfessionalId: null,
  otherDecisions: [
    {
      fieldKey: "intake.instance.professional.1",
      recordId: "mc-new",
      restore: {
        kind: "professional",
        createdContact: false,
        contactCreatedByLink: true,
        linkedProfessionalId: "doc-new",
        medicalContactId: "mc-new",
      },
    },
  ],
})
check("two lines: undo the creator first leaves the contact", sharedFirst.status === "undo" && sharedFirst.removeMedicalContactId, null)

const sharedSecond = planClientDecisionUndo({
  ...base({
    ...createdProfessional,
    restore: {
      kind: "professional",
      createdContact: false,
      contactCreatedByLink: true,
      linkedProfessionalId: "doc-new",
      medicalContactId: "mc-new",
    },
  }),
  fieldKey: "intake.instance.professional.1",
  supervisingProfessionalId: null,
})
check("two lines: undo the second after the first removes the contact", sharedSecond.status === "undo" && sharedSecond.removeMedicalContactId, "mc-new")

const claimDecision: InterviewClientDecision = {
  choice: "used",
  at,
  recordId: "claim-1",
  restore: {
    kind: "claim",
    createdClaimId: "claim-1",
    written: {
      claimTypeId: "type-fund",
      insuranceOrganisationId: "org-new",
      insuranceReferenceNumber: null,
      startDate: null,
      endDate: null,
      planManagement: null,
    },
  },
}
const claimFree = planClientDecisionUndo({
  ...base(claimDecision),
  fieldKey: "intake.instance.insurer",
})
check("insurer with nothing attached deletes the claim", claimFree.status === "undo" && claimFree.deleteClaimId, "claim-1")

const claimChanged = planClientDecisionUndo({
  ...base(claimDecision),
  fieldKey: "intake.instance.health_fund",
  claims: [{
    claimId: "claim-1",
    active: true,
    claimTypeId: "type-fund",
    insuranceOrganisationId: "org-new",
    insuranceReferenceNumber: "REF-9",
    startDate: "2026-01-01",
    endDate: null,
    planManagement: null,
  }],
})
check("a claim changed since Link is kept", claimChanged.status === "undo" && claimChanged.deleteClaimId, null)
check("a changed claim still clears the decision", claimChanged.status === "undo" && claimChanged.clearDecision, true)

const claimBlocked = planClientDecisionUndo({
  ...base(claimDecision),
  fieldKey: "intake.instance.health_fund",
  claimDeleteBlock: "Cannot delete: 1 active funding approvals use this claim.",
})
check("attached claim blocks undo", claimBlocked, {
  status: "blocked",
  message: "Cannot delete: 1 active funding approvals use this claim.",
})

const planDecision: InterviewClientDecision = {
  choice: "used",
  at,
  recordId: "claim-1",
  restore: {
    kind: "plan_manager",
    claimId: "claim-1",
    previousPlanManagerId: "org-old",
    linkedOrganisationId: "org-new",
  },
}
const planReplaced = planClientDecisionUndo({
  ...base(planDecision),
  fieldKey: "intake.instance.plan_manager",
})
check("plan manager replaced restores the previous one", planReplaced.status === "undo" && planReplaced.restorePlanManager, {
  claimId: "claim-1",
  organisationId: "org-old",
})

const planNone = planClientDecisionUndo({
  ...base({
    ...planDecision,
    restore: {
      kind: "plan_manager",
      claimId: "claim-1",
      previousPlanManagerId: null,
      linkedOrganisationId: "org-new",
    },
  }),
  fieldKey: "intake.instance.plan_manager",
})
check("plan manager with none before goes back to none", planNone.status === "undo" && planNone.restorePlanManager?.organisationId, null)

const planChanged = planClientDecisionUndo({
  ...base(planDecision),
  fieldKey: "intake.instance.plan_manager",
  claims: [{
    claimId: "claim-1",
    active: true,
    claimTypeId: "type-ndis",
    insuranceOrganisationId: "org-later",
    insuranceReferenceNumber: null,
    startDate: null,
    endDate: null,
    planManagement: "plan_managed",
  }],
})
check("plan manager changed since is left", planChanged.status === "undo" && planChanged.restorePlanManager, null)

const crossed = planClientDecisionUndo({
  ...base({ choice: "kept", at }),
  fieldKey: "intake.instance.gp",
})
check("cross undo clears the decision", crossed.status === "undo" && crossed.audit, "intake_item.dismiss_undone")
check("cross undo restores nothing", crossed.status === "undo" && crossed.removeMedicalContactId, null)

const oldLink = planClientDecisionUndo({
  ...base({ choice: "used", at, recordId: "mc-new" }),
})
check("a link from before this round cannot be undone", oldLink, { status: "nothing" })
check("old link has no Undo button", intakeDecisionCanUndo({ choice: "used", at, recordId: "mc-new" }), false)
check("cross still has Undo", intakeDecisionCanUndo({ choice: "kept", at }), true)

const twice = planClientDecisionUndo(base(null))
check("Undo tapped twice does nothing the second time", twice, { status: "nothing" })

const afterUndoThenLink = planClientDecisionUndo(base(prescriberDecision))
check(
  "Link, Undo, then Link again restores the same previous doctor",
  afterUndoThenLink.status === "undo" && afterUndoThenLink.restorePrescriber?.supervisingProfessionalId,
  "doc-old"
)

console.log("client-decision-undo.selftest.ts: ok")
