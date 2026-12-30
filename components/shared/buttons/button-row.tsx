"use client"

import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useContext,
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
import {
  SidePanelFooterRowContext,
  useSidePanelFooterHost,
} from "@/components/shared/side-panel-footer-host"
import {
  buttonRowLook,
  buttonRowMainSlotLook,
  buttonRowPairLook,
  buttonRowRemoveSlotLook,
  buttonRowSecondarySlotLook,
} from "@/lib/ui/button-look"

function isErrorOnly(main: ReactNode, secondary: ReactNode | ReactNode[] | undefined, remove: ReactNode) {
  const extras = secondary == null ? [] : Children.toArray(secondary)
  return main == null && extras.length === 0 && remove == null
}

/** The row whose main button submits the form, at any depth (PN-2). */
function mainSubmits(main: ReactNode): boolean {
  if (!isValidElement(main)) return false
  return (main.props as { type?: string }).type === "submit"
}

/**
 * The only layout for buttons (BT-8).
 * Main is first in the document so Enter in a form presses it, and so a
 * screen reader meets Save before Cancel. On screen it is always on the right.
 * Inside a side panel the form's row is drawn in the panel footer (PN-2).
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
  const footerRow = useContext(SidePanelFooterRowContext)
  const dismiss = useSidePanelDismiss()
  const anchorRef = useRef<HTMLSpanElement | null>(null)
  const [formRow, setFormRow] = useState(false)
  const [formId, setFormId] = useState<string | null>(null)
  if (panel) panel.claim()
  const shownError = error ?? (panel && !panel.pending ? panel.error : null)
  const shownPending = pending || Boolean(panel?.pending)
  const extras = secondary == null ? [] : Children.toArray(secondary)
  const errorOnly = isErrorOnly(main, secondary, remove)
  const portal = Boolean(footer?.host) && !errorOnly && (footerRow || (formRow && Boolean(footer?.acceptFormRows)))

  const holdAnchor = useCallback(
    (node: HTMLSpanElement | null) => {
      if (!node) return
      anchorRef.current = node
      const form = node.closest("form")
      const nextFormRow = Boolean(form && mainSubmits(main))
      setFormRow((current) => (current === nextFormRow ? current : nextFormRow))
      if (form && footer) {
        if (!form.id) form.id = footer.formId
        const id = form.id
        setFormId((current) => (current === id ? current : id))
      }
    },
    [footer, main],
  )

  useLayoutEffect(() => {
    if (!footer?.host || !portal) return
    footer.claim()
    return () => footer.release()
  }, [footer, portal])

  const mainType = isValidElement(main) ? (main.props as { type?: string }).type : undefined
  const submitMain =
    portal && formRow && formId && isValidElement(main) && mainType !== "button"
      ? cloneElement(main as ReactElement<{ type?: string; form?: string }>, {
          type: "submit",
          form: formId,
        })
      : main

  const cancelSecondary =
    portal && dismiss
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
          {submitMain || cancelSecondary.length > 0 ? (
            <div className={buttonRowPairLook}>
              {submitMain ? (
                <div data-button-slot="main" className={buttonRowMainSlotLook}>
                  {submitMain}
                </div>
              ) : null}
              {cancelSecondary.map((item, index) => (
                <div key={index} data-button-slot="secondary" className={buttonRowSecondarySlotLook}>
                  {item}
                </div>
              ))}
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

  if (!footer || errorOnly) return row
  return (
    <>
      <span ref={holdAnchor} hidden />
      {portal && footer.host ? createPortal(row, footer.host) : portal ? null : row}
    </>
  )
}
