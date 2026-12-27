"use client"

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react"
import { X } from "lucide-react"

import { ButtonRow, IconButton } from "@/components/shared/buttons"
import { LayerBoundary } from "@/components/shared/layer-boundary"
import { useOverlayLayer } from "@/components/shared/overlay-stack"
import { resolveReturnFocusTarget } from "@/lib/ui/section-form-panel"

/**
 * One full-size view for something that needs the whole screen (PN-1).
 * Title, ×, the content, and a ButtonRow at the bottom. Focus stays inside,
 * Escape closes it, and focus returns to what opened it.
 */
export function FullSizeView({
  title,
  description,
  children,
  footer,
  error,
  pending = false,
  onClose,
  returnFocusRef,
  closeDisabled = false,
}: {
  title: string
  description?: string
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
    >
      <header className="flex shrink-0 items-start gap-3 border-b px-4 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-semibold leading-snug break-words">
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 text-sm text-muted-foreground break-words">{description}</p>
          ) : null}
        </div>
        <IconButton
          name="Close"
          disabled={closeDisabled || pending}
          onClick={() => {
            if (closeDisabled || pending) return
            onClose()
          }}
        >
          <X className="size-4" />
        </IconButton>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden p-4">{children}</div>
      {footer ? (
        <div className="shrink-0 border-t p-4">
          {footer}
        </div>
      ) : error ? (
        <div className="shrink-0 border-t p-4">
          <ButtonRow error={pending ? null : error} />
        </div>
      ) : null}
    </div>
    </LayerBoundary>
  )
}
