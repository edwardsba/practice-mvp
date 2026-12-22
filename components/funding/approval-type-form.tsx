"use client"

import Link from "next/link"
import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { XIcon } from "lucide-react"

import {
  upsertFundingApprovalType,
  type FundingFormState,
} from "@/lib/actions/funding"
import {
  NumberField,
  SelectField,
  SingleChoiceField,
  TextField,
} from "@/components/shared/fields"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"

type ClaimTypeOption = {
  claimTypeId: string
  claimTypeName: string
}

type ReportRequirement = {
  appointmentNumber: number
  reportType: string
  reportTypeId?: string | null
}

type ReportTypeOption = {
  reportTypeId: string
  name: string
}

type InitialValues = {
  fundingApprovalTypeId?: string
  name?: string
  claimTypeId?: string | null
  durationMonths?: number | null
  appointmentsApproved?: number | null
  reports?: ReportRequirement[]
}

export function ApprovalTypeForm({
  practiceId,
  claimTypes,
  reportTypes,
  initialValues,
  cancelHref,
}: {
  practiceId: string
  claimTypes: ClaimTypeOption[]
  reportTypes: ReportTypeOption[]
  initialValues?: InitialValues
  cancelHref: string
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(
    upsertFundingApprovalType.bind(
      null,
      practiceId,
      initialValues?.fundingApprovalTypeId
    ) as (
      prevState: FundingFormState,
      formData: FormData
    ) => Promise<FundingFormState>,
    {} as FundingFormState
  )
  const [reports, setReports] = useState<ReportRequirement[]>(
    initialValues?.reports ?? []
  )

  useEffect(() => {
    if (state.success && state.fundingApprovalTypeId) {
      router.push(`/funding/approval-types/${state.fundingApprovalTypeId}`)
      router.refresh()
    }
  }, [state.success, state.fundingApprovalTypeId, router])

  const durationValue =
    initialValues?.durationMonths == null
      ? "none"
      : String(initialValues.durationMonths)

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>
          {initialValues?.fundingApprovalTypeId
            ? "Edit funding approval type"
            : "Add funding approval type"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-6">
          <input
            type="hidden"
            name="reporting_requirements"
            value={JSON.stringify(reports)}
          />

          <TextField
            id="name"
            label="Name"
            name="name"
            required
            defaultValue={initialValues?.name ?? ""}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id="claim_type_id"
              label="Claim type"
              name="claim_type_id"
              defaultValue={initialValues?.claimTypeId ?? ""}
              emptyLabel="Select claim type"
              options={claimTypes.map((type) => ({
                value: type.claimTypeId,
                label: type.claimTypeName,
              }))}
            />
            <SingleChoiceField
              id="duration_months"
              label="Duration"
              name="duration_months"
              defaultValue={durationValue}
              required
              clearable={false}
              options={[
                { value: "none", label: "No limit" },
                { value: "12", label: "12 months" },
                { value: "24", label: "24 months" },
              ]}
            />
          </div>

          <NumberField
            id="appointments_approved"
            label="No. of appointments"
            name="appointments_approved"
            min={0}
            defaultValue={
              initialValues?.appointmentsApproved != null
                ? String(initialValues.appointmentsApproved)
                : ""
            }
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Reporting requirements</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setReports((current) => [
                    ...current,
                    { appointmentNumber: 1, reportType: "", reportTypeId: null },
                  ])
                }
              >
                Add reporting requirement
              </Button>
            </div>
            {reports.map((report, index) => (
              <div
                key={index}
                className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_2fr_auto]"
              >
                <NumberField
                  id={`report_appointment_${index}`}
                  label="Appointment no."
                  min={1}
                  value={String(report.appointmentNumber)}
                  onChange={(value) =>
                    setReports((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index
                          ? {
                              ...row,
                              appointmentNumber: Number(value),
                            }
                          : row
                      )
                    )
                  }
                />
                <SelectField
                  id={`report_type_${index}`}
                  label="Report type"
                  value={report.reportTypeId ?? ""}
                  emptyLabel="Select report type"
                  onChange={(value) => {
                    const selected = reportTypes.find(
                      (rt) => rt.reportTypeId === value
                    )
                    setReports((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index
                          ? {
                              ...row,
                              reportTypeId: selected?.reportTypeId ?? null,
                              reportType: selected?.name ?? "",
                            }
                          : row
                      )
                    )
                  }}
                  options={reportTypes.map((rt) => ({
                    value: rt.reportTypeId,
                    label: rt.name,
                  }))}
                />
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove reporting requirement"
                    onClick={() =>
                      setReports((current) =>
                        current.filter((_, rowIndex) => rowIndex !== index)
                      )
                    }
                  >
                    <XIcon />
                  </Button>
                </div>
              </div>
            ))}
          </div>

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