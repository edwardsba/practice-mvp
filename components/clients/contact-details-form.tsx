"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

import {
  updateClientContactDetails,
  type UpdateClientFormState,
} from "@/app/clients/[client_id]/edit/actions"
import { DateOfBirthField } from "@/components/shared/date-fields"
import {
  LongTextField,
  TextField,
  TickField,
} from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { CardGroup } from "@/components/shared/section-card"
import { SidePanel } from "@/components/shared/side-panel"
import { formatDateForInput } from "@/lib/dates/practice-time"
import { isSectionFormDirty } from "@/lib/ui/section-form-panel"
import { namesRequired, SAVING } from "@/lib/ui/message-words"
import { SaveForm } from "@/components/shared/save-form"

const initialState: UpdateClientFormState = {}

export type ContactDetailsClient = {
  firstName: string
  preferredName: string | null
  lastName: string
  dateOfBirth: string | null
  email: string | null
  phone: string | null
  address: string | null
  notes?: string | null
  commsOptOut: boolean
  reminderOptOut: boolean
  preSessionOptOut: boolean
  postSessionOptOut: boolean
  adminCommsOptOut: boolean
  onlineBookingPermitted: boolean
}

export type ContactDetailsCommsKey =
  | "commsOptOut"
  | "reminderOptOut"
  | "preSessionOptOut"
  | "postSessionOptOut"
  | "adminCommsOptOut"
  | "onlineBookingPermitted"

export const COMMUNICATION_PREFERENCE_FIELDS: ReadonlyArray<{
  key: ContactDetailsCommsKey
  name: string
  label: string
}> = [
  { key: "commsOptOut", name: "comms_opt_out", label: "Global contact opt-out" },
  {
    key: "reminderOptOut",
    name: "reminder_opt_out",
    label: "Opt out of appointment reminder emails",
  },
  {
    key: "preSessionOptOut",
    name: "pre_session_opt_out",
    label: "Opt out of pre-session questionnaire emails",
  },
  {
    key: "postSessionOptOut",
    name: "post_session_opt_out",
    label: "Opt out of post-session questionnaire emails",
  },
  {
    key: "adminCommsOptOut",
    name: "admin_comms_opt_out",
    label: "Opt out of admin communication emails",
  },
  {
    key: "onlineBookingPermitted",
    name: "online_booking_permitted",
    label: "Online booking permitted",
  },
]

/**
 * Controlled contact details + communication preferences fields, one field per line (FM-5).
 * Reused by the shared Personal details section form (FM-12).
 */
export function ControlledContactDetailsFields({
  idPrefix,
  value,
  onChange,
  show = "all",
  showNotes = false,
  dateOfBirthError,
  onDateOfBirthPartialChange,
}: {
  idPrefix: string
  value: ContactDetailsClient
  onChange: (next: ContactDetailsClient) => void
  /** `"essentials"` is first name, last name, phone and email. Default `"all"`. */
  show?: "essentials" | "all"
  /** Notes sit with contact details on Edit client. Personal details never loads them. */
  showNotes?: boolean
  dateOfBirthError?: string | null
  onDateOfBirthPartialChange?: (partial: boolean) => void
}) {
  const essentialsOnly = show === "essentials"

  return (
    <div className="space-y-4">
      <TextField
        id={`${idPrefix}-first_name`}
        name="first_name"
        label="First name"
        required
        value={value.firstName}
        onChange={(next) => onChange({ ...value, firstName: next })}
      />

      <TextField
        id={`${idPrefix}-last_name`}
        name="last_name"
        label="Last name"
        required
        value={value.lastName}
        onChange={(next) => onChange({ ...value, lastName: next })}
      />

      {essentialsOnly ? null : (
        <TextField
          id={`${idPrefix}-preferred_name`}
          name="preferred_name"
          label="Preferred name"
          value={value.preferredName ?? ""}
          placeholder="Optional — used in headers and interview"
          onChange={(next) =>
            onChange({ ...value, preferredName: next || null })
          }
        />
      )}

      {essentialsOnly ? null : (
        <DateOfBirthField
          id={`${idPrefix}-date_of_birth`}
          name="date_of_birth"
          label="Date of birth"
          value={formatDateForInput(value.dateOfBirth)}
          error={dateOfBirthError}
          onPartialChange={onDateOfBirthPartialChange}
          onChange={(next) => onChange({ ...value, dateOfBirth: next || null })}
        />
      )}

      <TextField
        id={`${idPrefix}-phone`}
        name="phone"
        label="Phone"
        type="tel"
        value={value.phone ?? ""}
        onChange={(next) => onChange({ ...value, phone: next || null })}
      />

      <TextField
        id={`${idPrefix}-email`}
        name="email"
        label="Email"
        type="email"
        value={value.email ?? ""}
        onChange={(next) => onChange({ ...value, email: next || null })}
      />

      {essentialsOnly ? null : (
        <TextField
          id={`${idPrefix}-address`}
          name="address"
          label="Address"
          value={value.address ?? ""}
          placeholder="e.g. 123 Smith St, Sydney NSW 2000"
          onChange={(next) => onChange({ ...value, address: next || null })}
        />
      )}

      {showNotes && !essentialsOnly ? (
        <LongTextField
          id={`${idPrefix}-notes`}
          name="notes"
          label="Notes"
          rows={4}
          value={value.notes ?? ""}
          placeholder="General notes about this client..."
          onChange={(next) => onChange({ ...value, notes: next || null })}
        />
      ) : null}

      {essentialsOnly ? null : (
        <CardGroup title="Communication preferences">
          <div id={`${idPrefix}-communication`} className="scroll-mt-4 space-y-3">
          {COMMUNICATION_PREFERENCE_FIELDS.map((field) => (
            <TickField
              key={field.key}
              id={`${idPrefix}-${field.name}`}
              name={field.name}
              label={field.label}
              checked={value[field.key]}
              value="on"
              onChange={(checked) =>
                onChange({ ...value, [field.key]: checked })
              }
            />
          ))}
          </div>
        </CardGroup>
      )}
    </div>
  )
}

