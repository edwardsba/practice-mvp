"use client"

import { SAVING } from "@/lib/ui/message-words"

import { useActionState, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import {
  attachFundingApprovalToClaim,
  type FundingFormState,
} from "@/lib/actions/funding"
import { SingleChoiceField } from "@/components/shared/fields"
import { CardGroup } from "@/components/shared/section-card"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SaveForm } from "@/components/shared/save-form"

export type AttachClaimOption = {
  claimId: string
  claimTypeName: string
  isActive: boolean
}

const initialState: FundingFormState = {}

/**
 * In-page picker to attach a referral/approval with no claim to one of the
 * client's claims. Nothing is saved until Save; Cancel leaves it unchanged.
 */
export function AttachToClaimPicker({
  clientId,
  fundingApprovalId,
  claims,
  returnPath,
  onCancel,
}: {
  clientId: string
  fundingApprovalId: string
  claims: AttachClaimOption[]
  returnPath: string
  onCancel: () => void
}) {
  const router = useRouter()
  const [selectedClaimId, setSelectedClaimId] = useState<string>("")
  const [state, formAction, pending] = useActionState(
    attachFundingApprovalToClaim,
    initialState
  )

  useEffect(() => {
    if (state.success) {
      router.refresh()
      onCancel()
    }
  }, [state.success, onCancel, router])

  const ordered = [
    ...claims.filter((row) => row.isActive),
    ...claims.filter((row) => !row.isActive),
  ]

  if (ordered.length === 0) {
    return (
      <CardGroup>
        <p className="text-muted-foreground">
          This client has no claims yet.
        </p>
        <Link
          href={`/funding/claims/new?client_id=${clientId}`}
          className="font-medium text-primary hover:underline"
        >
          + Add claim
        </Link>
        <div>
          <Button kind="secondary" type="button" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </CardGroup>
    )
  }

  return (
    <CardGroup>
    <SaveForm action={formAction} className="space-y-3">
      <input type="hidden" name="client_id" value={clientId} />
      <input type="hidden" name="funding_approval_id" value={fundingApprovalId} />
      <input type="hidden" name="claim_id" value={selectedClaimId} />
      <SingleChoiceField
        id="attach_claim_id"
        label="Attach to a claim"
        value={selectedClaimId}
        required
        clearable={false}
        onChange={setSelectedClaimId}
        options={ordered.map((claim) => ({
          value: claim.claimId,
          label: `${claim.claimTypeName} · ${claim.isActive ? "Active" : "Inactive"}`,
        }))}
      />
      
      <ButtonRow
          error={state.error}
        main={
          <Button kind="main" type="submit" disabled={!selectedClaimId} pending={pending} pendingWords={SAVING}>
          Save
        </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" onClick={onCancel}>
          Cancel
        </Button>
          </>
        }
      />
    </SaveForm>
    </CardGroup>
  )
}
