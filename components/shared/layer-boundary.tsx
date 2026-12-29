"use client"

import type { FormEvent, ReactNode } from "react"

import { ButtonRowContext } from "@/components/shared/buttons/button-row-context"
import { NoMessagePlace } from "@/components/shared/messages/message-place"
import { SidePanelDismissContext } from "@/components/shared/side-panel-dismiss"
import { SidePanelErrorContext } from "@/components/shared/side-panel-error"
import { SidePanelFooterHostContext } from "@/components/shared/side-panel-footer-host"

/** Stop a submit inside this layer from reaching the form it was drawn from. */
export function stopLayerSubmit(event: FormEvent) {
  event.stopPropagation()
}

/**
 * Every layer starts fresh (PN-2). A pop-up, a full-size view and a side panel
 * reset the panel contexts for what they contain, so a button row belongs to
 * the nearest layer, and a message shows inside it (MS-2). While closed, a layer adds nothing to the page.
 */
export function LayerBoundary({ children }: { children: ReactNode }) {
  return (
    <SidePanelDismissContext.Provider value={null}>
      <SidePanelErrorContext.Provider value={null}>
        <SidePanelFooterHostContext.Provider value={null}>
          <ButtonRowContext.Provider value={false}>
            <NoMessagePlace>{children}</NoMessagePlace>
          </ButtonRowContext.Provider>
        </SidePanelFooterHostContext.Provider>
      </SidePanelErrorContext.Provider>
    </SidePanelDismissContext.Provider>
  )
}
