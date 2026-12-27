"use client"

import { emptyList } from "@/lib/ui/message-words"
import { EmptyLine } from "@/components/shared/messages"
import { useCallback, useEffect, useMemo, useState, type ComponentProps } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import { AttachToClaimPicker } from "@/components/funding/attach-to-claim-picker"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
} from "@/components/shared/details"
import {
  FundingFoldingCard,
  SectionCards,
} from "@/components/shared/section-card"
import { StatusBadge } from "@/components/ui/status-badge"
import { buttonLook } from "@/lib/ui/button-look"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDisplayDate } from "@/lib/funding/format"
import type { ClaimsPageModel } from "@/lib/funding/claims-page"
import {
  referralCardBodyLines,
  REFERRAL_SOURCES,
  type ReferralSource,
} from "@/lib/funding/referral"
import {
  ACTIVE_STATUS_CONFIG,
  FUNDING_APPROVAL_STATUS_CONFIG,
} from "@/lib/status"
import { Badge } from "@/components/ui/badge"
import { personRoleLabel } from "@/lib/client-background/tree"
import type { RelationshipToClient } from "@/lib/client-background/types"
import {
  attentionStatusBadgeClass,
  doneStatusBadgeClass,
  fundingProgressClass,
} from "@/lib/ui/status-colours"

type RelationshipOption = {
  relationshipRecordId: string
  givenName: string
  relationshipToClient: string
}

function asReferralSource(
  value: string | null | undefined,
): ReferralSource | null {
  if (!value) return null
  return (REFERRAL_SOURCES as readonly string[]).includes(value)
    ? (value as ReferralSource)
    : null
}

function SectionHeading({ children }: { children: string }) {
  return (
    <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </h2>
  )
}

function ClaimStatusPill({ active }: { active: boolean }) {
  return (
    <StatusBadge
      status={active ? "active" : "inactive"}
      statusMap={ACTIVE_STATUS_CONFIG}
    />
  )
}

