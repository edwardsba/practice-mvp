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

/** Everything filled in on a form, as one piece of text. An empty box that is only now shown is no change. */
function filledIn(form: HTMLFormElement): string {
  return JSON.stringify(
    [...formDataFrom(form, null).entries()].flatMap(([name, value]) =>
      typeof value !== "string" ? [[name, value.name, value.size]] : value === "" ? [] : [[name, value]]
    )
  )
}

/**
 * Whether leaving would lose something typed in this form (FM-17). What it held is
 * noted at the first tap or key, after the page has finished filling it in.
 */
function useFormUnsaved(formRef: RefObject<HTMLFormElement | null>, inPanel: boolean) {
  const tellPanel = useContext(RecordFormChangesContext)
  const before = useRef<string | null>(null)
  const changed = useCallback(
    () => formRef.current !== null && before.current !== null && filledIn(formRef.current) !== before.current,
    [formRef]
  )
  const on = !inPanel || tellPanel !== null
  useEffect(() => tellPanel?.(changed), [tellPanel, changed])
  useEffect(() => {
    if (!on) return
    function note() {
      if (formRef.current && before.current === null) before.current = filledIn(formRef.current)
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
