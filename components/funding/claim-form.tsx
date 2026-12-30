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
import { SectionCard } from "@/components/shared/section-card"
import {
  isInsurerClaim,
  isMedicareClaim,
  isNdisClaim,
} from "@/lib/funding/format"
import { safeReturnTo } from "@/lib/navigation/safe-return-to"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { SaveForm } from "@/components/shared/save-form"

type ClientOption = {
  clientId: string
  firstName: string
  preferredName: string | null
  lastName: string
}

type ClaimTypeOption = {
  claimTypeId: string
  claimTypeName: string
  code: string | null
}

type OrganisationOption = {
  organisationId: string
  organisationName: string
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
  clients,
  claimTypes,
  organisations,
  initialValues,
  cancelHref,
  returnTo,
  lockClient = false,
}: {
  clients: ClientOption[]
  claimTypes: ClaimTypeOption[]
  organisations: OrganisationOption[]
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
          {clientLocked && initialValues?.clientId ? (
            <input
              type="hidden"
              name="client_id"
              value={initialValues.clientId}
            />
          ) : null}
          <input
            type="hidden"
            name="claim_type_id"
            value={selectedClaimTypeId}
          />

          <SelectField
            id="client_id"
            label="Client"
            name={clientLocked ? undefined : "client_id"}
            required={!clientLocked}
            defaultValue={initialValues?.clientId ?? ""}
            disabled={clientLocked}
          >
            <option value="" disabled>
              Select a client
            </option>
            {clients.map((client) => (
              <option key={client.clientId} value={client.clientId}>
                {clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}
              </option>
            ))}
          </SelectField>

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
                <SelectField
                  id="insurance_organisation_id"
                  label="Plan manager"
                  name="insurance_organisation_id"
                  defaultValue={initialValues?.insuranceOrganisationId ?? ""}
                  emptyLabel="Select organisation"
                  options={organisations.map((org) => ({
                    value: org.organisationId,
                    label: org.organisationName,
                  }))}
                />
              ) : null}
            </>
          ) : null}

          {showInsurance ? (
            <>
              <SelectField
                id="insurance_organisation_id"
                label="Insurance organisation"
                name="insurance_organisation_id"
                defaultValue={initialValues?.insuranceOrganisationId ?? ""}
                emptyLabel="Select organisation"
                options={organisations.map((org) => ({
                  value: org.organisationId,
                  label: org.organisationName,
                }))}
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