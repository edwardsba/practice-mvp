"use client"

import {
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useTransition,
  type FormEvent,
  type FormHTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react"

import { useUnsaved } from "@/components/shared/leaving"
import { RecordFormChangesContext } from "@/components/shared/record-panel/record-form-changes"
import { useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"

type FormAction = (formData: FormData) => void | Promise<unknown>

/** The button name that picks an action from `actions`. */
export const SAVE_FORM_INTENT = "intent"

function formDataFrom(form: HTMLFormElement, submitter: HTMLElement | null): FormData {
  const Ctor = form.ownerDocument.defaultView?.FormData ?? FormData
  if (submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement) {
    try {
      return new Ctor(form, submitter)
    } catch {
      const data = new Ctor(form)
      if (submitter.name) data.append(submitter.name, submitter.value)
      return data
    }
  }
  return new Ctor(form)
}

function intentOf(submitter: HTMLElement | null): string | null {
  if (!(submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement)) return null
  return submitter.name === SAVE_FORM_INTENT ? submitter.value : null
}

type FilledIn = [name: string, value: string | number][]

/** Everything filled in on a form. An empty box that is only now shown is no change. */
function filledIn(form: HTMLFormElement): FilledIn {
  return [...formDataFrom(form, null).entries()].flatMap(([name, value]): FilledIn =>
    typeof value !== "string" ? [[name, `${value.name} ${value.size}`]] : value === "" ? [] : [[name, value]]
  )
}

function same(one: FilledIn, other: FilledIn): boolean {
  const text = (list: FilledIn) => JSON.stringify([...list].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  return text(one) === text(other)
}

/** Boxes that can't be used yet, such as a list that is still loading. A form leaves them out. */
function waitingBoxes(form: HTMLFormElement): Set<string> {
  const boxes = [...form.elements] as (Element & { name?: string; disabled?: boolean })[]
  return new Set(boxes.flatMap((box) => (box.disabled && box.name ? [box.name] : [])))
}

/**
 * Whether leaving would lose something typed in this form (FM-17). What it held is
 * noted at the first tap or key, after the page has finished filling it in. A box whose
 * list was still loading then is noted at the first tap or key after it has loaded.
 */
function useFormUnsaved(formRef: RefObject<HTMLFormElement | null>, inPanel: boolean) {
  const tellPanel = useContext(RecordFormChangesContext)
  const before = useRef<{ held: FilledIn; waiting: Set<string> } | null>(null)
  const changed = useCallback(() => {
    const form = formRef.current
    const noted = before.current
    if (!form || !noted) return false
    return !same(filledIn(form).filter(([name]) => !noted.waiting.has(name)), noted.held)
  }, [formRef])
  const on = !inPanel || tellPanel !== null
  useEffect(() => tellPanel?.(changed), [tellPanel, changed])
  useEffect(() => {
    if (!on) return
    function note() {
      const form = formRef.current
      if (!form) return
      const noted = before.current
      if (!noted) {
        before.current = { held: filledIn(form), waiting: waitingBoxes(form) }
        return
      }
      if (noted.waiting.size === 0) return
      const still = waitingBoxes(form)
      const ready = [...noted.waiting].filter((name) => !still.has(name))
      if (ready.length === 0) return
      noted.held.push(...filledIn(form).filter(([name]) => ready.includes(name)))
      for (const name of ready) noted.waiting.delete(name)
    }
    const events = ["pointerdown", "keydown", "beforeinput", "focusin"] as const
    for (const event of events) document.addEventListener(event, note, true)
    return () => {
      for (const event of events) document.removeEventListener(event, note, true)
    }
  }, [formRef, on])
  useUnsaved(() => !inPanel && changed())
}

/**
 * The one form that saves (FM-8). It submits without React's automatic reset,
 * so a failed save keeps every answer. The pressed button's name and value
 * are still sent. A button with `name="intent"` runs the matching action in
 * `actions` instead of `action`. Whatever an action throws, including a
 * redirect, goes to React as it does for a normal form action.
 */
export const SaveForm = forwardRef<
  HTMLFormElement,
  {
    action?: FormAction
    actions?: Record<string, FormAction>
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void | boolean | Promise<void | boolean>
    children?: ReactNode
  } & Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit">
>(function SaveForm({ action, actions, onSubmit, children, ...rest }, ref) {
  const [, startTransition] = useTransition()
  const busy = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  useImperativeHandle(ref, () => formRef.current as HTMLFormElement)
  // In a side panel, the panel asks.
  const inPanel = useSidePanelDismiss() !== null
  useFormUnsaved(formRef, inPanel)

  async function run(
    event: FormEvent<HTMLFormElement>,
    form: HTMLFormElement,
    submitter: HTMLElement | null,
  ) {
    let started = false
    try {
      if (onSubmit) {
        const allowed = await onSubmit(event)
        if (allowed === false) return
      }
      const intent = intentOf(submitter)
      const chosen = (intent !== null ? actions?.[intent] : undefined) ?? action
      if (!chosen) return
      const data = formDataFrom(form, submitter)
      started = true
      startTransition(async () => {
        try {
          await chosen(data)
        } finally {
          busy.current = false
        }
      })
    } catch (error) {
      startTransition(() => {
        throw error
      })
    } finally {
      if (!started) busy.current = false
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    const form =
      event.currentTarget ??
      ((event.target as HTMLElement | null)?.closest?.("form") as HTMLFormElement | null)
    if (!form) return
    const submitter =
      "submitter" in event.nativeEvent
        ? ((event.nativeEvent as SubmitEvent).submitter as HTMLElement | null)
        : null
    busy.current = true
    // Run after the submit event, so React does not also treat this as a form action and reset the form.
    queueMicrotask(() => {
      void run(event, form, submitter)
    })
  }

  return (
    <form {...rest} ref={formRef} onSubmit={handleSubmit}>
      {children}
    </form>
  )
})
