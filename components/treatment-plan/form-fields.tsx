"use client"

import { useState } from "react"

import { FlexibleDateField } from "@/components/shared/date-fields"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  partialDateFromYearMonthDay,
  yearMonthDayFromPartialDate,
} from "@/lib/dates/partial-date"
import { SUICIDE_ATTEMPT_YEAR_REQUIRED } from "@/lib/treatment-plans/parse-form"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type {
  CheckboxOption,
  SupportServiceOption,
} from "@/lib/treatment-plans/fields"
import type {
  MultiSelectSectionJson,
  OngoingAssessmentsJson,
  SingleSelectSectionJson,
  SuicideAttemptRecord,
} from "@/lib/treatment-plans/types"

export function FormCheckboxField({
  id,
  name,
  label,
  defaultChecked = false,
  onCheckedChangeExtra,
}: {
  id: string
  name: string
  label: string
  defaultChecked?: boolean
  onCheckedChangeExtra?: (checked: boolean) => void
}) {
  const [checked, setChecked] = useState(defaultChecked)

  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => {
          const next = value === true
          setChecked(next)
          onCheckedChangeExtra?.(next)
        }}
      />
      <input type="hidden" name={name} value={checked ? "on" : ""} />
      <Label htmlFor={id} className="cursor-pointer font-normal leading-snug">
        {label}
      </Label>
    </div>
  )
}

export function OngoingAssessmentsFields({
  value,
}: {
  value: OngoingAssessmentsJson
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormCheckboxField
        id="ongoing_phq9"
        name="ongoing_phq9"
        label="PHQ-9"
        defaultChecked={value.phq9}
      />
      <FormCheckboxField
        id="ongoing_gad7"
        name="ongoing_gad7"
        label="GAD-7"
        defaultChecked={value.gad7}
      />
      <FormCheckboxField
        id="ongoing_assist"
        name="ongoing_assist"
        label="ASSIST"
        defaultChecked={value.assist}
      />
    </div>
  )
}

