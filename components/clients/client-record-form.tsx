"use client"

import { namesRequired, SAVING } from "@/lib/ui/message-words"

import { startTransition, useActionState, useEffect, useRef, useState } from "react"

import { createClient, type ClientFormState } from "@/app/clients/actions"
import {
  ControlledContactDetailsFields,
  type ContactDetailsClient,
} from "@/components/clients/contact-details-form"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { findClientsWithSameContact } from "@/lib/actions/appointments"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { SaveForm } from "@/components/shared/save-form"

const initialState: ClientFormState = {}

const emptyContact: ContactDetailsClient = {
  firstName: "",
  preferredName: null,
  lastName: "",
  dateOfBirth: null,
  email: null,
  phone: null,
  address: null,
  commsOptOut: false,
  reminderOptOut: false,
  preSessionOptOut: false,
  postSessionOptOut: false,
  adminCommsOptOut: false,
  onlineBookingPermitted: false,
}

type DuplicateName = { firstName: string; preferredName: string | null; lastName: string }

function duplicateLine(
  match: DuplicateName,
  kind: "email" | "phone"
): string {
  const name = `${clientNameOnScreen({ firstName: match.firstName, preferredName: match.preferredName, lastName: match.lastName })}`.trim()
  if (kind === "email") {
    return `${name} has this email. Check it's not the same person. You can still save.`
  }
  return `${name} has this phone number. Check it's not the same person. You can still save.`
}

function saveWithWarningsTitle(count: number): string {
  return count === 1 ? "Save with 1 warning?" : `Save with ${count} warnings?`
}

function contactFormData(contact: ContactDetailsClient, dateOfBirthPartial: boolean): FormData {
  const data = new FormData()
  data.set("first_name", contact.firstName)
  data.set("last_name", contact.lastName)
  data.set("preferred_name", contact.preferredName ?? "")
  data.set("date_of_birth", contact.dateOfBirth ?? "")
  if (dateOfBirthPartial) data.set("date_of_birth_partial", "1")
  data.set("phone", contact.phone ?? "")
  data.set("email", contact.email ?? "")
  data.set("address", contact.address ?? "")
  if (contact.commsOptOut) data.set("comms_opt_out", "on")
  if (contact.reminderOptOut) data.set("reminder_opt_out", "on")
  if (contact.preSessionOptOut) data.set("pre_session_opt_out", "on")
  if (contact.postSessionOptOut) data.set("post_session_opt_out", "on")
  if (contact.adminCommsOptOut) data.set("admin_comms_opt_out", "on")
  if (contact.onlineBookingPermitted) data.set("online_booking_permitted", "on")
  return data
}

function contactIsDirty(contact: ContactDetailsClient, start: ContactDetailsClient): boolean {
  return (
    contact.firstName !== start.firstName ||
    contact.lastName !== start.lastName ||
    (contact.preferredName ?? "") !== "" ||
    (contact.dateOfBirth ?? "") !== "" ||
    (contact.phone ?? "") !== "" ||
    (contact.email ?? "") !== "" ||
    (contact.address ?? "") !== "" ||
    contact.commsOptOut ||
    contact.reminderOptOut ||
    contact.preSessionOptOut ||
    contact.postSessionOptOut ||
    contact.adminCommsOptOut ||
    contact.onlineBookingPermitted
  )
}

export function ClientRecordForm({
  startName,
  onSaved,
  onCancel,
  onDirtyChange,
}: {
  /** The name that was searched for, when the client wasn't on the list. */
  startName?: { firstName: string; lastName: string } | null
  onSaved: (saved: {
    clientId: string
    title: string
    firstName: string
    preferredName: string | null
    lastName: string
  }) => void
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
}) {
  const [state, formAction, pending] = useActionState(createClient, initialState)
  const handledSave = useRef<string | null>(null)
  const [contact, setContact] = useState<ContactDetailsClient>(() => ({ ...emptyContact, ...startName }))
  const [start] = useState(contact)
  const [dateOfBirthPartial, setDateOfBirthPartial] = useState(false)
  const [dateOfBirthError, setDateOfBirthError] = useState<string | null>(null)
  const [refuseError, setRefuseError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [checking, setChecking] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const [warningOpen, setWarningOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const saveStarted = useRef(false)
  const sawPending = useRef(false)

  const busy = checking || pending || warningOpen || saving

  useEffect(() => {
    if (!state.success || !state.clientId) return
    if (handledSave.current === state.clientId) return
    handledSave.current = state.clientId
    onSaved({
      clientId: state.clientId,
      title: clientNameOnScreen({
        firstName: contact.firstName,
        preferredName: contact.preferredName,
        lastName: contact.lastName,
      }),
      firstName: contact.firstName,
      preferredName: contact.preferredName,
      lastName: contact.lastName,
    })
  }, [contact.firstName, contact.preferredName, contact.lastName, onSaved, state.clientId, state.success])

  useEffect(() => {
    onDirtyChange(contactIsDirty(contact, start))
  }, [contact, start, onDirtyChange])

  function submitContact() {
    if (saveStarted.current || pending || saving) return
    saveStarted.current = true
    setSaving(true)
    startTransition(() => {
      formAction(contactFormData(contact, dateOfBirthPartial))
    })
  }

  async function checkThenSave() {
    setChecking(true)
    try {
      const result = await findClientsWithSameContact({
        email: contact.email,
        phone: contact.phone,
      })
      const lines = [
        ...result.emailMatches.map((match) => duplicateLine(match, "email")),
        ...result.phoneMatches.map((match) => duplicateLine(match, "phone")),
      ]
      if (lines.length === 0) {
        submitContact()
        return
      }
      setWarnings(lines)
      setWarningOpen(true)
    } catch {
      submitContact()
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    if (pending) {
      sawPending.current = true
      return
    }
    if (sawPending.current) {
      sawPending.current = false
      saveStarted.current = false
      setSaving(false)
    }
  }, [pending])

  return (
    <>
      <SaveForm
        className="space-y-4"
        onSubmit={() => {
          if (busy) return false
          if (!contact.firstName.trim() || !contact.lastName.trim()) {
            setRefuseError(namesRequired())
            return false
          }
          if (dateOfBirthPartial) {
            setDateOfBirthError("Enter the year, month and day.")
            return false
          }
          setRefuseError(null)
          setDateOfBirthError(null)
          void checkThenSave()
        }}
      >
        <ControlledContactDetailsFields
          idPrefix="add-client"
          value={contact}
          onChange={setContact}
          show={showAll ? "all" : "essentials"}
          dateOfBirthError={dateOfBirthError}
          onDateOfBirthPartialChange={(partial) => {
            setDateOfBirthPartial(partial)
            if (!partial) setDateOfBirthError(null)
          }}
        />
        {showAll ? null : (
          <Button kind="secondary" type="button" onClick={() => setShowAll(true)}
          >
            Show all details
          </Button>
        )}
        
        <ButtonRow
          error={refuseError ?? state.error}
        main={
          <Button kind="main" type="submit" pending={busy} pendingWords={SAVING}>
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
      <ConfirmDialog
        open={warningOpen}
        onOpenChange={setWarningOpen}
        title={saveWithWarningsTitle(warnings.length)}
        items={warnings}
        confirmLabel="Save anyway"
        cancelLabel="Go back"
        tone="default"
        onConfirm={() => {
          submitContact()
        }}
      />
    </>
  )
}