function ProgressBar({ used, approved }: { used: number; approved: number }) {
  const pct =
    approved > 0 ? Math.min(100, Math.round((used / approved) * 100)) : 0
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={`h-full rounded-full ${fundingProgressClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function approvalDetailsHref(approvalId: string, returnPath: string) {
  return `/funding/approvals/${approvalId}`
}

function newApprovalHref(opts: {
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

function ApprovalCardBody({
  approval,
  relationships,
  showAttach,
  clientId,
  claims,
  returnPath,
}: {
  approval: ClaimsPageModel["referralsWithoutClaim"][number]
  relationships: RelationshipOption[]
  showAttach: boolean
  clientId: string
  claims: Array<{ claimId: string; claimTypeName: string; isActive: boolean }>
  returnPath: string
}) {
  const [attachOpen, setAttachOpen] = useState(false)
  const closeAttach = useCallback(() => setAttachOpen(false), [])

  const referrer =
    approval.referrerId && approval.referrerFirstName
      ? {
          title: approval.referrerTitle,
          firstName: approval.referrerFirstName,
          lastName: approval.referrerLastName ?? "",
          professionName: approval.referrerProfessionName,
        }
      : null

  const whoRecord = approval.referrerRelationshipId
    ? relationships.find(
        (row) => row.relationshipRecordId === approval.referrerRelationshipId,
      )
    : null

  const referralLines = referralCardBodyLines({
    referrer,
    referralSource: asReferralSource(approval.referralSource),
    who: whoRecord
      ? {
          givenName: whoRecord.givenName,
          roleLabel: personRoleLabel({
            relationshipToClient:
              whoRecord.relationshipToClient as RelationshipToClient,
          }),
        }
      : null,
    referrerOther: approval.referrerOther,
    referralDate: approval.referralDate,
    referrerComments: approval.referrerComments,
    formatDate: formatDisplayDate,
  })

  const datesValue = [
    approval.startDate ? formatDisplayDate(approval.startDate) : null,
    approval.endDate ? formatDisplayDate(approval.endDate) : "open",
  ]
    .filter(Boolean)
    .join(" – ")

  const rows: Array<{ label: string; value: string }> = []
  if (approval.startDate || approval.endDate) {
    rows.push({ label: "Dates", value: datesValue || "—" })
  }
  for (const line of referralLines) {
    if (line.label === "Referral date") {
      rows.push({ label: "Referred", value: line.value })
    } else if (line.label === "Referrer comments") {
      rows.push({ label: "Comments", value: line.value })
    } else {
      rows.push(line)
    }
  }
  if (approval.kind === "funding_approval") {
    rows.push({
      label: "Sessions",
      value: approval.usedLine ?? `${approval.appointmentsAttended} used`,
    })
  }

  return (
    <div className="space-y-3">
      {rows.length > 0 ? (
        <div>
          <DetailList>
            {rows.map((row) =>
              row.label === "Comments" ? (
                <LongTextValue key={row.label} label={row.label}>
                  {row.value.trim() && row.value !== "—" ? (
                    row.value
                  ) : (
                    <EmptyValue />
                  )}
                </LongTextValue>
              ) : (
                <DetailLine
                  key={row.label}
                  label={row.label}
                  value={
                    !row.value.trim() || row.value === "—" ? (
                      <EmptyValue />
                    ) : (
                      row.value
                    )
                  }
                />
              ),
            )}
          </DetailList>
        </div>
      ) : null}

      {approval.appointmentsApproved != null ? (
        <ProgressBar
          used={approval.appointmentsAttended}
          approved={approval.appointmentsApproved}
        />
      ) : null}

      {approval.reportTag ? (
        <span
          className={
            approval.reportTag.kind === "sent"
              ? doneStatusBadgeClass
              : attentionStatusBadgeClass
          }
        >
          {approval.reportTag.label}
        </span>
      ) : null}

      <div className="flex flex-col items-start gap-2">
        <Link
          href={approvalDetailsHref(approval.fundingApprovalId, returnPath)}
          className="text-sm font-medium text-primary hover:underline"
        >
          Funding approval details ›
        </Link>
        {showAttach ? (
          attachOpen ? (
            <AttachToClaimPicker
              clientId={clientId}
              fundingApprovalId={approval.fundingApprovalId}
              claims={claims}
              returnPath={returnPath}
              onCancel={closeAttach}
            />
          ) : (
            <button
              type="button"
              className="text-sm font-medium text-primary hover:underline"
              onClick={() => setAttachOpen(true)}
            >
              Attach to a claim ›
            </button>
          )
        ) : null}
      </div>
    </div>
  )
}

function ApprovalCard({
  approval,
  relationships,
  showAttach,
  clientId,
  claims,
  returnPath,
}: {
  approval: ClaimsPageModel["referralsWithoutClaim"][number]
  relationships: RelationshipOption[]
  showAttach?: boolean
  clientId: string
  claims: Array<{ claimId: string; claimTypeName: string; isActive: boolean }>
  returnPath: string
}) {
  return (
    <FundingFoldingCard
      page="/clients/[client_id]/claims"
      id={`referral-${approval.fundingApprovalId}`}
      variant="light"
      defaultOpen={approval.initiallyOpen}
      header={
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              {approval.kindLabel}
            </span>
            {showAttach ? <Badge variant="warning">To attach</Badge> : null}
            <StatusBadge
              status={approval.approvalStatus}
              statusMap={FUNDING_APPROVAL_STATUS_CONFIG}
            />
          </div>
          <p className="text-sm font-semibold">{approval.name}</p>
          <p className="text-sm text-muted-foreground">
            {approval.headerDetail}
          </p>
        </div>
      }
    >
      <ApprovalCardBody
        approval={approval}
        relationships={relationships}
        showAttach={Boolean(showAttach)}
        clientId={clientId}
        claims={claims}
        returnPath={returnPath}
      />
    </FundingFoldingCard>
  )
}

function ClaimCard({
  claim,
  clientId,
  returnPath,
  relationships,
  allClaims,
}: {
  claim: ClaimsPageModel["activeClaims"][number]
  clientId: string
  returnPath: string
  relationships: RelationshipOption[]
  allClaims: Array<{
    claimId: string
    claimTypeName: string
    isActive: boolean
  }>
}) {
  return (
    <FundingFoldingCard
      page="/clients/[client_id]/claims"
      id={`claim-${claim.claimId}`}
      variant="strong"
      defaultOpen={claim.initiallyOpen}
      closedSummary={claim.closedSummary}
      header={
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              CLAIM
            </span>
            <ClaimStatusPill active={claim.isActive} />
          </div>
          <p className="text-lg font-semibold leading-tight">
            {claim.claimTypeName}
          </p>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-3 rounded-md bg-muted/60 p-3">
          {claim.detailRows.length > 0 ? (
            <DetailList>
              {claim.detailRows.map((row) => (
                <DetailLine
                  key={row.label}
                  label={row.label}
                  value={
                    !row.value.trim() || row.value === "—" ? (
                      <EmptyValue />
                    ) : (
                      row.value
                    )
                  }
                />
              ))}
            </DetailList>
          ) : null}
          <div>
            <p className="text-xs text-muted-foreground">
              Sessions claimed in {claim.calendarYear}
            </p>
            <p className="text-3xl font-semibold tracking-tight">
              {claim.sessionsClaimedInYear}
            </p>
          </div>
          <Link
            href={`/funding/claims/${claim.claimId}`}
            className="inline-block text-sm font-medium text-primary hover:underline"
          >
            Claim details ›
          </Link>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Funding approvals and referrals ({claim.approvals.length})
          </h3>
          <div className="space-y-2">
            {claim.approvals.map((approval) => (
              <ApprovalCard
                key={approval.fundingApprovalId}
                approval={approval}
                relationships={relationships}
                clientId={clientId}
                claims={allClaims}
                returnPath={returnPath}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link
              href={newApprovalHref({
                clientId,
                returnPath,
                claimId: claim.claimId,
                kind: "approval",
              })}
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
            >
              + Funding approval
            </Link>
            <Link
              href={newApprovalHref({
                clientId,
                returnPath,
                claimId: claim.claimId,
                kind: "referral",
              })}
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
            >
              + Referral
            </Link>
          </div>
        </div>
      </div>
    </FundingFoldingCard>
  )
}

function AddMenuButton({ children, ...rest }: ComponentProps<"button">) {
  return (
    <button type="button" className={buttonLook("add")} {...rest}>
      {children}
    </button>
  )
}

export function ClaimsFundingPage({
  clientId,
  model,
  relationships,
}: {
  clientId: string
  model: ClaimsPageModel
  relationships: RelationshipOption[]
}) {
  const returnPath = `/clients/${clientId}/claims`

  const allClaims = useMemo(
    () =>
      [...model.activeClaims, ...model.inactiveClaims].map((claim) => ({
        claimId: claim.claimId,
        claimTypeName: claim.claimTypeName,
        isActive: claim.isActive,
      })),
    [model.activeClaims, model.inactiveClaims],
  )

  useEffect(() => {
    if (typeof window === "undefined") return
    const hash = window.location.hash.replace(/^#/, "")
    if (!hash) return
    const el = document.getElementById(hash)
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }, [])

  const hasAny =
    model.referralsWithoutClaim.length > 0 ||
    model.activeClaims.length > 0 ||
    model.inactiveClaims.length > 0

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <AddMenuButton>
              <Plus className="size-4" aria-hidden />
              + Add
            </AddMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/funding/claims/new?client_id=${clientId}`}>
                New claim
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href={newApprovalHref({
                  clientId,
                  returnPath,
                  kind: "approval",
                })}
              >
                New funding approval
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href={newApprovalHref({
                  clientId,
                  returnPath,
                  kind: "referral",
                })}
              >
                New referral
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {!hasAny ? (
        <EmptyLine>{emptyList("claims, referrals or funding")}</EmptyLine>
      ) : null}

      {model.referralsWithoutClaim.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading>Referrals without a claim</SectionHeading>
          <SectionCards>
            {model.referralsWithoutClaim.map((approval) => (
              <ApprovalCard
                key={approval.fundingApprovalId}
                approval={approval}
                relationships={relationships}
                showAttach
                clientId={clientId}
                claims={allClaims}
                returnPath={returnPath}
              />
            ))}
          </SectionCards>
          <Link
            href={newApprovalHref({
              clientId,
              returnPath,
              kind: "referral",
            })}
            className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
          >
            + Referral
          </Link>
        </section>
      ) : null}

      {model.activeClaims.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading>Active claims</SectionHeading>
          <SectionCards>
            {model.activeClaims.map((claim) => (
              <ClaimCard
                key={claim.claimId}
                claim={claim}
                clientId={clientId}
                returnPath={returnPath}
                relationships={relationships}
                allClaims={allClaims}
              />
            ))}
          </SectionCards>
        </section>
      ) : null}

      {model.inactiveClaims.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading>Inactive claims</SectionHeading>
          <SectionCards>
            {model.inactiveClaims.map((claim) => (
              <ClaimCard
                key={claim.claimId}
                claim={claim}
                clientId={clientId}
                returnPath={returnPath}
                relationships={relationships}
                allClaims={allClaims}
              />
            ))}
          </SectionCards>
        </section>
      ) : null}
    </div>
  )
}
