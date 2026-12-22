"use client"

import { type ReactNode } from "react"

import { Field } from "@/components/shared/fields/field"
import { lockedControlClassName } from "@/components/shared/fields/select-class"
import { cn } from "@/lib/utils"

/**
 * Locked field (FD-9): the text box with a light grey fill and readable dark grey text.
 * Not faded. readOnly so a named value is still sent with the form.
 */
export function LockedField({
  id,
  label,
  value,
  defaultValue,
  hint,
  name,
  hideLabel,
  action,
}: {
  id: string
  label: string
  value?: string
  defaultValue?: string
  hint?: string
  name?: string
  hideLabel?: boolean
  action?: ReactNode
}) {
  const controlled = value !== undefined
  return (
    <Field id={id} label={label} hint={hint} hideLabel={hideLabel} action={action}>
      {(control) => (
        <input
          {...control}
          name={name}
          readOnly
          {...(controlled ? { value } : { defaultValue })}
          className={cn(lockedControlClassName)}
        />
      )}
    </Field>
  )
}
