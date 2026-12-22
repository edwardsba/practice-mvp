"use client"

import Link from "next/link"
import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import { SingleChoiceField, TextField } from "@/components/shared/fields"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { upsertReportType } from "@/lib/actions/report-types"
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
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>
          {initialValues?.reportTypeId ? "Edit report type" : "Add report type"}
        </CardTitle>
      </CardHeader>
      <CardContent>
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
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href={cancelHref}>Cancel</Link>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}