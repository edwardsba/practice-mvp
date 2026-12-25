/**
 * Snapshot of every registered page's back arrow, from the live registry.
 * The baseline in back-arrows.baseline.json was taken before the type labels
 * changed. The guard compares this snapshot to that file and never rewrites it.
 */

import baseline from "@/lib/navigation/back-arrows.baseline.json"
import {
  familiesMatch,
  listRegistryEntries,
  matchRegistryKey,
  type PageNavData,
} from "@/lib/navigation/page-registry"
import {
  hasBackArrow,
  isAllowedParentType,
  isNoBackOpener,
} from "@/lib/navigation/page-types"

export const BACK_ARROW_SAMPLE: PageNavData = {
  clientId: "sample-client",
  clientName: "Sample Client",
  appointmentId: "sample-appointment",
  appointmentDate: "2026-11-12",
  sessionNoteId: "sample-note",
  sessionNoteDate: "2026-11-12",
  resultId: "sample-result",
  resultDate: "2026-11-12",
  reportId: "sample-report",
  reportDate: "2026-11-12",
  claimId: "sample-claim",
  approvalId: "sample-approval",
  professionalId: "sample-professional",
  professionalName: "Sample Professional",
  organisationId: "sample-organisation",
  organisationName: "Sample Organisation",
  typeId: "sample-type",
  typeName: "Sample type",
  assessmentCode: "sample-assessment",
  assessmentName: "Sample assessment",
  planId: "sample-plan",
  membershipId: "sample-membership",
  contactId: "sample-contact",
  templateId: "sample-template",
  templateName: "Sample template",
  queryClientId: "sample-client",
}

export type BackArrowSnapshot = {
  hasBackArrow: boolean
  defaultParent: { href: string; label: string } | null
  ownLabel: string
  mayGoBackTo: string[]
  sampleHref: string
  defaultParentKey: string | null
}

function fillHref(pattern: string): string {
  const sample = BACK_ARROW_SAMPLE
  return pattern
    .replace("[client_id]", sample.clientId ?? "")
    .replace("[appointment_id]", sample.appointmentId ?? "")
    .replace("[session_note_id]", sample.sessionNoteId ?? "")
    .replace("[result_id]", sample.resultId ?? "")
    .replace("[report_id]", sample.reportId ?? "")
    .replace("[claim_id]", sample.claimId ?? "")
    .replace("[approval_id]", sample.approvalId ?? "")
    .replace("[professional_id]", sample.professionalId ?? "")
    .replace("[organisation_id]", sample.organisationId ?? "")
    .replace("[type_id]", sample.typeId ?? "")
    .replace("[assessment_code]", sample.assessmentCode ?? "")
    .replace("[instance_id]", "sample-instance")
    .replace("[plan_id]", sample.planId ?? "")
    .replace("[membership_id]", sample.membershipId ?? "")
    .replace("[contact_id]", sample.contactId ?? "")
    .replace("[template_id]", sample.templateId ?? "")
}

export function snapshotBackArrows(): Record<string, BackArrowSnapshot> {
  const entries = listRegistryEntries()
  const data = BACK_ARROW_SAMPLE
  const out: Record<string, BackArrowSnapshot> = {}
  for (const entry of entries) {
    const back = hasBackArrow(entry.type, { menuEntity: entry.menuEntity })
    const parent = entry.defaultParent(data)
    const mayGoBackTo: string[] = []
    if (back) {
      const destFamily = entry.family(data)
      for (const opener of entries) {
        if (opener.route === entry.route) continue
        const allowed = isAllowedParentType(entry.type, opener.type, {
          formMode: entry.formMode,
          menuEntity: entry.menuEntity,
          extraAllowedParentTypes: entry.extraAllowedParentTypes,
        })
        if (!allowed) continue
        const openerFamily = opener.family(data)
        const entityToEntity =
          entry.type === "details:entity" && opener.type === "details:entity"
        const sameFamily =
          entityToEntity ||
          familiesMatch(destFamily, openerFamily) ||
          isNoBackOpener(opener.type)
        if (!sameFamily) continue
        mayGoBackTo.push(opener.route)
      }
      mayGoBackTo.sort()
    }
    out[entry.route] = {
      hasBackArrow: back,
      defaultParent: parent,
      ownLabel: entry.ownLabel(data),
      mayGoBackTo,
      sampleHref: fillHref(entry.route),
      defaultParentKey: parent
        ? matchRegistryKey(parent.href.split("?")[0] ?? parent.href)
        : null,
    }
  }
  return out
}

export function readBackArrowBaseline(): Record<string, BackArrowSnapshot> {
  return baseline as Record<string, BackArrowSnapshot>
}
