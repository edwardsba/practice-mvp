"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronRight } from "lucide-react"

import { Button } from "@/components/shared/buttons"
import { LockedField } from "@/components/shared/fields"
import { Field } from "@/components/shared/fields/field"
import { RecordPanel, type PickerFirst } from "@/components/shared/record-panel/record-panel"
import { findPickerRow } from "@/lib/pickers/actions"
import type { PickerRow, PickerType } from "@/lib/pickers/search"
import { fieldAnswerTextLook, fieldPickerBoxLook, fieldPickerIconLook } from "@/lib/ui/field-look"
import { choose, couldNot, working } from "@/lib/ui/message-words"
import { focusFirstRefused, tellForm } from "@/lib/ui/tell-form"

const ONE: Record<PickerType, string> = {
  client: "a client",
  professional: "a professional",
  organisation: "an organisation",
}

/**
 * FD-16: the one way a client, a professional or an organisation is chosen. The box
 * says who is chosen. Tapping it opens the side panel's choosing step (PN-2.3), where
 * someone new can be added too. Nothing typed in the form is lost. The id goes with the
 * form under `name`. A required empty one refuses the save, with the message under the box.
 */
export function RecordPicker({
  id,
  type,
  label,
  value,
  defaultValue,
  chosen,
  onChange,
  beforeChoose,
  name,
  required,
  locked,
  hint,
  error,
  emptyWords,
  first,
  excludeIds,
  newName,
}: {
  id: string
  type: PickerType
  label: string
  value?: string
  defaultValue?: string
  /** Who `value` is, when the page already knows. Otherwise the box asks. */
  chosen?: PickerRow | null
  onChange?: (id: string) => void
  /** Runs before the choice counts. Throw a UserMessage to stay on the list. */
  beforeChoose?: (id: string) => Promise<void>
  name?: string
  required?: boolean
  /** Shown, sent with the form, and can't be changed (FD-9). */
  locked?: boolean
  hint?: string
  error?: string | null
  /** In place of "Choose a professional", for a name that was only ever typed. */
  emptyWords?: string
  /** Who comes first in the list, such as this client's own. */
  first?: PickerFirst
  excludeIds?: readonly string[]
  /** A new record starts with this name when nothing was searched for. */
  newName?: string
}) {
  const controlled = value !== undefined
  const [own, setOwn] = useState(defaultValue ?? "")
  const current = (controlled ? value : own) ?? ""
  const [known, setKnown] = useState<PickerRow | null>(chosen ?? null)
  const [unknown, setUnknown] = useState<{ id: string; words: string } | null>(null)
  const [open, setOpen] = useState(false)
  const [missing, setMissing] = useState(false)
  const boxRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const row = current && known?.id === current ? known : null

  const rulesRef = useRef({ required, locked, current })
  useLayoutEffect(() => {
    rulesRef.current = { required, locked, current }
  })

  useEffect(() => {
    if (!current || row) return
    let cancelled = false
    void findPickerRow(type, current)
      .then((found) => {
        if (cancelled) return
        if (found) setKnown(found)
        else setUnknown({ id: current, words: "No longer on the list" })
      })
      .catch(() => {
        if (!cancelled) setUnknown({ id: current, words: couldNot("load", "the name") })
      })
    return () => {
      cancelled = true
    }
  }, [type, current, row])

  useEffect(() => {
    const form = inputRef.current?.form
    if (!form) return
    function refuse(event: Event) {
      const rules = rulesRef.current
      if (!rules.required || rules.locked || rules.current) return
      event.preventDefault()
      event.stopPropagation()
      setMissing(true)
      focusFirstRefused(boxRef.current)
    }
    form.addEventListener("submit", refuse)
    return () => form.removeEventListener("submit", refuse)
  }, [locked])

  function set(next: string) {
    rulesRef.current.current = next
    if (!controlled) setOwn(next)
    if (next) setMissing(false)
    onChange?.(next)
    tellForm(inputRef.current)
  }

  const close = useCallback(() => setOpen(false), [])

  const words = row?.label ?? (current ? (unknown?.id === current ? unknown.words : working("Loading")) : "")

  if (locked) {
    return (
      <>
        <LockedField id={id} label={label} value={words} hint={hint} />
        <input ref={inputRef} type="hidden" name={name} value={current} />
      </>
    )
  }

  const shownError = error ?? (missing && !current ? choose(ONE[type]) : null)

  return (
    <>
      <Field
        id={id}
        label={label}
        requiredMark={required}
        hint={hint}
        error={shownError}
        action={
          current && !required ? (
            <Button kind="secondary" type="button" onClick={() => {
                set("")
                boxRef.current?.focus()
              }}>
              Clear
            </Button>
          ) : undefined
        }
      >
        {(control) => (
          <button
            {...control}
            ref={boxRef}
            type="button"
            data-record-picker={type}
            aria-haspopup="dialog"
            aria-labelledby={`${id}-label ${id}-value`}
            className={fieldPickerBoxLook({ error: Boolean(shownError) })}
            onClick={() => setOpen(true)}
          >
            <span id={`${id}-value`} className="min-w-0 flex-1">
              <span className={`block break-words ${fieldAnswerTextLook} ${words ? "text-foreground" : "text-muted-foreground"}`}>
                {words || emptyWords || choose(ONE[type]).replace(/\.$/, "")}
              </span>
              {row?.detail ? (
                <span className="block text-[13px] leading-snug break-words text-muted-foreground">
                  {row.detail}
                </span>
              ) : null}
            </span>
            <ChevronRight aria-hidden className={fieldPickerIconLook} />
          </button>
        )}
      </Field>
      <input ref={inputRef} type="hidden" name={name} value={current} />
      {open
        ? createPortal(
            // Searching and adding in the panel is not typing in this form.
            <div
              className="contents"
              onInput={(event) => event.stopPropagation()}
              onChange={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <RecordPanel
                mode="choose"
                recordType={type}
                title={choose(ONE[type]).replace(/\.$/, "")}
                chosenId={current}
                first={first}
                excludeIds={excludeIds}
                newName={newName}
                returnFocusRef={boxRef}
                onChosen={async (chosenId, listed) => {
                  await beforeChoose?.(chosenId)
                  setKnown(listed ?? (await findPickerRow(type, chosenId)))
                  set(chosenId)
                  return true
                }}
                onClose={close}
              />
            </div>,
            document.body
          )
        : null}
    </>
  )
}
