"use client"

import Link from "next/link"
import { useActionState } from "react"

import {
  updatePractice,
  type PracticeFormState,
} from "@/app/practice/actions"
import { TextField } from "@/components/shared/fields"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Practice details</CardTitle>
      </CardHeader>
      <CardContent>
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
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          ) : null}
          {state.success ? (
            <p className={doneSuccessMessageClass}>Practice details saved.</p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href="/practice">Cancel</Link>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}