"use client"

import Link from "next/link"
import { useActionState, useMemo, useState } from "react"
import { XIcon } from "lucide-react"

import {
  upsertAppointmentType,
  type AppointmentTypeFormState,
} from "@/lib/actions/appointment-types"
import { DateRangeField } from "@/components/shared/date-fields"
import {
  LockedField,
  NumberField,
  SelectField,
  SingleChoiceField,
  TextField,
  TickField,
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

type FeeRow = {
  fee: string
  tax: string
  startDate: string
  endDate: string
  status: "active" | "inactive"
}

type InitialValues = {
  appointmentTypeId?: string
  nickname?: string
  name?: string
  referenceNumber?: string | null
  claimTypeId?: string | null
  mode?: string | null
  durationMinutes?: number
  status?: string
  isNoShowType?: boolean
  fees?: FeeRow[]
}

function emptyFeeRow(): FeeRow {
  return {
    fee: "",
    tax: "0",
    startDate: "",
    endDate: "",
    status: "active",
  }
}

function calculateTotal(fee: string, tax: string) {
  const feeValue = Number(fee)
  const taxValue = Number(tax)
  if (Number.isNaN(feeValue) || Number.isNaN(taxValue)) return "0.00"
  return (feeValue + taxValue).toFixed(2)
}

export function AppointmentTypeForm({
  practiceId,
  claimTypes,
  initialValues,
  cancelHref,
}: {
  practiceId: string
  claimTypes: ClaimTypeOption[]
  initialValues?: InitialValues
  cancelHref: string
}) {
  const [state, formAction, pending] = useActionState(
    upsertAppointmentType.bind(
      null,
      practiceId,
      initialValues?.appointmentTypeId
    ) as (
      prevState: AppointmentTypeFormState,
      formData: FormData
    ) => Promise<AppointmentTypeFormState>,
    {} as AppointmentTypeFormState
  )
  const [feeRows, setFeeRows] = useState<FeeRow[]>(
    initialValues?.fees?.length ? initialValues.fees : [emptyFeeRow()]
  )

  const feeRowsJson = useMemo(
    () =>
      JSON.stringify(
        feeRows.map((row) => ({
          fee: row.fee,
          tax: row.tax,
          startDate: row.startDate,
          endDate: row.endDate.trim() || null,
          status: row.status,
        }))
      ),
    [feeRows]
  )

  function updateFeeRow(index: number, patch: Partial<FeeRow>) {
    setFeeRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row
      )
    )
  }

  function addFeeRow() {
    setFeeRows((current) => [...current, emptyFeeRow()])
  }

  function removeFeeRow(index: number) {
    setFeeRows((current) =>
      current.length <= 1 ? current : current.filter((_, i) => i !== index)
    )
  }

  return (
    <Card className="max-w-4xl">
      <CardHeader>
        <CardTitle>
          {initialValues?.appointmentTypeId
            ? "Edit appointment type"
            : "Add appointment type"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-6">
          <input type="hidden" name="fee_rows" value={feeRowsJson} />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="nickname"
              label="Nickname"
              name="nickname"
              required
              defaultValue={initialValues?.nickname ?? ""}
            />
            <TextField
              id="name"
              label="Name"
              name="name"
              required
              defaultValue={initialValues?.name ?? ""}
            />
          </div>

          <TextField
            id="reference_number"
            label="Reference number"
            name="reference_number"
            defaultValue={initialValues?.referenceNumber ?? ""}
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
              id="mode"
              label="Mode"
              name="mode"
              defaultValue={initialValues?.mode ?? ""}
              clearable={false}
              options={[
                { value: "", label: "No default" },
                { value: "face_to_face", label: "Face to face" },
                { value: "online", label: "Online" },
              ]}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              id="duration_minutes"
              label="Duration (minutes)"
              name="duration_minutes"
              min={1}
              defaultValue={String(initialValues?.durationMinutes ?? 50)}
            />
            <SingleChoiceField
              id="status"
              label="Status"
              name="status"
              defaultValue={initialValues?.status ?? "active"}
              required
              clearable={false}
              options={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
          </div>

          <TickField
            id="is_no_show_type"
            label="No-show fee type"
            rowLabel="Use as the default no-show fee type"
            name="is_no_show_type"
            defaultChecked={initialValues?.isNoShowType ?? false}
            hint="When an appointment is marked as no-show, the funding approval link is removed and the fee type switches to this appointment type automatically. Only one type can be designated at a time."
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <Label>Fee details</Label>
              <Button type="button" variant="outline" size="sm" onClick={addFeeRow}>
                Add fee row
              </Button>
            </div>

            <div className="space-y-4">
              {feeRows.map((row, index) => (
                <div
                  key={`fee-row-${index}`}
                  className="rounded-lg border p-4 space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <NumberField
                      id={`fee_${index}`}
                      label="Fee"
                      min={0}
                      step="0.01"
                      value={row.fee}
                      onChange={(fee) => updateFeeRow(index, { fee })}
                    />
                    <NumberField
                      id={`tax_${index}`}
                      label="Tax"
                      min={0}
                      step="0.01"
                      value={row.tax}
                      onChange={(tax) => updateFeeRow(index, { tax })}
                    />
                    <LockedField
                      id={`fee_total_${index}`}
                      label="Total"
                      value={calculateTotal(row.fee, row.tax)}
                    />
                    <div className="sm:col-span-2 lg:col-span-3">
                      <DateRangeField
                        id={`fee_${index}`}
                        start={row.startDate}
                        end={row.endDate}
                        startRequired
                        onStartChange={(startDate) =>
                          updateFeeRow(index, { startDate })
                        }
                        onEndChange={(endDate) =>
                          updateFeeRow(index, { endDate })
                        }
                      />
                    </div>
                    <SingleChoiceField
                      id={`fee_status_${index}`}
                      label="Status"
                      value={row.status}
                      required
                      clearable={false}
                      onChange={(status) =>
                        updateFeeRow(index, {
                          status: status as FeeRow["status"],
                        })
                      }
                      options={[
                        { value: "active", label: "Active" },
                        { value: "inactive", label: "Inactive" },
                      ]}
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFeeRow(index)}
                      disabled={feeRows.length <= 1}
                      aria-label="Remove fee row"
                    >
                      <XIcon className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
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