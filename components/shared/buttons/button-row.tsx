"use client"

import {
  Children,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"

import { ActionError } from "@/components/shared/messages"
import { ButtonRowContext } from "@/components/shared/buttons/button-row-context"
import { useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"
import { useSidePanelError } from "@/components/shared/side-panel-error"
import { useSidePanelFooterHost } from "@/components/shared/side-panel-footer-host"
import {
  buttonRowLook,
  buttonRowMainSlotLook,
  buttonRowRemoveSlotLook,
  buttonRowSecondarySlotLook,
} from "@/lib/ui/button-look"

/**
 * The only layout for buttons (BT-8).
 * Main is first in the document so Enter in a form presses it, and so a
 * screen reader meets Save before Cancel. The phone stack matches that order.
 * Inside a side panel the row is drawn in the panel footer (PN-2).
 */
export function ButtonRow({
  main,
  secondary,
  remove,
  error,
  pending = false,
}: {
  main?: ReactNode
  secondary?: ReactNode | ReactNode[]
  remove?: ReactNode
  error?: string | null
  pending?: boolean
}) {
  const panel = useSidePanelError()
  const footer = useSidePanelFooterHost()
  const dismiss = useSidePanelDismiss()
  const anchorRef = useRef<HTMLSpanElement>(null)
  const [formId, setFormId] = useState<string | null>(null)
  if (panel) panel.claim()
  const shownError = error ?? (panel && !panel.pending ? panel.error : null)
  const shownPending = pending || Boolean(panel?.pending)
  const extras = secondary == null ? [] : Children.toArray(secondary)

  useLayoutEffect(() => {
    if (!footer?.host) return
    footer.claim()
    const form = anchorRef.current?.closest("form")
    if (form) {
      if (!form.id) form.id = footer.formId
      setFormId(form.id)
    } else {
      setFormId(null)
    }
    return () => footer.release()
  }, [footer])

  const submitMain =
    formId && isValidElement(main)
      ? cloneElement(main as ReactElement<{ type?: string; form?: string }>, {
          type: "submit",
          form: formId,
        })
      : main

  const cancelSecondary =
    footer && dismiss
      ? extras.map((item) => {
          if (!isValidElement(item)) return item
          const label = (item.props as { children?: ReactNode }).children
          if (label !== "Cancel") return item
          return cloneElement(item as ReactElement<{ onClick?: () => void }>, {
            onClick: () => dismiss(),
          })
        })
      : extras

  const row = (
    <ButtonRowContext.Provider value={shownPending}>
      <div className="min-w-0 space-y-3" data-button-row="">
        {shownPending ? null : <ActionError>{shownError}</ActionError>}
        <div className={buttonRowLook}>
          {submitMain ? (
            <div data-button-slot="main" className={buttonRowMainSlotLook}>
              {submitMain}
            </div>
          ) : null}
          {cancelSecondary.length > 0 ? (
            <div data-button-slot="secondary" className={buttonRowSecondarySlotLook}>
              {cancelSecondary}
            </div>
          ) : null}
          {remove ? (
            <div data-button-slot="remove" className={buttonRowRemoveSlotLook}>
              {remove}
            </div>
          ) : null}
        </div>
      </div>
    </ButtonRowContext.Provider>
  )

  if (!footer) return row
  return (
    <>
      <span ref={anchorRef} hidden />
      {footer.host ? createPortal(row, footer.host) : null}
    </>
  )
}
