"use client"

import { type MouseEvent, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  clientSuggestionRowClass,
  clientUseButtonClass,
  statusColours,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/** 16px below the lg breakpoint so mobile browsers do not zoom on focus. */
export const mobileControlClassName = "text-base lg:text-sm"

export const selectClassName =
  "flex h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:text-sm dark:bg-input/30"

export function Field({
  label,
  htmlFor,
  hint,
  error,
  client,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  error?: string | null
  client?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {client}
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}

/**
 * Tap buttons for short choice lists (≤4 options including Not recorded).
 * Longer lists stay as SelectField dropdowns.
 */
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
    <Field label={label} htmlFor={id} hint={hint}>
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

export function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
  client,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  client?: ReactNode
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint} client={client}>
      <Input
        id={id}
        className={mobileControlClassName}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

export function TextAreaField({
  id,
  label,
  value,
  onChange,
  placeholder,
  client,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  client?: ReactNode
}) {
  return (
    <Field label={label} htmlFor={id} client={client}>
      <Textarea
        id={id}
        className={mobileControlClassName}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  children,
  hint,
  error,
  disabled,
  client,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
  hint?: string
  error?: string | null
  disabled?: boolean
  client?: ReactNode
}) {
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} client={client}>
      <select
        id={id}
        className={cn(selectClassName, "disabled:cursor-not-allowed disabled:opacity-50")}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </Field>
  )
}

export function ReadOnlyField({ label, value }: { label: string; value: string }) {
  const text = value.trim()
  return (
    <div className="space-y-0.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm whitespace-pre-wrap">{text || "Not recorded"}</p>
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
        onChange={(next) => onChange(next === "yes" ? true : next === "no" ? false : null)}
      >
        <option value="">Not recorded</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </SelectField>
      {value === true ? (
        <TextAreaField id={`${id}_detail`} label={detailLabel} value={detail} onChange={onDetail} />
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
