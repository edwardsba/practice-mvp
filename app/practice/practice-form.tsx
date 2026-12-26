"use client"

import { useActionState } from "react"

import { ActionError } from "@/components/shared/messages"
import {
  updatePractice,
  type PracticeFormState,
} from "@/app/practice/actions"
import { TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SectionCard } from "@/components/shared/section-card"
import { doneSuccessMessageClass } from "@/lib/ui/status-colours"

type Practice = {
  practiceName: string
  locationNickname: string | null
  timezone: string
  address: string | null
  phone: string | null
  fax: string | null
  email: string | null
  website: string | null
  abn: string | null
}

const initialState: PracticeFormState = {}

export function PracticeForm({ practice }: { practice: Practice }) {
  const [state, formAction, pending] = useActionState(
    updatePractice,
    initialState
  )

  return (
    <SectionCard title="Practice details">
<form action={formAction} className="space-y-4">
          <TextField
            id="practice_name"
            name="practice_name"
            label="Practice name"
            defaultValue={practice.practiceName}
            required
          />
          <TextField
            id="location_nickname"
            name="location_nickname"
            label="Location nickname"
            defaultValue={practice.locationNickname ?? ""}
            placeholder="e.g. Woollahra, 12 Junction St"
            hint='A short label shown as the appointment location when no specific location is set. E.g. "Woollahra" or "12 Junction St".'
          />
          <TextField
            id="timezone"
            name="timezone"
            label="Timezone"
            defaultValue={practice.timezone || "Australia/Sydney"}
          />
          <TextField
            id="abn"
            name="abn"
            label="ABN"
            defaultValue={practice.abn ?? ""}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="phone"
              name="phone"
              label="Phone"
              type="tel"
              defaultValue={practice.phone ?? ""}
            />
            <TextField
              id="fax"
              name="fax"
              label="Fax"
              type="tel"
              defaultValue={practice.fax ?? ""}
            />
          </div>
          <TextField
            id="email"
            name="email"
            label="Email"
            type="email"
            defaultValue={practice.email ?? ""}
          />
          <TextField
            id="website"
            name="website"
            label="Website"
            type="url"
            defaultValue={practice.website ?? ""}
          />
          <TextField
            id="address"
            name="address"
            label="Address"
            defaultValue={practice.address ?? ""}
          />
          {state.error ? (
            <ActionError>{state.error}</ActionError>
          ) : null}
          {state.success ? (
            <p className={doneSuccessMessageClass}>Practice details saved.</p>
          ) : null}
          <ButtonRow
        main={
          <Button kind="main" type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
        }
        secondary={
          <>
          <Button kind="secondary" href="/practice">Cancel</Button>
          </>
        }
      />
        </form>
</SectionCard>
  )
}