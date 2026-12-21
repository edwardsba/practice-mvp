"use client"

import { type MouseEvent, type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { LongTextField } from "@/components/shared/fields/long-text-field"
import { SelectField } from "@/components/shared/fields/select-field"
import { Button } from "@/components/ui/button"
import {
  clientSuggestionRowClass,
  clientUseButtonClass,
  statusColours,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/** @deprecated Prefer SingleChoiceField (FD-4 / FD-5). Kept for allowlisted callers until FD.2–FD.5. */
export function ChoiceButtons({
  id,
  label,
  value,
  onChange,
  options,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  hint?: string
}) {
  return (
    <Field id={id} label={label} hint={hint}>
      <div id={id} role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = value === option.value
          return (
            <button
              key={option.value || "__empty"}
              type="button"
              className={cn(
                "inline-flex min-h-10 items-center rounded-md border px-3 text-sm",
                selected
                  ? "border-primary bg-primary/10 font-medium text-foreground"
                  : "border-input bg-transparent text-foreground hover:bg-muted"
              )}
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </Field>
  )
}

/** Purple client line under a field label. Use writes through the field's onChange. */
export function ClientAnswer({
  label,
  matches,
  onUse,
}: {
  label: string
  matches: boolean
  onUse?: () => void
}) {
  if (matches || !onUse) {
    return <p className={cn("text-sm", statusColours.client.text)}>Client: {label}</p>
  }
  return (
    <div className={clientSuggestionRowClass}>
      <p className={cn("min-w-0 text-sm", statusColours.client.text)}>Client: {label}</p>
      <button type="button" className={clientUseButtonClass} onClick={onUse}>
        Use
      </button>
    </div>
  )
}

export function ReadOnlyField({ label, value }: { label: string; value: string }) {
  const text = value.trim()
  return (
    <div className="space-y-0.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("text-sm whitespace-pre-wrap", !text && "italic text-muted-foreground")}>
        {text || "Not recorded"}
      </p>
    </div>
  )
}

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
      <SelectField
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

export function AddButton({
  label,
  onClick,
  disabled,
  className,
}: {
  label: string
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      className={cn("min-h-11 self-start", className)}
      onClick={onClick}
    >
      {label}
    </Button>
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
    <div className="flex flex-wrap items-center gap-3 pt-2">
      <button
        type="button"
        className={cn(
          "inline-flex min-h-11 items-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/80 disabled:opacity-50"
        )}
        disabled={pending}
        onClick={onSave}
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {extra}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
