import { panelHref } from "@/lib/navigation/panel-url"

/** The form for a new referral or funding approval, over the page it is added from. */
export function newApprovalHref({
  page,
  clientId,
  claimId,
  kind,
}: {
  page: string
  clientId: string
  claimId?: string
  kind: "approval" | "referral"
}) {
  return panelHref(page, "new-funding-approval", {
    start: { client_id: clientId, claim_id: claimId, kind },
  })
}

export function newClaimHref(page: string, clientId: string) {
  return panelHref(page, "new-claim", { start: { client_id: clientId } })
}

/** What can be added to a client's funding, wherever "+ Add" is. */
export function fundingToAdd(clientId: string, page: string): { label: string; href: string }[] {
  return [
    { label: "Claim", href: newClaimHref(page, clientId) },
    { label: "Funding approval", href: newApprovalHref({ page, clientId, kind: "approval" }) },
    { label: "Referral", href: newApprovalHref({ page, clientId, kind: "referral" }) },
  ]
}
