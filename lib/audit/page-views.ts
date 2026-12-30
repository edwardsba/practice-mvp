import type { AuditViewKind } from "@/lib/audit/events"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"

/**
 * Why opening a page is not in the audit log (Ben, 29 Dec 2026): only opening
 * one client's clinical record is. A new page can't compile until it is here.
 */
export type NotRecorded =
  | "overview"
  | "list"
  | "new record"
  | "contact details"
  | "booking"
  | "funding"
  | "shared contact"
  | "settings"

export type PageView = AuditViewKind["eventType"] | { notRecorded: NotRecorded }

/** What opening each page records (PV-12). The page calls `recordView` with the same event. */
export const PAGE_VIEWS: Record<PageRegistryKey, PageView> = {
  "/dashboard": { notRecorded: "overview" },
  "/calendar": { notRecorded: "overview" },
  "/clients": { notRecorded: "list" },
  "/appointments": { notRecorded: "list" },
  "/session-notes": { notRecorded: "list" },
  "/reports": { notRecorded: "list" },
  "/funding/claims": { notRecorded: "list" },
  "/funding/approvals": { notRecorded: "list" },
  "/contacts/professionals": { notRecorded: "shared contact" },
  "/contacts/organisations": { notRecorded: "shared contact" },
  "/settings/professions": { notRecorded: "settings" },
  "/settings/appointment-types": { notRecorded: "settings" },
  "/settings/email-templates": { notRecorded: "settings" },
  "/settings/email-variables": { notRecorded: "settings" },
  "/settings/report-types": { notRecorded: "settings" },
  "/settings/assessments": { notRecorded: "settings" },
  "/funding/claim-types": { notRecorded: "settings" },
  "/funding/approval-types": { notRecorded: "settings" },
  "/practice": { notRecorded: "settings" },
  "/practitioner": { notRecorded: "settings" },
  "/clients/[client_id]": { notRecorded: "contact details" },
  "/contacts/professionals/[professional_id]": { notRecorded: "shared contact" },
  "/contacts/organisations/[organisation_id]": { notRecorded: "shared contact" },
  "/clients/[client_id]/edit": { notRecorded: "contact details" },
  "/clients/[client_id]/emergency-contacts/[contact_id]/edit": { notRecorded: "contact details" },
  "/contacts/professionals/new": { notRecorded: "shared contact" },
  "/contacts/professionals/[professional_id]/edit": { notRecorded: "shared contact" },
  "/contacts/organisations/new": { notRecorded: "shared contact" },
  "/contacts/organisations/[organisation_id]/edit": { notRecorded: "shared contact" },
  "/practice/edit": { notRecorded: "settings" },
  "/practitioner/edit": { notRecorded: "settings" },
  "/practitioner/memberships/new": { notRecorded: "settings" },
  "/practitioner/memberships/[membership_id]/edit": { notRecorded: "settings" },
  "/clients/[client_id]/appointments": { notRecorded: "list" },
  "/clients/[client_id]/session-notes": { notRecorded: "list" },
  "/clients/[client_id]/assessments": { notRecorded: "list" },
  "/clients/[client_id]/reports": { notRecorded: "list" },
  "/clients/[client_id]/claims": { notRecorded: "list" },
  "/clients/[client_id]/communications": { notRecorded: "list" },
  "/clients/[client_id]/background": "client_background.viewed",
  "/clients/[client_id]/assessments/feedback": { notRecorded: "list" },
  "/clients/[client_id]/background/interview": "client_background.viewed",
  "/clients/[client_id]/assessments/start": { notRecorded: "new record" },
  "/clients/[client_id]/assessments/new/[assessment_code]": { notRecorded: "new record" },
  "/clients/[client_id]/assessments/edit/[instance_id]": "assessment.viewed",
  "/appointments/[appointment_id]": { notRecorded: "booking" },
  "/session-notes/[session_note_id]": "session_note.viewed",
  "/clients/[client_id]/session-notes/new": "session_note.viewed",
  "/clients/[client_id]/results/[result_id]": "assessment_result.viewed",
  "/clients/[client_id]/reports/[report_id]": "report.viewed",
  "/clients/[client_id]/reports/sage-sr/[report_id]": "report.viewed",
  "/clients/[client_id]/treatment-plan/[plan_id]": "treatment_plan.viewed",
  "/clients/[client_id]/crisis-plan/[plan_id]": "crisis_plan.viewed",
  "/funding/claims/[claim_id]": { notRecorded: "funding" },
  "/funding/approvals/[approval_id]": { notRecorded: "funding" },
  "/settings/appointment-types/[type_id]": { notRecorded: "settings" },
  "/settings/report-types/[type_id]": { notRecorded: "settings" },
  "/settings/assessments/[assessment_code]": { notRecorded: "settings" },
  "/funding/approval-types/[type_id]": { notRecorded: "settings" },
  "/appointments/new": { notRecorded: "booking" },
  "/appointments/[appointment_id]/edit": { notRecorded: "booking" },
  "/clients/[client_id]/reports/new": { notRecorded: "new record" },
  "/clients/[client_id]/reports/[report_id]/edit": "report.viewed",
  "/clients/[client_id]/treatment-plan/new": { notRecorded: "new record" },
  "/clients/[client_id]/treatment-plan/[plan_id]/edit": "treatment_plan.viewed",
  "/clients/[client_id]/crisis-plan/new": { notRecorded: "new record" },
  "/clients/[client_id]/crisis-plan/[plan_id]/edit": "crisis_plan.viewed",
  "/funding/claims/new": { notRecorded: "funding" },
  "/funding/claims/[claim_id]/edit": { notRecorded: "funding" },
  "/funding/approvals/new": { notRecorded: "funding" },
  "/funding/approvals/[approval_id]/edit": { notRecorded: "funding" },
  "/settings/appointment-types/new": { notRecorded: "settings" },
  "/settings/appointment-types/[type_id]/edit": { notRecorded: "settings" },
  "/settings/report-types/new": { notRecorded: "settings" },
  "/settings/report-types/[type_id]/edit": { notRecorded: "settings" },
  "/funding/approval-types/new": { notRecorded: "settings" },
  "/funding/approval-types/[type_id]/edit": { notRecorded: "settings" },
  "/settings/email-templates/new": { notRecorded: "settings" },
  "/settings/email-templates/[template_id]/edit": { notRecorded: "settings" },
}