export function ContactDetailsForm({
  clientId,
  client,
  showNotes = false,
  initialSection = "contact",
  returnFocusRef,
  onSaved,
  onClose,
}: {
  clientId: string
  client: ContactDetailsClient
  showNotes?: boolean
  /** Open at Communication preferences. */
  initialSection?: "contact" | "communication"
  returnFocusRef?: React.RefObject<HTMLElement | null>
  onSaved?: (client: ContactDetailsClient) => void
  onClose: () => void
}) {
  const router = useRouter()
  const bodyRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<ContactDetailsClient>(client)
  const [dateOfBirthPartial, setDateOfBirthPartial] = useState(false)
  const [dateOfBirthError, setDateOfBirthError] = useState<string | null>(null)
  const [refuseError, setRefuseError] = useState<string | null>(null)
  const [state, formAction, pending] = useActionState(
    updateClientContactDetails.bind(null, clientId, showNotes),
    initialState,
  )
  const savedOnce = useRef(false)
  const dirty = isSectionFormDirty(
    {
      ...client,
      notes: showNotes ? (client.notes ?? null) : undefined,
    },
    {
      ...draft,
      notes: showNotes ? (draft.notes ?? null) : undefined,
    },
  )

  useEffect(() => {
    if (initialSection !== "communication") return
    const frame = requestAnimationFrame(() => {
      bodyRef.current
        ?.querySelector("#contact-details-communication")
        ?.scrollIntoView({ behavior: "instant", block: "start" })
    })
    return () => cancelAnimationFrame(frame)
  }, [initialSection])

  useEffect(() => {
    if (!state.success || savedOnce.current) return
    savedOnce.current = true
    onSaved?.(draft)
    onClose()
    router.refresh()
  }, [state.success, draft, onSaved, onClose, router])

  if (typeof document === "undefined") return null

  return createPortal(
    <SidePanel
      title="Contact details"
      dirty={dirty}
      saving={pending}
      error={refuseError ?? state.error}
      onDismiss={onClose}
      returnFocusRef={returnFocusRef}
      bodyRef={bodyRef}
    >
      <SaveForm
        action={formAction}
        className="space-y-4"
        onSubmit={() => {
          if (!draft.firstName.trim() || !draft.lastName.trim()) {
            setRefuseError(namesRequired())
            return false
          }
          if (dateOfBirthPartial) {
            setDateOfBirthError("Enter the year, month and day.")
            return false
          }
          setRefuseError(null)
        }}
      >
        <ControlledContactDetailsFields
          idPrefix="contact-details"
          value={draft}
          onChange={setDraft}
          showNotes={showNotes}
          dateOfBirthError={dateOfBirthError}
          onDateOfBirthPartialChange={(partial) => {
            setDateOfBirthPartial(partial)
            if (!partial) setDateOfBirthError(null)
          }}
        />
        <ButtonRow
          pending={pending}
          error={refuseError ?? state.error}
          main={
            <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
              Save
            </Button>
          }
          secondary={
            <Button kind="secondary" type="button">
              Cancel
            </Button>
          }
        />
      </SaveForm>
    </SidePanel>,
    document.body,
  )
}
