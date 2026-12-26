"use client"

import Link from "next/link"
import { useActionState, useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import {
  createUnplacedReferrerPerson,
  upsertFundingApproval,
  type FundingFormState,
} from "@/lib/actions/funding"
import { saveProfessionalAction } from "@/lib/actions/contacts"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import { DateField, DateRangeField } from "@/components/shared/date-fields"
import {
  SingleChoiceField,
  LockedField,
  LongTextField,
  NumberField,
  SelectField,
  TextField,
} from "@/components/shared/fields"
import {
  clearFundingApprovalDraft,
  loadFundingApprovalDraft,
  saveFundingApprovalDraft,
} from "@/lib/funding/funding-approval-draft"
import {
  defaultFundingFormKind,
  type FundingFormKind,
} from "@/lib/funding/funding-form-kind"
import {
  claimOptionsWithPrivateFirst,
  CREATE_PRIVATE_CLAIM,
  isPrivateClaimSelection,
  privateApprovalTypeId,
  REFERRAL_SOURCE_LABELS,
  REFERRAL_SOURCES,
  type ReferralSource,
} from "@/lib/funding/referral"
import { safeReturnTo } from "@/lib/navigation/safe-return-to"
import {
  ADDABLE_RELATIONSHIP_GROUPS,
  RELATIONSHIP_TO_CLIENT_LABELS,
  type RelationshipToClient,
} from "@/lib/client-background/types"
import { personRoleLabel } from "@/lib/client-background/tree"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  addMonthsToDateString,
  APPROVAL_STATUS_LABELS,
  APPROVAL_STATUSES,
  isMedicareClaim,
} from "@/lib/funding/format"
import { cn } from "@/lib/utils"
import { clientNameOnScreen } from "@/lib/clients/client-name"

type ClientOption = {
  clientId: string
  firstName: string
  preferredName: string | null
  lastName: string
}

type ApprovalTypeOption = {
  fundingApprovalTypeId: string
  name: string
  claimTypeId: string | null
  durationMonths: number | null
  appointmentsApproved: number | null
  reports: Array<{ appointmentNumber: number; reportType: string }>
}

type ClaimOption = {
  claimId: string
  clientId?: string
  claimTypeId: string | null
  claimTypeName: string
  claimTypeCode?: string | null
  startDate?: string | null
}

type ReferrerOption = {
  professionalId: string
  title?: string | null
  firstName: string
  lastName: string
  professionName?: string | null
  organisationName: string | null
}

type RelationshipOption = {
  relationshipRecordId: string
  givenName: string
  relationshipToClient: string
  blockRole?: string | null
  blockRoleType?: string | null
}

type ProfessionOption = {
  professionId: string
  professionName: string
}

type OrganisationOption = {
  organisationId: string
  organisationName: string
}

type LinkedAppointment = {
  appointmentDate: string
  appointmentTime: string
  location: string | null
}

export type FundingApprovalFormInitialValues = {
  fundingApprovalId?: string
  clientId?: string
  fundingApprovalTypeId?: string | null
  claimId?: string | null
  referrerId?: string | null
  referralDate?: string | null
  referrerComments?: string | null
  referralSource?: string | null
  referrerRelationshipId?: string | null
  referrerOther?: string | null
  startDate?: string | null
  endDate?: string | null
  appointmentsApproved?: number | null
  appointmentsAttended?: number
  approvalStatus?: string
  linkedAppointments?: LinkedAppointment[]
}

