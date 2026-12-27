"use client"

import { Children, type ReactNode } from "react"

import { ActionError } from "@/components/shared/messages"
import { ButtonRowContext } from "@/components/shared/buttons/button-row-context"
import { useSidePanelError } from "@/components/shared/side-panel-error"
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
  if (panel) panel.claim()
  const shownError = error ?? (panel && !panel.pending ? panel.error : null)
  const shownPending = pending || Boolean(panel?.pending)
  const extras = secondary == null ? [] : Children.toArray(secondary)
  return (
    <ButtonRowContext.Provider value={shownPending}>
      <div className="min-w-0 space-y-3" data-button-row="">
        {shownPending ? null : <ActionError>{shownError}</ActionError>}
        <div className={buttonRowLook}>
          {main ? (
            <div data-button-slot="main" className={buttonRowMainSlotLook}>
              {main}
            </div>
          ) : null}
          {extras.length > 0 ? (
            <div data-button-slot="secondary" className={buttonRowSecondarySlotLook}>
              {extras}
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
}
