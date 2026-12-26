"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect, useLayoutEffect, useRef } from "react"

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
import type { EditDetailsPanelId } from "@/lib/clients/edit-details-panels"
import { formatDateForInput } from "@/lib/dates/practice-time"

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
  dateOfBirthError,
  onDateOfBirthPartialChange,
}: {
  idPrefix: string
  value: ContactDetailsClient
  onChange: (next: ContactDetailsClient) => void
  /** `"essentials"` is first name, last name, phone and email. Default `"all"`. */
  show?: "essentials" | "all"
  dateOfBirthError?: string | null
  onDateOfBirthPartialChange?: (partial: boolean) => void
}) {
  const essentialsOnly = show === "essentials"

  return (
    <div className="space-y-4">
      <TextField
        id={`${idPrefix}-first_name`}
        label="First name"
        required
        value={value.firstName}
        onChange={(next) => onChange({ ...value, firstName: next })}
      />

      <TextField
        id={`${idPrefix}-last_name`}
        label="Last name"
        required
        value={value.lastName}
        onChange={(next) => onChange({ ...value, lastName: next })}
      />

      {essentialsOnly ? null : (
        <TextField
          id={`${idPrefix}-preferred_name`}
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
          label="Date of birth"
          value={formatDateForInput(value.dateOfBirth)}
          error={dateOfBirthError}
          onPartialChange={onDateOfBirthPartialChange}
          onChange={(next) => onChange({ ...value, dateOfBirth: next || null })}
        />
      )}

      <TextField
        id={`${idPrefix}-phone`}
        label="Phone"
        type="tel"
        value={value.phone ?? ""}
        onChange={(next) => onChange({ ...value, phone: next || null })}
      />

      <TextField
        id={`${idPrefix}-email`}
        label="Email"
        type="email"
        value={value.email ?? ""}
        onChange={(next) => onChange({ ...value, email: next || null })}
      />

      {essentialsOnly ? null : (
        <TextField
          id={`${idPrefix}-address`}
          label="Address"
          value={value.address ?? ""}
          placeholder="e.g. 123 Smith St, Sydney NSW 2000"
          onChange={(next) => onChange({ ...value, address: next || null })}
        />
      )}

      {essentialsOnly ? null : (
        <fieldset className="space-y-3 border-t pt-4">
          <legend className="text-sm font-semibold">Communication preferences</legend>
          {COMMUNICATION_PREFERENCE_FIELDS.map((field) => (
            <TickField
              key={field.key}
              id={`${idPrefix}-${field.name}`}
              label={field.label}
              checked={value[field.key]}
              onChange={(checked) =>
                onChange({ ...value, [field.key]: checked })
              }
            />
          ))}
        </fieldset>
      )}
    </div>
  )
}

export function ContactDetailsForm({
  clientId,
  client,
  mode,
  showNotes = false,
  showSaved = false,
  redirectPanel = "details",
  hideSubmit = false,
  onSaved,
  onPendingChange,
}: {
  clientId: string
  client: ContactDetailsClient
  mode: "page" | "embedded"
  showNotes?: boolean
  showSaved?: boolean
  /** Which Edit details panel to reopen after save (page mode only). */
  redirectPanel?: EditDetailsPanelId
  /** Embedded in a panel whose own footer submits the form. */
  hideSubmit?: boolean
  /** Embedded mode: after each successful save. */
  onSaved?: () => void
  onPendingChange?: (pending: boolean) => void
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(
    updateClientContactDetails.bind(
      null,
      clientId,
      mode,
      mode === "page" ? redirectPanel : null,
      showNotes
    ),
    initialState
  )
  const callbacks = useRef({ onSaved, onPendingChange })
  useLayoutEffect(() => {
    callbacks.current = { onSaved, onPendingChange }
  })

  useEffect(() => {
    if (mode === "embedded" && state.success) {
      router.refresh()
      callbacks.current.onSaved?.()
    }
  }, [mode, state, router])

  useEffect(() => {
    callbacks.current.onPendingChange?.(pending)
  }, [pending])

  const savedVisible =
    mode === "embedded"
      ? Boolean(state.success && !state.error)
      : showSaved && !state.error

  return (
    <form action={formAction} className="space-y-6">
      <ContactFields client={client} showNotes={showNotes} />

      <fieldset className="space-y-4 border-t pt-6">
        <legend className="text-sm font-semibold">Communication preferences</legend>
        <TickField
          id={`${clientId}-comms_opt_out`}
          name="comms_opt_out"
          label="Global contact opt-out"
          defaultChecked={client.commsOptOut}
          value="on"
        />
        <TickField
          id={`${clientId}-reminder_opt_out`}
          name="reminder_opt_out"
          label="Opt out of appointment reminder emails"
          defaultChecked={client.reminderOptOut}
          value="on"
        />
        <TickField
          id={`${clientId}-pre_session_opt_out`}
          name="pre_session_opt_out"
          label="Opt out of pre-session questionnaire emails"
          defaultChecked={client.preSessionOptOut}
          value="on"
        />
        <TickField
          id={`${clientId}-post_session_opt_out`}
          name="post_session_opt_out"
          label="Opt out of post-session questionnaire emails"
          defaultChecked={client.postSessionOptOut}
          value="on"
        />
        <TickField
          id={`${clientId}-admin_comms_opt_out`}
          name="admin_comms_opt_out"
          label="Opt out of admin communication emails"
          defaultChecked={client.adminCommsOptOut}
          value="on"
        />
        <TickField
          id={`${clientId}-online_booking_permitted`}
          name="online_booking_permitted"
          label="Online booking permitted"
          defaultChecked={client.onlineBookingPermitted}
          value="on"
        />
      </fieldset>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      {savedVisible && !hideSubmit ? (
        <p className="text-sm text-muted-foreground" role="status">
          Saved
        </p>
      ) : null}

      {hideSubmit ? null : (
        <ButtonRow
          main={
            <Button kind="main" type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          }
        />
      )}
    </form>
  )
}

function ContactFields({
  client,
  showNotes,
}: {
  client: ContactDetailsClient
  showNotes: boolean
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="first_name"
          name="first_name"
          label="First name"
          required
          defaultValue={client.firstName}
        />
        <TextField
          id="last_name"
          name="last_name"
          label="Last name"
          required
          defaultValue={client.lastName}
        />
      </div>

      <TextField
        id="preferred_name"
        name="preferred_name"
        label="Preferred name"
        defaultValue={client.preferredName ?? ""}
        placeholder="Optional — used in headers and interview"
      />

      <DateOfBirthField
        id="date_of_birth"
        name="date_of_birth"
        label="Date of birth"
        defaultValue={formatDateForInput(client.dateOfBirth)}
      />

      <TextField
        id="phone"
        name="phone"
        label="Phone"
        type="tel"
        defaultValue={client.phone ?? ""}
      />

      <TextField
        id="email"
        name="email"
        label="Email"
        type="email"
        defaultValue={client.email ?? ""}
      />

      <TextField
        id="address"
        name="address"
        label="Address"
        defaultValue={client.address ?? ""}
        placeholder="e.g. 123 Smith St, Sydney NSW 2000"
      />

      {showNotes ? (
        <LongTextField
          id="notes"
          name="notes"
          label="Notes"
          rows={4}
          defaultValue={client.notes ?? ""}
          placeholder="General notes about this client..."
        />
      ) : null}
    </div>
  )
}