export function FundingApprovalForm({
  practiceId,
  clients,
  approvalTypes,
  claims,
  referrers,
  relationships: initialRelationships = [],
  professions = [],
  organisations = [],
  privateClaimTypeId = null,
  initialValues,
  initialKind,
  cancelHref,
  returnTo,
  lockClient = false,
  embedded = false,
  hideActions = false,
  onSaved,
  onCancel,
  onPendingChange,
  onPersonCreated,
}: {
  practiceId: string
  clients: ClientOption[]
  approvalTypes: ApprovalTypeOption[]
  claims: ClaimOption[]
  referrers: ReferrerOption[]
  relationships?: RelationshipOption[]
  professions?: ProfessionOption[]
  organisations?: OrganisationOption[]
  privateClaimTypeId?: string | null
  initialValues?: FundingApprovalFormInitialValues
  /** Query/default kind for new forms (`referral` | `approval`). */
  initialKind?: string | null
  cancelHref?: string
  returnTo?: string
  lockClient?: boolean
  embedded?: boolean
  /** Embedded in a panel whose own footer submits and cancels. */
  hideActions?: boolean
  onSaved?: (fundingApprovalId: string) => void
  onCancel?: () => void
  onPendingChange?: (pending: boolean) => void
  onPersonCreated?: (person: RelationshipOption) => void
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`
  const draftId = initialValues?.fundingApprovalId ?? "new"
  const skipNextTypeAutoFill = useRef(false)
  const [state, formAction, pending] = useActionState(
    upsertFundingApproval.bind(null, initialValues?.fundingApprovalId) as (
      prevState: FundingFormState,
      formData: FormData
    ) => Promise<FundingFormState>,
    {} as FundingFormState
  )

  const [formKind, setFormKind] = useState<FundingFormKind>(() =>
    defaultFundingFormKind({
      kindQuery: initialKind,
      fundingApprovalTypeId: initialValues?.fundingApprovalTypeId,
      isExisting: Boolean(initialValues?.fundingApprovalId),
    })
  )
  const [clientId, setClientId] = useState(initialValues?.clientId ?? "")
  const [claimId, setClaimId] = useState(initialValues?.claimId ?? "")
  const [referrerId, setReferrerId] = useState(initialValues?.referrerId ?? "")
  const [referralDate, setReferralDate] = useState(
    initialValues?.referralDate ?? ""
  )
  const [referrerComments, setReferrerComments] = useState(
    initialValues?.referrerComments ?? ""
  )
  const [referralSource, setReferralSource] = useState(
    (initialValues?.referralSource as ReferralSource | "") ?? ""
  )
  const [referrerRelationshipId, setReferrerRelationshipId] = useState(
    initialValues?.referrerRelationshipId
      ? initialValues.referrerRelationshipId
      : initialValues?.referrerOther
        ? "other"
        : ""
  )
  const [referrerOther, setReferrerOther] = useState(
    initialValues?.referrerOther ?? ""
  )
  const [approvalTypeId, setApprovalTypeId] = useState(
    initialValues?.fundingApprovalTypeId ?? ""
  )
  const [startDate, setStartDate] = useState(initialValues?.startDate ?? "")
  const [endDate, setEndDate] = useState(initialValues?.endDate ?? "")
  const [appointmentsApproved, setAppointmentsApproved] = useState(
    initialValues?.appointmentsApproved?.toString() ?? ""
  )
  const [approvalStatus, setApprovalStatus] = useState(
    initialValues?.approvalStatus ?? "active"
  )
  const [relationshipOptions, setRelationshipOptions] = useState(
    initialRelationships
  )
  const [referrerOptions, setReferrerOptions] = useState(referrers)
  const [addingProfessional, setAddingProfessional] = useState(false)
  const [addingPerson, setAddingPerson] = useState(false)
  const [newPersonName, setNewPersonName] = useState("")
  const [newPersonRole, setNewPersonRole] = useState<RelationshipToClient | "">(
    ""
  )
  const [personError, setPersonError] = useState<string | null>(null)
  const [personPending, setPersonPending] = useState(false)
  const [clearFundingOpen, setClearFundingOpen] = useState(false)

  useEffect(() => {
    setRelationshipOptions(initialRelationships)
  }, [initialRelationships])

  useEffect(() => {
    setReferrerOptions(referrers)
  }, [referrers])

  const selectedType = useMemo(
    () =>
      approvalTypes.find(
        (type) => type.fundingApprovalTypeId === approvalTypeId
      ),
    [approvalTypes, approvalTypeId]
  )

  const clientClaims = useMemo(
    () =>
      claims.filter(
        (claim) => !clientId || !claim.clientId || claim.clientId === clientId
      ),
    [claims, clientId]
  )

  const claimSelectOptions = useMemo(
    () => claimOptionsWithPrivateFirst(clientClaims, privateClaimTypeId),
    [clientClaims, privateClaimTypeId]
  )

  const selectedClaimMeta = useMemo(() => {
    if (!claimId) return null
    if (claimId === CREATE_PRIVATE_CLAIM) {
      return {
        claimId: CREATE_PRIVATE_CLAIM,
        claimTypeId: privateClaimTypeId,
        claimTypeName: "Private",
        claimTypeCode: null,
      }
    }
    return clientClaims.find((claim) => claim.claimId === claimId) ?? null
  }, [claimId, clientClaims, privateClaimTypeId])

  const isMedicare = isMedicareClaim(selectedClaimMeta?.claimTypeCode)
  const isPrivate = isPrivateClaimSelection(claimId, clientClaims)

  const filteredApprovalTypes = useMemo(() => {
    if (isPrivate) {
      return approvalTypes.filter(
        (type) =>
          privateClaimTypeId == null || type.claimTypeId === privateClaimTypeId
      )
    }
    return selectedClaimMeta?.claimTypeId
      ? approvalTypes.filter(
          (type) => type.claimTypeId === selectedClaimMeta.claimTypeId
        )
      : approvalTypes
  }, [approvalTypes, isPrivate, privateClaimTypeId, selectedClaimMeta])

  useEffect(() => {
    const draft = loadFundingApprovalDraft(draftId)
    if (draft) {
      skipNextTypeAutoFill.current = true
      setClientId(draft.clientId || clientId)
      setApprovalTypeId(draft.approvalTypeId || approvalTypeId)
      setClaimId(draft.claimId || claimId)
      setReferrerId(draft.referrerId || referrerId)
      setReferralDate(draft.referralDate || referralDate)
      setReferrerComments(draft.referrerComments || referrerComments)
      setReferralSource((draft.referralSource as ReferralSource | "") || referralSource)
      setReferrerRelationshipId(
        draft.referrerRelationshipId || referrerRelationshipId
      )
      setReferrerOther(draft.referrerOther || referrerOther)
      setStartDate(draft.startDate || startDate)
      setEndDate(draft.endDate || endDate)
      setAppointmentsApproved(
        draft.appointmentsApproved || appointmentsApproved
      )
      clearFundingApprovalDraft(draftId)
    }

    const params = new URLSearchParams(window.location.search)
    const createdClaimId = params.get("created_claim_id")
    if (createdClaimId) {
      setClaimId(createdClaimId)
    }

    const createdReferrerId = params.get("created_referrer_id")
    if (createdReferrerId) {
      setReferrerId(createdReferrerId)
    }

    if (createdClaimId || createdReferrerId) {
      const cleanParams = new URLSearchParams(window.location.search)
      cleanParams.delete("created_claim_id")
      cleanParams.delete("created_referrer_id")
      const cleanUrl = `${window.location.pathname}${cleanParams.toString() ? `?${cleanParams.toString()}` : ""}`
      window.history.replaceState({}, "", cleanUrl)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedType) return
    if (skipNextTypeAutoFill.current) {
      skipNextTypeAutoFill.current = false
      return
    }
    if (!initialValues?.fundingApprovalId) {
      setAppointmentsApproved(
        selectedType.appointmentsApproved?.toString() ?? ""
      )
      if (startDate && selectedType.durationMonths) {
        setEndDate(
          addMonthsToDateString(startDate, selectedType.durationMonths) ?? ""
        )
      }
    }
  }, [approvalTypeId, selectedType, startDate, initialValues?.fundingApprovalId])

  useEffect(() => {
    if (!initialValues?.fundingApprovalId && !startDate && referralDate) {
      setStartDate(referralDate)
      if (selectedType?.durationMonths) {
        setEndDate(
          addMonthsToDateString(referralDate, selectedType.durationMonths) ?? ""
        )
      }
    }
  }, [
    referralDate,
    startDate,
    initialValues?.fundingApprovalId,
    selectedType?.durationMonths,
  ])

  useEffect(() => {
    if (state.success && state.fundingApprovalId) {
      if (embedded) {
        onSaved?.(state.fundingApprovalId)
        router.refresh()
        return
      }
      const safe = safeReturnTo(returnTo)
      if (safe) {
        router.push(safe)
      } else {
        router.push(`/funding/approvals/${state.fundingApprovalId}`)
      }
      router.refresh()
    }
  }, [state.success, state.fundingApprovalId, returnTo, router, embedded, onSaved])

  useEffect(() => {
    onPendingChange?.(pending)
  }, [pending, onPendingChange])

  const isReferral = formKind === "referral"
  const hasFundingValues = Boolean(
    approvalTypeId ||
      startDate ||
      endDate ||
      appointmentsApproved ||
      (approvalStatus && approvalStatus !== "active")
  )

  function clearFundingFields() {
    setApprovalTypeId("")
    setStartDate("")
    setEndDate("")
    setAppointmentsApproved("")
    setApprovalStatus("active")
  }

  function onFormKindChange(next: FundingFormKind) {
    if (next === formKind) return
    if (
      next === "referral" &&
      formKind === "approval" &&
      (initialValues?.fundingApprovalId || hasFundingValues)
    ) {
      setClearFundingOpen(true)
      return
    }
    setFormKind(next)
  }

  function confirmClearFunding() {
    clearFundingFields()
    setFormKind("referral")
  }

  function saveCurrentDraft() {
    saveFundingApprovalDraft(draftId, {
      clientId,
      approvalTypeId,
      claimId,
      referrerId,
      referralDate,
      referrerComments,
      referralSource,
      referrerRelationshipId,
      referrerOther,
      startDate,
      endDate,
      appointmentsApproved,
    })
  }

  function onClaimChange(newClaimId: string) {
    setClaimId(newClaimId)

    if (isPrivateClaimSelection(newClaimId, clientClaims)) {
      const privateTypeId = privateApprovalTypeId(
        approvalTypes,
        privateClaimTypeId
      )
      if (privateTypeId) setApprovalTypeId(privateTypeId)
      return
    }

    const newClaim = clientClaims.find((c) => c.claimId === newClaimId)
    if (newClaim?.claimTypeId && approvalTypeId) {
      const stillValid = approvalTypes.some(
        (type) =>
          type.fundingApprovalTypeId === approvalTypeId &&
          type.claimTypeId === newClaim.claimTypeId
      )
      if (!stillValid) setApprovalTypeId("")
    }
    if (!newClaimId) setApprovalTypeId("")
  }

  async function handleAddPerson() {
    setPersonError(null)
    if (!clientId) {
      setPersonError("Client is required.")
      return
    }
    if (!newPersonName.trim() || !newPersonRole) {
      setPersonError("Given name and relationship are required.")
      return
    }
    setPersonPending(true)
    const result = await createUnplacedReferrerPerson(clientId, {
      givenName: newPersonName,
      relationshipToClient: newPersonRole,
    })
    setPersonPending(false)
    if ("error" in result) {
      setPersonError(result.error ?? "Unable to add person.")
      return
    }
    const person: RelationshipOption = {
      relationshipRecordId: result.relationshipRecordId,
      givenName: newPersonName.trim(),
      relationshipToClient: newPersonRole,
      blockRole: null,
      blockRoleType: null,
    }
    setRelationshipOptions((current) => [...current, person])
    onPersonCreated?.(person)
    setReferrerRelationshipId(result.relationshipRecordId)
    setReferrerOther("")
    setAddingPerson(false)
    setNewPersonName("")
    setNewPersonRole("")
  }

  const hideClientField = lockClient || Boolean(initialValues?.fundingApprovalId)
  const showReferralSource = !referrerId
  const whoValue =
    referrerRelationshipId ||
    (referralSource === "family_or_friend" && referrerOther ? "other" : "")

  const formBody = (
    <>
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="form_kind" value={formKind} />
      <SingleChoiceField
        id="form_kind"
        label="Type"
        value={formKind}
        required
        clearable={false}
        onChange={(value) => onFormKindChange(value as FundingFormKind)}
        options={[
          { value: "referral", label: "Referral" },
          { value: "approval", label: "Funding approval" },
        ]}
      />

      {hideClientField ? (
        <input type="hidden" name="client_id" value={clientId} />
      ) : (
        <SelectField
          id="client_id"
          label="Client"
          name="client_id"
          required
          value={clientId}
          onChange={(value) => {
            setClientId(value)
            setClaimId("")
          }}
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
      )}

      <div className={cn("grid gap-4", !isReferral && "sm:grid-cols-2")}>
        <div>
          <SelectField
            id="claim_id"
            label="Claim"
            name="claim_id"
            required={!isReferral}
            value={claimId}
            onChange={onClaimChange}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  saveCurrentDraft()
                  const returnToUrl = currentUrl
                  const claimUrl = `/funding/claims/new?${clientId ? `client_id=${clientId}&` : ""}returnTo=${encodeURIComponent(returnToUrl)}`
                  window.location.href = claimUrl
                }}
              >
                + Add claim
              </Button>
            }
          >
            <option value="" disabled={!isReferral}>
              {isReferral ? "No claim (optional)" : "Select claim"}
            </option>
            {claimSelectOptions.map((claim) => (
              <option key={claim.claimId} value={claim.claimId}>
                {claim.claimTypeName}
                {"startDate" in claim && claim.startDate
                  ? ` (${claim.startDate})`
                  : ""}
              </option>
            ))}
          </SelectField>
        </div>

        {isReferral ? (
          <input type="hidden" name="funding_approval_type_id" value="" />
        ) : (
          <SelectField
            id="funding_approval_type_id"
            label="Funding approval type"
            name="funding_approval_type_id"
            required
            value={approvalTypeId}
            onChange={setApprovalTypeId}
          >
            <option value="" disabled>
              Select approval type
            </option>
            {filteredApprovalTypes.map((type) => (
              <option
                key={type.fundingApprovalTypeId}
                value={type.fundingApprovalTypeId}
              >
                {type.name}
              </option>
            ))}
          </SelectField>
        )}
      </div>

      <fieldset className="space-y-4 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">Referral</legend>

        <div>
          <SelectField
            id="referrer_id"
            label="Referrer"
            name="referrer_id"
            required={isMedicare}
            requiredMark={isMedicare}
            value={referrerId}
            onChange={(value) => {
              setReferrerId(value)
              if (value) {
                setReferralSource("")
                setReferrerRelationshipId("")
                setReferrerOther("")
              }
            }}
            emptyLabel="Select referrer"
            hint={
              isMedicare
                ? "Required for Medicare claims."
                : "Leave blank for self, family or friend referrals."
            }
            options={referrerOptions.map((referrer) => {
              const name = [
                referrer.title?.trim(),
                referrer.firstName.trim(),
                referrer.lastName.trim(),
              ]
                .filter(Boolean)
                .join(" ")
              const detail =
                referrer.professionName?.trim() ||
                referrer.organisationName?.trim() ||
                ""
              return {
                value: referrer.professionalId,
                label: `${name}${detail ? ` — ${detail}` : ""}`,
              }
            })}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAddingProfessional(true)}
              >
                + Add professional
              </Button>
            }
          />
        </div>

        {showReferralSource ? (
          <>
            <SingleChoiceField
              id="referral_source"
              label="Referral source"
              name="referral_source"
              value={referralSource}
              onChange={(value) => {
                const next = value as ReferralSource | ""
                setReferralSource(next)
                if (next === "self") {
                  setReferrerRelationshipId("")
                  setReferrerOther("")
                } else if (next !== "family_or_friend" && next !== "other") {
                  setReferrerRelationshipId("")
                  setReferrerOther("")
                }
              }}
              options={REFERRAL_SOURCES.map((source) => ({
                value: source,
                label: REFERRAL_SOURCE_LABELS[source],
              }))}
            />

            {referralSource === "family_or_friend" ? (
              <div className="space-y-2">
                <SelectField
                  id="referrer_relationship_id"
                  label="Who"
                  name="referrer_relationship_id"
                  value={whoValue}
                  onChange={(value) => {
                    if (value === "other") {
                      setReferrerRelationshipId("other")
                    } else {
                      setReferrerRelationshipId(value)
                      setReferrerOther("")
                    }
                  }}
                  action={
                    !addingPerson ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setAddingPerson(true)}
                      >
                        + Add person
                      </Button>
                    ) : undefined
                  }
                >
                  <option value="">Select…</option>
                  {relationshipOptions.map((person) => {
                    const name = person.givenName.trim() || "Unnamed"
                    const role = personRoleLabel({
                      relationshipToClient:
                        person.relationshipToClient as RelationshipToClient,
                    })
                    return (
                      <option
                        key={person.relationshipRecordId}
                        value={person.relationshipRecordId}
                      >
                        {name} ({role})
                      </option>
                    )
                  })}
                  <option value="other">Other: describe</option>
                </SelectField>
                {whoValue === "other" ? (
                  <TextField
                    id="referrer_other_inline"
                    label="Describe"
                    hideLabel
                    name="referrer_other"
                    value={referrerOther}
                    onChange={setReferrerOther}
                    placeholder="Describe who referred them"
                  />
                ) : (
                  <input type="hidden" name="referrer_other" value="" />
                )}
                {addingPerson ? (
                  <div className="space-y-2 rounded-md border p-3">
                    <TextField
                      id="new_person_given_name"
                      label="Given name"
                      value={newPersonName}
                      onChange={setNewPersonName}
                    />
                    <SelectField
                      id="new_person_role"
                      label="Relationship"
                      value={newPersonRole}
                      onChange={(value) =>
                        setNewPersonRole(value as RelationshipToClient | "")
                      }
                    >
                      <option value="">Select…</option>
                      {ADDABLE_RELATIONSHIP_GROUPS.map((group) => (
                        <optgroup key={group.label} label={group.label}>
                          {group.roles.map((role) => (
                            <option key={role} value={role}>
                              {RELATIONSHIP_TO_CLIENT_LABELS[role]}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </SelectField>
                    {personError ? (
                      <p className="text-sm text-destructive">{personError}</p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={personPending}
                        onClick={() => void handleAddPerson()}
                      >
                        {personPending ? "Saving…" : "Save person"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAddingPerson(false)
                          setPersonError(null)
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {referralSource === "other" ? (
              <div className="space-y-2">
                <TextField
                  id="referrer_other"
                  label="Describe"
                  name="referrer_other"
                  value={referrerOther}
                  onChange={setReferrerOther}
                  placeholder="Describe the referral source"
                />
                <input type="hidden" name="referrer_relationship_id" value="" />
              </div>
            ) : null}

            {referralSource !== "family_or_friend" &&
            referralSource !== "other" ? (
              <>
                <input type="hidden" name="referrer_relationship_id" value="" />
                <input type="hidden" name="referrer_other" value="" />
              </>
            ) : null}
          </>
        ) : (
          <>
            <input type="hidden" name="referral_source" value="" />
            <input type="hidden" name="referrer_relationship_id" value="" />
            <input type="hidden" name="referrer_other" value="" />
          </>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <DateField
            id="referral_date"
            name="referral_date"
            label="Referral date"
            value={referralDate}
            onChange={setReferralDate}
          />
          <div className="sm:col-span-2">
            <LongTextField
              id="referrer_comments"
              label="Referrer comments"
              name="referrer_comments"
              value={referrerComments}
              onChange={setReferrerComments}
              rows={3}
            />
          </div>
        </div>
      </fieldset>

      {isReferral ? (
        <>
          <input type="hidden" name="start_date" value="" />
          <input type="hidden" name="end_date" value="" />
          <input type="hidden" name="appointments_approved" value="" />
          <input type="hidden" name="approval_status" value="active" />
        </>
      ) : (
        <fieldset className="space-y-4 rounded-lg border p-4">
          <legend className="px-1 text-sm font-medium">Approval</legend>

          <DateRangeField
            id="approval"
            startName="start_date"
            endName="end_date"
            start={startDate}
            end={endDate}
            onStartChange={(value) => {
              setStartDate(value)
              if (selectedType?.durationMonths) {
                setEndDate(
                  addMonthsToDateString(value, selectedType.durationMonths) ?? ""
                )
              }
            }}
            onEndChange={setEndDate}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              id="appointments_approved"
              label="Appointments approved"
              name="appointments_approved"
              min={0}
              value={appointmentsApproved}
              onChange={setAppointmentsApproved}
            />
            <LockedField
              id="appointments_attended"
              label="Appointments attended"
              value={String(initialValues?.appointmentsAttended ?? 0)}
            />
          </div>

          <SingleChoiceField
            id="approval_status"
            label="Status"
            name="approval_status"
            value={approvalStatus}
            required
            clearable={false}
            onChange={setApprovalStatus}
            options={APPROVAL_STATUSES.map((status) => ({
              value: status,
              label: APPROVAL_STATUS_LABELS[status],
            }))}
          />
        </fieldset>
      )}

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      {hideActions ? null : (
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
          {embedded ? (
            <Button type="button" variant="outline" onClick={() => onCancel?.()}>
              Cancel
            </Button>
          ) : (
            <Button type="button" variant="outline" asChild>
              <Link href={cancelHref ?? "/funding/approvals"}>Cancel</Link>
            </Button>
          )}
        </div>
      )}

      <Sheet open={addingProfessional} onOpenChange={setAddingProfessional}>
        <SheetContent className="h-full w-full overflow-y-auto sm:max-w-3xl">
          <SheetHeader>
            <SheetTitle>Add professional</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            {addingProfessional ? (
              <ProfessionalForm
                action={saveProfessionalAction.bind(
                  null,
                  practiceId,
                  undefined,
                  null
                )}
                professions={professions}
                organisations={organisations}
                submitLabel="Save professional"
                onSaved={(professional) => {
                  setReferrerOptions((current) => {
                    if (
                      current.some(
                        (item) =>
                          item.professionalId === professional.professionalId
                      )
                    ) {
                      return current
                    }
                    return [
                      ...current,
                      {
                        professionalId: professional.professionalId,
                        title: professional.title,
                        firstName: professional.firstName,
                        lastName: professional.lastName,
                        professionName: professional.professionName,
                        organisationName: null,
                      },
                    ]
                  })
                  setReferrerId(professional.professionalId)
                  setReferralSource("")
                  setReferrerRelationshipId("")
                  setReferrerOther("")
                  setAddingProfessional(false)
                }}
                onCancel={() => setAddingProfessional(false)}
              />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </form>
    <ConfirmDialog
      open={clearFundingOpen}
      onOpenChange={setClearFundingOpen}
      title="Clear funding details?"
      description="This will clear the funding details you've entered."
      confirmLabel="Clear"
      onConfirm={confirmClearFunding}
      tone="destructive"
    />
    </>
  )

  if (embedded) {
    return formBody
  }

  const cardTitle = initialValues?.fundingApprovalId
    ? isReferral
      ? "Edit referral"
      : "Edit funding approval"
    : isReferral
      ? "Add referral"
      : "Add funding approval"

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>{cardTitle}</CardTitle>
      </CardHeader>
      <CardContent>{formBody}</CardContent>
    </Card>
  )
}