export function MultiSelectSectionFields({
  prefix,
  options,
  value,
  allowOther = true,
}: {
  prefix: string
  options: CheckboxOption[]
  value: MultiSelectSectionJson
  /** Set false for lists that must stay exact/curated (e.g. cited published models),
   * where a free-text entry wouldn't make sense. */
  allowOther?: boolean
}) {
  const [otherItems, setOtherItems] = useState<string[]>(
    value.other.length > 0 ? value.other : []
  )

  function addOtherRow() {
    setOtherItems((items) => [...items, ""])
  }

  function updateOtherRow(index: number, text: string) {
    setOtherItems((items) => items.map((item, i) => (i === index ? text : item)))
  }

  function removeOtherRow(index: number) {
    setOtherItems((items) => items.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-4">
      <div
        className={`grid gap-3 ${allowOther ? "sm:grid-cols-2" : "grid-cols-1"}`}
      >
        {options.map((option) => (
          <FormCheckboxField
            key={option.key}
            id={`${prefix}_${option.key}`}
            name={`${prefix}_${option.key}`}
            label={option.label}
            defaultChecked={value.selected.includes(option.key)}
          />
        ))}
      </div>

      {allowOther ? (
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium">Other</p>
          {otherItems.map((item, index) => (
            <div key={index} className="flex gap-2">
              <Input
                name={`${prefix}_other`}
                value={item}
                onChange={(e) => updateOtherRow(index, e.target.value)}
                placeholder="Custom item"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => removeOtherRow(index)}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={addOtherRow}>
            Add other
          </Button>
        </div>
      ) : null}
    </div>
  )
}

/** Single-select (radio) equivalent of MultiSelectSectionFields, for Treatment
 * Model — exactly one (or no) option applies, and there's no "Other" free text
 * since entries need to be exact citations. */
export function SingleSelectSectionFields({
  name,
  options,
  value,
}: {
  name: string
  options: CheckboxOption[]
  value: SingleSelectSectionJson
}) {
  const [selected, setSelected] = useState<string>(value.selected ?? "")

  return (
    <RadioGroup
      name={name}
      value={selected}
      onValueChange={setSelected}
      className="space-y-3"
    >
      {options.map((option) => (
        <div key={option.key} className="flex items-start gap-3">
          <RadioGroupItem
            value={option.key}
            id={`${name}_${option.key}`}
            className="mt-0.5"
          />
          <Label
            htmlFor={`${name}_${option.key}`}
            className="cursor-pointer font-normal leading-snug"
          >
            {option.label}
          </Label>
        </div>
      ))}
    </RadioGroup>
  )
}

/** Support Services: six flat, independently-checkable items. 12-Step Program and
 * SMART Recovery each carry descriptive sublines, shown indented under the one
 * checkbox at all times — they're not separate tick boxes and have no stored
 * value of their own; checking the parent is understood to cover everything
 * listed under it. */
export function SupportServicesFields({
  prefix,
  options,
  value,
}: {
  prefix: string
  options: SupportServiceOption[]
  value: MultiSelectSectionJson
}) {
  return (
    <div className="space-y-4">
      {options.map((option) => (
        <div key={option.key} className="space-y-1.5">
          <FormCheckboxField
            id={`${prefix}_${option.key}`}
            name={`${prefix}_${option.key}`}
            label={option.label}
            defaultChecked={value.selected.includes(option.key)}
          />
          {option.sublines ? (
            <ul className="ml-7 list-inside list-disc space-y-0.5 text-xs text-muted-foreground">
              {option.sublines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export function SmartGoalsFields({
  initialItems,
}: {
  initialItems: string[]
}) {
  const [items, setItems] = useState<string[]>(
    initialItems.length > 0 ? initialItems : []
  )

  function addRow() {
    setItems((rows) => [...rows, ""])
  }

  function updateRow(index: number, text: string) {
    setItems((rows) => rows.map((row, i) => (i === index ? text : row)))
  }

  function removeRow(index: number) {
    setItems((rows) => rows.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="flex gap-2">
          <Input
            name="smart_goals"
            value={item}
            onChange={(e) => updateRow(index, e.target.value)}
            placeholder="SMART goal"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => removeRow(index)}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={addRow}>
        Add SMART goal
      </Button>
    </div>
  )
}

type SuicideAttemptDraft = Omit<SuicideAttemptRecord, "year"> & {
  year: number | null
}

export function SuicideAttemptsFields({
  initialItems,
  clientDateOfBirth = null,
}: {
  initialItems: SuicideAttemptRecord[]
  clientDateOfBirth?: string | null
}) {
  const [items, setItems] = useState<SuicideAttemptDraft[]>(initialItems)

  function addRow() {
    setItems((rows) => [
      ...rows,
      {
        id: crypto.randomUUID(),
        year: null,
        month: null,
        day: null,
        notes: null,
      },
    ])
  }

  function updateRow(index: number, patch: Partial<SuicideAttemptDraft>) {
    setItems((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  function removeRow(index: number) {
    setItems((rows) => rows.filter((_, i) => i !== index))
  }

  return (
    <div className="min-w-0 space-y-3">
      {items.map((item, index) => (
        <div key={item.id} className="min-w-0 space-y-3 rounded-md border p-3">
          <input type="hidden" name="suicide_attempt_id" value={item.id} />
          <input
            type="hidden"
            name="suicide_attempt_year"
            value={item.year ?? ""}
          />
          <input
            type="hidden"
            name="suicide_attempt_month"
            value={item.month ?? ""}
          />
          <input
            type="hidden"
            name="suicide_attempt_day"
            value={item.day ?? ""}
          />
          <div className="min-w-0">
            <FlexibleDateField
              id={`suicide-attempt-${item.id}`}
              dateLabel="Date"
              value={partialDateFromYearMonthDay(item)}
              mode="client-at-event"
              clientDateOfBirth={clientDateOfBirth}
              onChange={(next) => {
                const parts = yearMonthDayFromPartialDate(next)
                updateRow(index, {
                  year: parts.year,
                  month: parts.month,
                  day: parts.day,
                })
              }}
            />
            {item.year == null ? (
              <p className="mt-1 text-sm text-destructive" role="alert">
                {SUICIDE_ATTEMPT_YEAR_REQUIRED}
              </p>
            ) : null}
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label className="text-xs">Notes</Label>
            <Input
              name="suicide_attempt_notes"
              value={item.notes ?? ""}
              onChange={(e) => updateRow(index, { notes: e.target.value })}
              placeholder="Method, circumstances, etc. (clinician record only — not shown in reports)"
              className="min-w-0 w-full"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => removeRow(index)}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={addRow}>
        Add suicide attempt
      </Button>
    </div>
  )
}
