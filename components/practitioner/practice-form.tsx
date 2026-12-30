"use client"

import { useActionState } from "react"

import {
  updatePractice,
  type PracticeFormState,
} from "@/app/practice/actions"
import { TextField } from "@/components/shared/fields"
import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"
import { useSavedRecord } from "@/components/shared/record-panel/use-saved-record"
import { SaveForm } from "@/components/shared/save-form"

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

export function PracticeForm({ practice, onSaved }: { practice: Practice; onSaved: () => void }) {
  const [state, formAction, pending] = useActionState(
    updatePractice,
    initialState
  )
  useSavedRecord(state.success ? "practice" : undefined, onSaved)

  return (
    <SaveForm action={formAction} className="space-y-4">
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
          <RecordFormButtons pending={pending} error={state.error} />
        </SaveForm>
  )
}