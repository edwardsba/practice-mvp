"use client"

import { type ReactNode } from "react"

import { LongTextField } from "@/components/shared/fields/long-text-field"
import { SingleChoiceField } from "@/components/shared/fields/single-choice-field"
import { Button, ButtonRow } from "@/components/shared/buttons"

export function YesNoDetail({
  id,
  label,
  value,
  detail,
  detailLabel = "Detail",
  onChange,
  onDetail,
  client,
}: {
  id: string
  label: string
  value: boolean | null
  detail: string
  detailLabel?: string
  onChange: (value: boolean | null) => void
  onDetail: (detail: string) => void
  client?: ReactNode
}) {
  const selected = value === true ? "yes" : value === false ? "no" : ""
  return (
    <div className="space-y-2">
      <SingleChoiceField
        id={id}
        label={label}
        value={selected}
        client={client}
        options={[
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ]}
        onChange={(next) => onChange(next === "yes" ? true : next === "no" ? false : null)}
      />
      {value === true ? (
        <LongTextField id={`${id}_detail`} label={detailLabel} value={detail} onChange={onDetail} />
      ) : null}
    </div>
  )
}

export function SaveRow({
  pending,
  error,
  onSave,
  extra,
}: {
  pending: boolean
  error: string | null
  onSave: () => void
  extra?: ReactNode
}) {
  return (
    <ButtonRow
      pending={pending}
      error={error ? <p className="text-sm text-destructive">{error}</p> : null}
      main={
        <Button kind="main" type="button" pending={pending} pendingWords="Saving…" onClick={onSave}>
          Save
        </Button>
      }
      secondary={extra}
    />
  )
}
