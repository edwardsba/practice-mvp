"use client"

import { SAVING } from "@/lib/ui/message-words"

import { useActionState, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { usePageMove } from "@/components/shared/leaving"

import { upsertClaim, type FundingFormState } from "@/lib/actions/funding"
import { MedicareFields } from "@/components/funding/medicare-fields"
import { DateRangeField } from "@/components/shared/date-fields"
import {
  SelectField,
  SingleChoiceField,
  TextField,
} from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { RecordPicker } from "@/components/shared/record-picker/record-picker"
import { SectionCard } from "@/components/shared/section-card"
import {
  isInsurerClaim,
  isMedicareClaim,
  isNdisClaim,
} from "@/lib/funding/format"
import type { PickerRow } from "@/lib/pickers/search"
import { safeReturnTo } from "@/lib/navigation/safe-return-to"
import { SaveForm } from "@/components/shared/save-form"

type ClaimTypeOption = {
  claimTypeId: string
  claimTypeName: string
  code: string | null
}

type ClaimInitialValues = {
  claimId?: string
  clientId?: string
  claimTypeId?: string
  medicareCardNumber?: string | null
  medicareIrn?: string | null
  medicareExpiry?: string | null
  insuranceOrganisationId?: string | null
  insuranceReferenceNumber?: string | null
  planManagement?: string | null
  startDate?: string | null
  endDate?: string | null
}

export function ClaimForm({
  client = null,
  claimTypes,
  organisation = null,
  initialValues,
  cancelHref,
  returnTo,
  lockClient = false,
}: {
  /** Who the claim is already for, so the box can say so. */
  client?: PickerRow | null
  claimTypes: ClaimTypeOption[]
  /** The plan manager or insurer already on the claim. */
  organisation?: PickerRow | null
  initialValues?: ClaimInitialValues
  cancelHref: string
  returnTo?: string
  lockClient?: boolean
}) {
  const router = useRouter()
  const move = usePageMove()
  const [state, formAction, pending] = useActionState(
    upsertClaim.bind(null, initialValues?.claimId) as (
      prevState: FundingFormState,
      formData: FormData
    ) => Promise<FundingFormState>,
    {} as FundingFormState
  )
  const [selectedClaimTypeId, setSelectedClaimTypeId] = useState(
    initialValues?.claimTypeId ?? claimTypes[0]?.claimTypeId ?? ""
  )
  const clientLocked = lockClient || Boolean(initialValues?.claimId)

  const selectedClaimType = useMemo(
    () => claimTypes.find((type) => type.claimTypeId === selectedClaimTypeId),
    [claimTypes, selectedClaimTypeId]
  )

  const showMedicare = isMedicareClaim(selectedClaimType?.code)
  const showInsurance = isInsurerClaim(selectedClaimType?.code)
  const showNdis = isNdisClaim(selectedClaimType?.code)
  const [planManagement, setPlanManagement] = useState(
    initialValues?.planManagement ?? ""
  )

  useEffect(() => {
    if (state.success && state.claimId) {
      const safe = safeReturnTo(returnTo)
      if (safe) {
        // Preserve mid-flow "created claim" hand-off when returning to an approval form.
        if (safe.includes("/funding/approvals")) {
          const separator = safe.includes("?") ? "&" : "?"
          move.saved(`${safe}${separator}created_claim_id=${state.claimId}`)
        } else {
          move.saved(safe)
        }
      } else {
        move.saved(`/funding/claims/${state.claimId}`)
      }
      router.refresh()
    }
  }, [state.success, state.claimId, returnTo, router, move])

  return (
    <SectionCard title={<>{initialValues?.claimId ? "Edit claim" : "Add claim"}</>}>
<SaveForm action={formAction} className="space-y-4">
          <input
            type="hidden"
            name="claim_type_id"
            value={selectedClaimTypeId}
          />

          <RecordPicker
            id="client_id"
            type="client"
            label="Client"
            name="client_id"
            required
            locked={clientLocked}
            defaultValue={initialValues?.clientId ?? ""}
            chosen={client}
          />

          <SelectField
            id="claim_type_id"
            label="Claim type"
            required
            value={selectedClaimTypeId}
            onChange={setSelectedClaimTypeId}
          >
            {claimTypes.map((type) => (
              <option key={type.claimTypeId} value={type.claimTypeId}>
                {type.claimTypeName}
              </option>
            ))}
          </SelectField>

          {showMedicare ? (
            <MedicareFields
              medicareCardNumber={initialValues?.medicareCardNumber}
              medicareIrn={initialValues?.medicareIrn}
              medicareExpiry={initialValues?.medicareExpiry}
            />
          ) : null}

          {showNdis ? (
            <>
              <TextField
                id="insurance_reference_number"
                label="NDIS number"
                name="insurance_reference_number"
                defaultValue={initialValues?.insuranceReferenceNumber ?? ""}
              />
              <SingleChoiceField
                id="plan_management"
                label="Plan management"
                name="plan_management"
                value={planManagement}
                onChange={setPlanManagement}
                options={[
                  { value: "plan_managed", label: "Plan managed" },
                  { value: "self_managed", label: "Self-managed" },
                ]}
              />
              {planManagement === "plan_managed" ? (
                <RecordPicker
                  id="insurance_organisation_id"
                  type="organisation"
                  label="Plan manager"
                  name="insurance_organisation_id"
                  defaultValue={initialValues?.insuranceOrganisationId ?? ""}
                  chosen={organisation}
                />
              ) : null}
            </>
          ) : null}

          {showInsurance ? (
            <>
              <RecordPicker
                id="insurance_organisation_id"
                type="organisation"
                label="Insurance organisation"
                name="insurance_organisation_id"
                defaultValue={initialValues?.insuranceOrganisationId ?? ""}
                chosen={organisation}
              />
              <TextField
                id="insurance_reference_number"
                label="Insurance reference no."
                name="insurance_reference_number"
                defaultValue={initialValues?.insuranceReferenceNumber ?? ""}
              />
            </>
          ) : null}

          <DateRangeField
            id="claim"
            startName="start_date"
            endName="end_date"
            defaultStart={initialValues?.startDate ?? ""}
            defaultEnd={initialValues?.endDate ?? ""}
          />

          

          <ButtonRow
          error={state.error}
        main={
          <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
          Save
            </Button>
        }
        secondary={
          <>
          <Button kind="secondary" href={cancelHref}>Cancel</Button>
          </>
        }
      />
        </SaveForm>
</SectionCard>
  )
}