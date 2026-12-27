"use client"

import { useActionState, useEffect, useRef } from "react"

import { emptyList } from "@/lib/ui/message-words"
import {
  saveProfessionAction,
  type ContactsFormState,
} from "@/lib/actions/contacts"
import { TextField } from "@/components/shared/fields"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SaveForm } from "@/components/shared/save-form"

export function ProfessionsManager({
  practiceId,
  professions,
}: {
  practiceId: string
  professions: Array<{ professionId: string; professionName: string }>
}) {
  const [state, formAction, pending] = useActionState(
    saveProfessionAction.bind(null, practiceId, undefined),
    {} as ContactsFormState
  )
  const formRef = useRef<HTMLFormElement>(null)
  const sawPending = useRef(false)
  useEffect(() => {
    if (pending) {
      sawPending.current = true
      return
    }
    if (!sawPending.current) return
    sawPending.current = false
    if (!state.error) formRef.current?.reset()
  }, [pending, state.error])

  return (
    <div className="space-y-6">
      <SaveForm ref={formRef} action={formAction}>
        <TextField
          id="profession_name"
          name="profession_name"
          label="Profession name"
          required
          placeholder="e.g. GP, Caseworker"
          action={
            <ButtonRow
              pending={pending}
              error={state.error}
              main={
                <Button kind="main" type="submit" disabled={pending}>
                  + Add profession
                </Button>
              }
            />
          }
        />
      </SaveForm>

      <RecordList
        page="/settings/professions"
        empty={emptyList("professions")}
        columns={[{ id: "name", label: "Profession", part: "name" }]}
        items={professions.map((profession) => ({
          key: profession.professionId,
          cells: { name: profession.professionName },
        }))}
      />
    </div>
  )
}