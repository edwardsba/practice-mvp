"use client"

import { useActionState } from "react"

import { SingleChoiceField, TextField } from "@/components/shared/fields"
import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"
import { useSavedRecord } from "@/components/shared/record-panel/use-saved-record"
import { upsertReportType } from "@/lib/actions/report-types"
import {
  DEFAULT_TEMPLATE_KEY,
  REPORT_TEMPLATE_LABELS,
  REPORT_TEMPLATE_KEYS,
} from "@/lib/reports/templates"
import { SaveForm } from "@/components/shared/save-form"

export function ReportTypeForm({
  practiceId,
  initialValues,
  onSaved,
}: {
  practiceId: string
  initialValues?: { reportTypeId?: string; name?: string; templateKey?: string }
  onSaved: (id: string) => void
}) {
  const [state, formAction, pending] = useActionState(
    upsertReportType.bind(null, practiceId, initialValues?.reportTypeId),
    {}
  )

  useSavedRecord(state.success ? state.reportTypeId : undefined, onSaved)

  return (
    <SaveForm action={formAction} className="space-y-6">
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

          <RecordFormButtons pending={pending} error={state.error} />
        </SaveForm>
  )
}