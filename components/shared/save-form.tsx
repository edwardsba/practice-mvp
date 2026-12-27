"use client"

import {
  forwardRef,
  useRef,
  useTransition,
  type FormEvent,
  type FormHTMLAttributes,
  type ReactNode,
} from "react"

type FormAction = (formData: FormData) => void | Promise<unknown>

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

/** React stores a button's function `formAction` on the element. Read it without using the form `action` prop, which resets the form. */
function submitterAction(submitter: HTMLElement | null): FormAction | null {
  if (!submitter) return null
  const key = Object.keys(submitter).find((name) => name.startsWith("__reactProps$"))
  if (!key) return null
  const props = (submitter as unknown as Record<string, { formAction?: unknown }>)[key]
  return typeof props?.formAction === "function" ? (props.formAction as FormAction) : null
}

/**
 * The one form that saves (FM-8). It submits without React's automatic reset,
 * so a failed save keeps every answer. The pressed button's name and value
 * are still sent. A button `formAction` still runs instead of the form action.
 */
export const SaveForm = forwardRef<
  HTMLFormElement,
  {
    action?: FormAction
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void | boolean | Promise<void | boolean>
    children?: ReactNode
  } & Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit">
>(function SaveForm({ action, onSubmit, children, ...rest }, ref) {
  const [, startTransition] = useTransition()
  const busy = useRef(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
      void (async () => {
        try {
          if (onSubmit) {
            const allowed = await onSubmit(event)
            if (allowed === false) return
          }
          const chosen = submitterAction(submitter) ?? action
          if (!chosen) return
          const data = formDataFrom(form, submitter)
          await new Promise<void>((resolve, reject) => {
            startTransition(() => {
              Promise.resolve(chosen(data)).then(() => resolve(), reject)
            })
          })
        } finally {
          busy.current = false
        }
      })()
    })
  }

  return (
    <form {...rest} ref={ref} onSubmit={(event) => void handleSubmit(event)}>
      {children}
    </form>
  )
})
