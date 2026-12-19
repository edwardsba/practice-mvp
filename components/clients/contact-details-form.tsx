"use client"

import { useRouter } from "next/navigation"
import { useActionState, useEffect, useLayoutEffect, useRef } from "react"

import {
  updateClientContactDetails,
  type UpdateClientFormState,
} from "@/app/clients/[client_id]/edit/actions"
import { DateOfBirthField } from "@/components/shared/date-fields"
import { FormCheckboxField } from "@/components/treatment-plan/form-fields"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { EditDetailsPanelId } from "@/lib/clients/edit-details-panels"
import { formatDateForInput } from "@/lib/dates/practice-time"
import { cn } from "@/lib/utils"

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

const mobileInputClass = "min-h-11 text-base lg:text-sm"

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
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-first_name`}>First name</Label>
        <Input
          id={`${idPrefix}-first_name`}
          className={mobileInputClass}
          required
          value={value.firstName}
          onChange={(event) => onChange({ ...value, firstName: event.target.value })}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-last_name`}>Last name</Label>
        <Input
          id={`${idPrefix}-last_name`}
          className={mobileInputClass}
          required
          value={value.lastName}
          onChange={(event) => onChange({ ...value, lastName: event.target.value })}
        />
      </div>

      {essentialsOnly ? null : (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-preferred_name`}>Preferred name</Label>
          <Input
            id={`${idPrefix}-preferred_name`}
            className={mobileInputClass}
            value={value.preferredName ?? ""}
            placeholder="Optional — used in headers and interview"
            onChange={(event) =>
              onChange({ ...value, preferredName: event.target.value || null })
            }
          />
        </div>
      )}

      {essentialsOnly ? null : (
        <DateOfBirthField
          id={`${idPrefix}-date_of_birth`}
          label="Date of birth"
          optional
          value={formatDateForInput(value.dateOfBirth)}
          error={dateOfBirthError}
          onPartialChange={onDateOfBirthPartialChange}
          onChange={(next) => onChange({ ...value, dateOfBirth: next || null })}
        />
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-phone`}>Phone</Label>
        <Input
          id={`${idPrefix}-phone`}
          className={mobileInputClass}
          type="tel"
          value={value.phone ?? ""}
          onChange={(event) => onChange({ ...value, phone: event.target.value || null })}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-email`}>Email</Label>
        <Input
          id={`${idPrefix}-email`}
          className={mobileInputClass}
          type="email"
          value={value.email ?? ""}
          onChange={(event) => onChange({ ...value, email: event.target.value || null })}
        />
      </div>

      {essentialsOnly ? null : (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-address`}>Address</Label>
          <Input
            id={`${idPrefix}-address`}
            className={mobileInputClass}
            value={value.address ?? ""}
            placeholder="e.g. 123 Smith St, Sydney NSW 2000"
            onChange={(event) => onChange({ ...value, address: event.target.value || null })}
          />
        </div>
      )}

      {essentialsOnly ? null : (
        <fieldset className="space-y-3 border-t pt-4">
          <legend className="text-sm font-semibold">Communication preferences</legend>
          {COMMUNICATION_PREFERENCE_FIELDS.map((field) => {
            const id = `${idPrefix}-${field.name}`
            return (
              <label
                key={field.key}
                htmlFor={id}
                className={cn("flex min-h-11 cursor-pointer items-center gap-3 text-sm")}
              >
                <Checkbox
                  id={id}
                  checked={value[field.key]}
                  onCheckedChange={(checked) =>
                    onChange({ ...value, [field.key]: checked === true })
                  }
                />
                <span>{field.label}</span>
              </label>
            )
          })}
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
        <FormCheckboxField
          id={`${clientId}-comms_opt_out`}
          name="comms_opt_out"
          label="Global contact opt-out"
          defaultChecked={client.commsOptOut}
        />
        <FormCheckboxField
          id={`${clientId}-reminder_opt_out`}
          name="reminder_opt_out"
          label="Opt out of appointment reminder emails"
          defaultChecked={client.reminderOptOut}
        />
        <FormCheckboxField
          id={`${clientId}-pre_session_opt_out`}
          name="pre_session_opt_out"
          label="Opt out of pre-session questionnaire emails"
          defaultChecked={client.preSessionOptOut}
        />
        <FormCheckboxField
          id={`${clientId}-post_session_opt_out`}
          name="post_session_opt_out"
          label="Opt out of post-session questionnaire emails"
          defaultChecked={client.postSessionOptOut}
        />
        <FormCheckboxField
          id={`${clientId}-admin_comms_opt_out`}
          name="admin_comms_opt_out"
          label="Opt out of admin communication emails"
          defaultChecked={client.adminCommsOptOut}
        />
        <FormCheckboxField
          id={`${clientId}-online_booking_permitted`}
          name="online_booking_permitted"
          label="Online booking permitted"
          defaultChecked={client.onlineBookingPermitted}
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
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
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
        <div className="space-y-2">
          <Label htmlFor="first_name">First name</Label>
          <Input
            id="first_name"
            name="first_name"
            required
            defaultValue={client.firstName}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="last_name">Last name</Label>
          <Input
            id="last_name"
            name="last_name"
            required
            defaultValue={client.lastName}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="preferred_name">Preferred name</Label>
        <Input
          id="preferred_name"
          name="preferred_name"
          defaultValue={client.preferredName ?? ""}
          placeholder="Optional — used in headers and interview"
        />
      </div>

      <DateOfBirthField
        id="date_of_birth"
        name="date_of_birth"
        label="Date of birth"
        optional
        defaultValue={formatDateForInput(client.dateOfBirth)}
      />

      <div className="space-y-2">
        <Label htmlFor="phone">Phone</Label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          defaultValue={client.phone ?? ""}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          defaultValue={client.email ?? ""}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Address</Label>
        <Input
          id="address"
          name="address"
          defaultValue={client.address ?? ""}
          placeholder="e.g. 123 Smith St, Sydney NSW 2000"
        />
      </div>

      {showNotes ? (
        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            name="notes"
            rows={4}
            defaultValue={client.notes ?? ""}
            placeholder="General notes about this client..."
          />
        </div>
      ) : null}
    </div>
  )
}