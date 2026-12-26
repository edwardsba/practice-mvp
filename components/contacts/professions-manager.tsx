"use client"

import { useActionState } from "react"

import {
  saveProfessionAction,
  type ContactsFormState,
} from "@/lib/actions/contacts"
import { TextField } from "@/components/shared/fields"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"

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

  return (
    <div className="space-y-6">
      <form action={formAction}>
        <TextField
          id="profession_name"
          name="profession_name"
          label="Profession name"
          required
          placeholder="e.g. GP, Caseworker"
          action={
            <ButtonRow
              main={
                <Button kind="main" type="submit" disabled={pending}>
                  {pending ? "Adding…" : "+ Add profession"}
                </Button>
              }
            />
          }
        />
      </form>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <RecordList
        page="/settings/professions"
        empty="No professions yet."
        columns={[{ id: "name", label: "Profession", part: "name" }]}
        items={professions.map((profession) => ({
          key: profession.professionId,
          cells: { name: profession.professionName },
        }))}
      />
    </div>
  )
}