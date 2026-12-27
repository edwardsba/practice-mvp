"use client"

import type { ReactNode } from "react"

import { ButtonRowContext } from "@/components/shared/buttons/button-row-context"
import { SidePanelDismissContext } from "@/components/shared/side-panel-dismiss"
import { SidePanelErrorContext } from "@/components/shared/side-panel-error"
import { SidePanelFooterHostContext } from "@/components/shared/side-panel-footer-host"

/**
 * Every layer starts fresh (PN-2). A pop-up, a full-size view and a side panel
 * reset the panel contexts for what they contain, so a button row belongs to
 * the nearest layer and a submit cannot reach the form it was drawn from.
 */
export function LayerBoundary({ children }: { children: ReactNode }) {
  return (
    <SidePanelDismissContext.Provider value={null}>
      <SidePanelErrorContext.Provider value={null}>
        <SidePanelFooterHostContext.Provider value={null}>
          <ButtonRowContext.Provider value={false}>
            <div
              className="contents"
              onSubmit={(event) => {
                event.stopPropagation()
              }}
            >
              {children}
            </div>
          </ButtonRowContext.Provider>
        </SidePanelFooterHostContext.Provider>
      </SidePanelErrorContext.Provider>
    </SidePanelDismissContext.Provider>
  )
}
