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
import { MoreActions, type MoreAction } from "@/components/shared/buttons/more-actions"
import { useOneLineRow } from "@/components/shared/buttons/one-line-row-context"
import { useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"
import { useSidePanelError } from "@/components/shared/side-panel-error"
import {
  SidePanelFooterRowContext,
  useSidePanelFooterHost,
} from "@/components/shared/side-panel-footer-host"
import {
  buttonRowLook,
  buttonRowMainSlotLook,
  buttonRowRemoveSlotLook,
  buttonRowSecondarySlotLook,
  oneLineMainSlotLook,
  oneLineRowLook,
  oneLineSecondarySlotLook,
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
 * screen reader meets Save before Cancel. The phone stack matches that order.
 * Inside a side panel the form's row is drawn in the panel footer (PN-2).
 */
export function ButtonRow({
  main,
  secondary,
  more = [],
  remove,
  error,
  pending = false,
}: {
  main?: ReactNode
  secondary?: ReactNode | ReactNode[]
  /** Other ways to do what the main button does (BT-12). */
  more?: MoreAction[]
  remove?: ReactNode
  error?: string | null
  pending?: boolean
}) {
  const panel = useSidePanelError()
  const footer = useSidePanelFooterHost()
  const footerRow = useContext(SidePanelFooterRowContext)
  const dismiss = useSidePanelDismiss()
  const oneLine = useOneLineRow()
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
        <div className={oneLine ? oneLineRowLook : buttonRowLook}>
          {submitMain ? (
            <div data-button-slot="main" className={oneLine ? oneLineMainSlotLook : buttonRowMainSlotLook}>
              {submitMain}
            </div>
          ) : null}
          {more.length > 0 ? <MoreActions actions={more} busy={shownPending} /> : null}
          {cancelSecondary.length > 0 ? (
            <div data-button-slot="secondary" className={oneLine ? oneLineSecondarySlotLook : buttonRowSecondarySlotLook}>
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

  if (!footer || errorOnly) return row
  return (
    <>
      <span ref={holdAnchor} hidden />
      {portal && footer.host ? createPortal(row, footer.host) : portal ? null : row}
    </>
  )
}
