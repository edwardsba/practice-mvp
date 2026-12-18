"use client"

import { useActionState, useEffect, useRef, useState } from "react"

import { createClient, type ClientFormState } from "@/app/clients/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { findClientsWithSameContact } from "@/lib/actions/appointments"
import { statusColours } from "@/lib/ui/status-colours"

const initialState: ClientFormState = {}

type DuplicateName = { firstName: string; lastName: string }

function duplicateLine(
  match: DuplicateName,
  kind: "email" | "phone"
): string {
  const name = `${match.firstName} ${match.lastName}`.trim()
  if (kind === "email") {
    return `${name} has this email. Check it's not the same person. You can still save.`
  }
  return `${name} has this phone number. Check it's not the same person. You can still save.`
}

export function ClientRecordForm({
  onSaved,
  onCancel,
  onDirtyChange,
}: {
  onSaved: (saved: { clientId: string; title: string }) => void
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
}) {
  const [state, formAction, pending] = useActionState(createClient, initialState)
  const handledSave = useRef<string | null>(null)
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [emailMatches, setEmailMatches] = useState<DuplicateName[]>([])
  const [phoneMatches, setPhoneMatches] = useState<DuplicateName[]>([])

  useEffect(() => {
    if (!state.success || !state.clientId) return
    if (handledSave.current === state.clientId) return
    handledSave.current = state.clientId
    onSaved({
      clientId: state.clientId,
      title: `${lastName}, ${firstName}`.trim(),
    })
  }, [firstName, lastName, onSaved, state.clientId, state.success])

  useEffect(() => {
    onDirtyChange(
      firstName !== "" || lastName !== "" || email !== "" || phone !== ""
    )
  }, [email, firstName, lastName, onDirtyChange, phone])

  async function checkEmail() {
    if (!email.trim()) {
      setEmailMatches([])
      return
    }
    const result = await findClientsWithSameContact({ email })
    setEmailMatches(result.emailMatches)
  }

  async function checkPhone() {
    if (!phone.trim()) {
      setPhoneMatches([])
      return
    }
    const result = await findClientsWithSameContact({ phone })
    setPhoneMatches(result.phoneMatches)
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="first_name">First name</Label>
        <Input
          id="first_name"
          name="first_name"
          required
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="last_name">Last name</Label>
        <Input
          id="last_name"
          name="last_name"
          required
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Phone</Label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          onBlur={() => {
            void checkPhone()
          }}
        />
        {phoneMatches.map((match, index) => (
          <p
            key={`phone-${index}`}
            className={`text-sm ${statusColours.attention.text}`}
          >
            {duplicateLine(match, "phone")}
          </p>
        ))}
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onBlur={() => {
            void checkEmail()
          }}
        />
        {emailMatches.map((match, index) => (
          <p
            key={`email-${index}`}
            className={`text-sm ${statusColours.attention.text}`}
          >
            {duplicateLine(match, "email")}
          </p>
        ))}
      </div>
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save client"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
