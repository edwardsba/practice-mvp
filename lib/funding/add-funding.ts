export function newApprovalHref(opts: {
  clientId: string
  returnPath: string
  claimId?: string
  kind: "approval" | "referral"
}) {
  const params = new URLSearchParams()
  params.set("client_id", opts.clientId)
  params.set("kind", opts.kind)
  if (opts.claimId) params.set("claim_id", opts.claimId)
  return `/funding/approvals/new?${params.toString()}`
}

/** What can be added to a client's funding, wherever "+ Add" is. */
export function fundingToAdd(clientId: string, returnPath: string): { label: string; href: string }[] {
  return [
    { label: "Claim", href: `/funding/claims/new?client_id=${clientId}` },
    { label: "Funding approval", href: newApprovalHref({ clientId, returnPath, kind: "approval" }) },
    { label: "Referral", href: newApprovalHref({ clientId, returnPath, kind: "referral" }) },
  ]
}
