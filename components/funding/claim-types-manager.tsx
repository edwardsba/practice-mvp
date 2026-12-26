"use client"

import { useActionState, useEffect, useState } from "react"

import { upsertClaimType, type FundingFormState } from "@/lib/actions/funding"
import { TextField } from "@/components/shared/fields"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { ActionError } from "@/components/shared/messages"
import { emptyList } from "@/lib/ui/message-words"

export function ClaimTypesManager({
  practiceId,
  claimTypes,
}: {
  practiceId: string
  claimTypes: Array<{ claimTypeId: string; claimTypeName: string }>
}) {
  const [editingId, setEditingId] = useState<string | null>(null)

  return (
    <div className="space-y-6">
      <AddClaimTypeForm practiceId={practiceId} />

      <RecordList
        page="/funding/claim-types"
        empty={emptyList("claim types")}
        columns={[{ id: "name", label: "Claim type name", part: "name" }]}
        items={claimTypes.map((claimType) => {
          const isEditing = editingId === claimType.claimTypeId
          return {
            key: claimType.claimTypeId,
            onOpen: isEditing ? undefined : () => setEditingId(claimType.claimTypeId),
            cells: { name: claimType.claimTypeName },
            replace: isEditing ? (
              <EditClaimTypeForm
                practiceId={practiceId}
                claimTypeId={claimType.claimTypeId}
                defaultName={claimType.claimTypeName}
                onDone={() => setEditingId(null)}
              />
            ) : undefined,
          }
        })}
      />
    </div>
  )
}

function AddClaimTypeForm({ practiceId }: { practiceId: string }) {
  const [state, formAction, pending] = useActionState(
    upsertClaimType.bind(null, practiceId, undefined) as (
      prevState: FundingFormState,
      formData: FormData
    ) => Promise<FundingFormState>,
    {} as FundingFormState
  )

  return (
    <form action={formAction} className="space-y-2">
      <TextField
        id="new_claim_type_name"
        label="Claim type name"
        name="claim_type_name"
        required
        placeholder="e.g. Medicare"
        action={
          <ButtonRow
            main={
              <Button kind="main" type="submit" disabled={pending}>
                {pending ? "Adding…" : "+ Add claim type"}
              </Button>
            }
          />
        }
      />
      {state.error ? (
        <ActionError>{state.error}</ActionError>
      ) : null}
    </form>
  )
}

function EditClaimTypeForm({
  practiceId,
  claimTypeId,
  defaultName,
  onDone,
}: {
  practiceId: string
  claimTypeId: string
  defaultName: string
  onDone: () => void
}) {
  const [state, formAction, pending] = useActionState(
    upsertClaimType.bind(null, practiceId, claimTypeId) as (
      prevState: FundingFormState,
      formData: FormData
    ) => Promise<FundingFormState>,
    {} as FundingFormState
  )

  useEffect(() => {
    if (state.success) {
      onDone()
    }
  }, [state.success, onDone])

  return (
    <form action={formAction}>
      <TextField
        id={`edit_claim_type_${claimTypeId}`}
        label="Claim type name"
        hideLabel
        name="claim_type_name"
        defaultValue={defaultName}
        required
        action={
          <ButtonRow
        main={
          <Button kind="main" type="submit" disabled={pending}>
              Save
            </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" onClick={onDone}>
              Cancel
            </Button>
          </>
        }
      />
        }
      />
    </form>
  )
}