"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import { SingleChoiceField, TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SectionCard } from "@/components/shared/section-card"
import { upsertReportType } from "@/lib/actions/report-types"
import { ActionError } from "@/components/shared/messages"
import {
  DEFAULT_TEMPLATE_KEY,
  REPORT_TEMPLATE_LABELS,
  REPORT_TEMPLATE_KEYS,
} from "@/lib/reports/templates"

export function ReportTypeForm({
  practiceId,
  initialValues,
  cancelHref,
}: {
  practiceId: string
  initialValues?: { reportTypeId?: string; name?: string; templateKey?: string }
  cancelHref: string
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(
    upsertReportType.bind(null, practiceId, initialValues?.reportTypeId),
    {}
  )

  useEffect(() => {
    if (state.success && state.reportTypeId) {
      router.push(`/settings/report-types/${state.reportTypeId}`)
      router.refresh()
    }
  }, [state.success, state.reportTypeId, router])

  return (
    <SectionCard title={<>{initialValues?.reportTypeId ? "Edit report type" : "Add report type"}</>}>
<form action={formAction} className="space-y-6">
          <TextField
            id="name"
            name="name"
            label="Name"
            required
            defaultValue={initialValues?.name ?? ""}
          />

          <SingleChoiceField
            id="template_key"
            name="template_key"
            label="Template"
            defaultValue={initialValues?.templateKey ?? DEFAULT_TEMPLATE_KEY}
            required
            clearable={false}
            options={REPORT_TEMPLATE_KEYS.map((key) => ({
              value: key,
              label: REPORT_TEMPLATE_LABELS[key],
            }))}
          />

          {state.error ? (
            <ActionError>{state.error}</ActionError>
          ) : null}

          <ButtonRow
        main={
          <Button kind="main" type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
        }
        secondary={
          <>
          <Button kind="secondary" href={cancelHref}>Cancel</Button>
          </>
        }
      />
        </form>
</SectionCard>
  )
}