"use client"

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react"

import { ButtonRow } from "@/components/shared/buttons"
import { OneLineRowContext } from "@/components/shared/buttons/one-line-row-context"
import { LayerBoundary, stopLayerSubmit } from "@/components/shared/layer-boundary"
import { OverlayHeader } from "@/components/shared/overlay-header"
import { useOverlayLayer } from "@/components/shared/overlay-stack"
import { resolveReturnFocusTarget } from "@/lib/ui/section-form-panel"

/**
 * One full-size view for something that needs the whole screen (PN-1).
 * Title, ×, the content, and a ButtonRow at the bottom. The content gets the
 * room: on a phone the row is one line and the margins are slim. Focus stays inside,
 * Escape closes it, and focus returns to what opened it.
 */
export function FullSizeView({
  title,
  children,
  footer,
  error,
  pending = false,
  onClose,
  returnFocusRef,
  closeDisabled = false,
}: {
  title: string
  children: ReactNode
  footer?: ReactNode
  error?: string | null
  pending?: boolean
  onClose: () => void
  returnFocusRef?: React.RefObject<HTMLElement | null>
  closeDisabled?: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const previousFocus = useRef<HTMLElement | null>(null)
  const stateRef = useRef({ onClose, closeDisabled, pending })
  useLayoutEffect(() => {
    stateRef.current = { onClose, closeDisabled, pending }
  })

  useOverlayLayer({
    kind: "fullsize",
    trapTab: true,
    root: () => rootRef.current,
    onEscape: () => {
      if (stateRef.current.closeDisabled || stateRef.current.pending) return
      stateRef.current.onClose()
    },
  })

  useEffect(() => {
    previousFocus.current = document.activeElement as HTMLElement | null
    const savedScrollX = window.scrollX
    const savedScrollY = window.scrollY
    const root = rootRef.current
    const explicitReturnTo = returnFocusRef?.current ?? null
    if (!root) return

    const focusables = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1)

    const first = focusables()[0]
    ;(first ?? root).focus()

    return () => {
      const restore = resolveReturnFocusTarget({
        explicitTarget: explicitReturnTo,
        activeAtOpen: previousFocus.current,
      })
      restore?.focus?.({ preventScroll: true })
      const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0)
      raf(() => {
        window.scrollTo(savedScrollX, savedScrollY)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount only
  }, [])

  return (
    <LayerBoundary>
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="no-print fixed inset-0 z-50 mt-0! flex h-dvh min-h-0 flex-col bg-background outline-none"
      onSubmit={stopLayerSubmit}
    >
      <OverlayHeader
        title={title}
        titleId={titleId}
        closeDisabled={closeDisabled || pending}
        onClose={() => {
          if (closeDisabled || pending) return
          onClose()
        }}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-1 sm:p-4">{children}</div>
      {footer || error ? (
        <div className="shrink-0 border-t px-4 py-2 sm:p-4">
          <OneLineRowContext.Provider value>
            {footer ?? <ButtonRow error={pending ? null : error} />}
          </OneLineRowContext.Provider>
        </div>
      ) : null}
    </div>
    </LayerBoundary>
  )
}
