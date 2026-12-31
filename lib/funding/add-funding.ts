import { panelHref, type PanelStart } from "@/lib/navigation/panel-url"

/** `page` is the address it opens over, which may end in "?…" of its own. */
function over(page: string, panel: "new-claim" | "new-funding-approval", start: PanelStart) {
  const [path, current] = page.split("?") as [string, string?]
  return panelHref(path, panel, { start, current })
}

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
  return over(page, "new-funding-approval", { client_id: clientId, claim_id: claimId, kind })
}

export function newClaimHref(page: string, clientId: string) {
  return over(page, "new-claim", { client_id: clientId })
}

/** What can be added to a client's funding, wherever "+ Add" is. */
export function fundingToAdd(clientId: string, page: string): { label: string; href: string }[] {
  return [
    { label: "Claim", href: newClaimHref(page, clientId) },
    { label: "Funding approval", href: newApprovalHref({ page, clientId, kind: "approval" }) },
    { label: "Referral", href: newApprovalHref({ page, clientId, kind: "referral" }) },
  ]
}
