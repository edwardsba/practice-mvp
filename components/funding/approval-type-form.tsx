"use client"

import { useActionState, useState } from "react"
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
import { AddButton, RemoveEntry } from "@/components/shared/buttons"
import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"
import { useSavedRecord } from "@/components/shared/record-panel/use-saved-record"
import { CardGroup } from "@/components/shared/section-card"
import { Label } from "@/components/ui/label"
import { SaveForm } from "@/components/shared/save-form"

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
  onSaved,
}: {
  practiceId: string
  claimTypes: ClaimTypeOption[]
  reportTypes: ReportTypeOption[]
  initialValues?: InitialValues
  onSaved: (id: string) => void
}) {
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

  useSavedRecord(state.success ? state.fundingApprovalTypeId : undefined, onSaved)

  const durationValue =
    initialValues?.durationMonths == null
      ? "none"
      : String(initialValues.durationMonths)

  return (
    <SaveForm action={formAction} className="space-y-6">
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
            <Label>Reporting requirements</Label>
            {reports.map((report, index) => (
              <CardGroup key={index}>
              <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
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
              </div>
              <RemoveEntry
                entry="reporting requirement"
                onClick={() =>
                  setReports((current) => current.filter((_, rowIndex) => rowIndex !== index))
                }
              />
              </CardGroup>
            ))}
            <AddButton
              onClick={() =>
                setReports((current) => [
                  ...current,
                  { appointmentNumber: 1, reportType: "", reportTypeId: null },
                ])
              }
            >
              + Add reporting requirement
            </AddButton>
          </div>

          <RecordFormButtons pending={pending} error={state.error} />
        </SaveForm>
  )
}