/**
 * Forms that used to have a page of their own (PN-1). An old link or bookmark opens
 * the panel instead. `next.config.ts` reads this, so it imports nothing.
 */
const id = ":id([0-9a-fA-F-]{36})"

function pair(list: string, panel: string): [string, string][] {
  return [
    [`${list}/new`, `${list}?panel=new-${panel}`],
    [`${list}/${id}/edit`, `${list}/:id?panel=edit-${panel}&id=:id`],
  ]
}

export const MOVED_FORMS: readonly (readonly [from: string, to: string])[] = [
  ["/appointments/new", "/calendar?panel=new-appointment"],
  [`/appointments/${id}/edit`, "/appointments/:id?panel=edit-appointment&id=:id"],
  ...pair("/contacts/professionals", "professional"),
  ...pair("/contacts/organisations", "organisation"),
  ...pair("/funding/claims", "claim"),
  ...pair("/funding/approvals", "funding-approval"),
  ...pair("/funding/approval-types", "approval-type"),
  ...pair("/settings/appointment-types", "appointment-type"),
  ...pair("/settings/report-types", "report-type"),
  ["/practice/edit", "/practice?panel=edit-practice"],
  ["/practitioner/edit", "/practitioner?panel=edit-practitioner"],
  ["/practitioner/memberships/new", "/practitioner?panel=new-membership"],
  [`/practitioner/memberships/${id}/edit`, "/practitioner?panel=edit-membership&id=:id"],
  // Its `?preselect=` comes along by itself.
  [`/clients/${id}/assessments/start`, "/clients/:id/assessments?panel=add-assessment&client_id=:id"],
  [`/clients/${id}/emergency-contacts/:contact/edit`, "/clients/:id"],
  // Each group of a client's details is edited where it is shown.
  [`/clients/${id}/edit`, "/clients/:id"],
]
