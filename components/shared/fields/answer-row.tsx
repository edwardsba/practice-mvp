"use client"

import { type MouseEvent, type ReactNode } from "react"

import { TickBox } from "@/components/shared/fields/tick-box"
import { RadioGroupItem } from "@/components/ui/radio-group"
import {
  fieldAnswerControlLook,
  fieldAnswerLook,
  fieldAnswerTextLook,
} from "@/lib/ui/field-look"

type RadioControl = {
  kind: "radio"
  id?: string
  value: string
  disabled?: boolean
}

type TickControl = {
  kind: "tick"
  id?: string
  name?: string
  value?: string
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  required?: boolean
  "aria-describedby"?: string
  "aria-invalid"?: boolean
}

/**
 * One answer row (FD-4, FD-6).
 * The circle or tick sits in a place one line high, level with the middle of the first line of the words.
 */
export function AnswerRow({
  htmlFor,
  selected,
  error,
  disabled,
  control,
  children,
  onClickCapture,
}: {
  htmlFor?: string
  selected?: boolean
  error?: boolean
  disabled?: boolean
  control: RadioControl | TickControl
  children: ReactNode
  onClickCapture?: (event: MouseEvent<HTMLLabelElement>) => void
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={fieldAnswerLook({ selected, error, disabled })}
      onClickCapture={onClickCapture}
    >
      <span className={fieldAnswerControlLook}>
        {control.kind === "radio" ? (
          <RadioGroupItem id={control.id} value={control.value} disabled={control.disabled} />
        ) : (
          <TickBox
            id={control.id}
            name={control.name}
            value={control.value}
            checked={control.checked}
            defaultChecked={control.defaultChecked}
            onChange={control.onChange}
            disabled={control.disabled}
            required={control.required}
            aria-describedby={control["aria-describedby"]}
            aria-invalid={control["aria-invalid"]}
          />
        )}
      </span>
      <span className={fieldAnswerTextLook}>{children}</span>
    </label>
  )
}

/** The words of one answer, with a grey line under them when there is more to say. */
export function AnswerWords({ label, hint }: { label: string; hint?: string }) {
  if (!hint) return label
  return (
    <>
      <span className="block">{label}</span>
      <span className="mt-0.5 block text-[13px] text-muted-foreground">{hint}</span>
    </>
  )
}
