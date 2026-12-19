"use client"

import { useActionState, useEffect, useRef, useState } from "react"

import { createClient, type ClientFormState } from "@/app/clients/actions"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { findClientsWithSameContact } from "@/lib/actions/appointments"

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

function saveWithWarningsTitle(count: number): string {
  return count === 1 ? "Save with 1 warning?" : `Save with ${count} warnings?`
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
  const formRef = useRef<HTMLFormElement>(null)
  const allowSubmit = useRef(false)
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [checking, setChecking] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const [warningOpen, setWarningOpen] = useState(false)

  const busy = checking || pending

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

  function submitForm() {
    allowSubmit.current = true
    formRef.current?.requestSubmit()
  }

  async function checkThenSave() {
    setChecking(true)
    try {
      const result = await findClientsWithSameContact({ email, phone })
      const lines = [
        ...result.emailMatches.map((match) => duplicateLine(match, "email")),
        ...result.phoneMatches.map((match) => duplicateLine(match, "phone")),
      ]
      if (lines.length === 0) {
        submitForm()
        return
      }
      setWarnings(lines)
      setWarningOpen(true)
    } catch {
      submitForm()
    } finally {
      setChecking(false)
    }
  }

  return (
    <>
      <form
        ref={formRef}
        action={formAction}
        className="space-y-4"
        onSubmit={(event) => {
          if (allowSubmit.current) {
            allowSubmit.current = false
            return
          }
          event.preventDefault()
          if (busy) return
          void checkThenSave()
        }}
      >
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
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        {state.error ? (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}
        <div className="flex gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save client"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={warningOpen}
        onOpenChange={setWarningOpen}
        title={saveWithWarningsTitle(warnings.length)}
        items={warnings}
        confirmLabel="Save anyway"
        cancelLabel="Go back"
        tone="default"
        onConfirm={() => {
          submitForm()
        }}
      />
    </>
  )
}
