"use client"

import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { useOverlayLayer } from "@/components/shared/overlay-stack"
import { PanelPlaceProvider } from "@/components/shared/panel-place"
import { OverlayHeader } from "@/components/shared/overlay-header"
import { SidePanelDismissContext, useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"
import { SidePanelErrorContext } from "@/components/shared/side-panel-error"
import { LayerBoundary, stopLayerSubmit } from "@/components/shared/layer-boundary"
import {
  SidePanelFooterHostContext,
  SidePanelFooterRowContext,
} from "@/components/shared/side-panel-footer-host"
import { useUnsaved } from "@/components/shared/leaving"
import { ConfirmDialog, discardChangesCopy } from "@/components/ui/confirm-dialog"
import { resolveReturnFocusTarget } from "@/lib/ui/section-form-panel"
import { InternalError } from "@/lib/ui/user-message"
import { SAVING } from "@/lib/ui/message-words"
import { sidePanelScrimClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import { titleWords, type Title } from "@/lib/ui/title-words"

/**
 * Shared right-hand side panel (PN-2, FM-13).
 * Full screen on a phone; 560 px from 640 px up. First panel has ×; a second
 * panel has Back. SidePanel owns leaving and "Discard changes?".
 */
export function SidePanel({
  title,
  summary,
  leading,
  onDismiss,
  goesBack = false,
  context,
  children,
  footer,
  error,
  returnFocusRef,
  dirty = false,
  saving = false,
  bodyRef,
}: {
  title: Title
  /** One summary line under the title (info page). */
  summary?: string
  /** Avatar (people), tag (events), or nothing (relationships, issues). */
  leading?: ReactNode
  onDismiss: () => void
  /** Leaving goes back a step inside this panel, so its button is Back, not ×. */
  goesBack?: boolean
  /** Optional grey context strip (e.g. “Adding to: …”). */
  context?: ReactNode
  children: ReactNode
  footer?: ReactNode
  /** Save or load error. Drawn by the footer ButtonRow, above the buttons. */
  error?: string | null
  /** Element that opened the panel — focus returns here on close. */
  returnFocusRef?: React.RefObject<HTMLElement | null>
  /** True, or a way to tell, when something typed isn't saved. */
  dirty?: boolean | (() => boolean)
  /** Disables leaving while a save is in progress. */
  saving?: boolean
  /** Optional ref attached to the scrollable body container (e.g. scroll to a group on open). */
  bodyRef?: React.RefObject<HTMLDivElement | null>
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const titleId = useId()
  const formId = useId()
  const previousFocus = useRef<HTMLElement | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [footerHost, setFooterHost] = useState<HTMLDivElement | null>(null)
  const [claimed, setClaimed] = useState(0)

  // Closing asks here. Leaving the page with the panel open asks like any page (FM-17).
  useUnsaved(dirty)

  const stateRef = useRef({ onDismiss, dirty, saving, discardOpen })
  useLayoutEffect(() => {
    stateRef.current = { onDismiss, dirty, saving, discardOpen }
  })

  function requestDismiss() {
    const current = stateRef.current
    if (current.saving) return
    if (typeof current.dirty === "function" ? current.dirty() : current.dirty) {
      setDiscardOpen(true)
      return
    }
    current.onDismiss()
  }

  const { id: overlayId, panelsBefore } = useOverlayLayer({
    kind: "panel",
    root: () => rootRef.current,
    trapTab: true,
    onEscape: () => {
      if (stateRef.current.discardOpen) return
      requestDismiss()
    },
  })
  const isSecond = panelsBefore > 0
  // Never a third on screen: a further step covers the second exactly, with nothing darker behind it.
  const inPlace = panelsBefore > 1

  useLayoutEffect(() => {
    previousFocus.current = document.activeElement as HTMLElement | null
    const savedScrollX = window.scrollX
    const savedScrollY = window.scrollY
    const panel = panelRef.current
    const explicitReturnTo = returnFocusRef?.current ?? null
    if (!panel) return

    const focusables = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1)

    const first = focusables()[0]
    ;(first ?? panel).focus()

    return () => {
      const restore = resolveReturnFocusTarget({
        explicitTarget: explicitReturnTo,
        activeAtOpen: previousFocus.current,
      })
      restore?.focus?.({ preventScroll: true })
      const raf =
        typeof requestAnimationFrame === "function"
          ? requestAnimationFrame
          : (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0)
      raf(() => {
        window.scrollTo(savedScrollX, savedScrollY)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount only; callbacks via ref
  }, [])

  // Back a step, what had focus is gone. The panel keeps it, so Escape and Tab still work.
  const wentBack = useRef(goesBack)
  useLayoutEffect(() => {
    if (wentBack.current && !goesBack) panelRef.current?.focus()
    wentBack.current = goesBack
  }, [goesBack])

  const claimedRef = useRef(0)
  const claim = useCallback(() => {
    claimedRef.current += 1
    if (claimedRef.current > 1 && process.env.NODE_ENV !== "production") {
      throw new InternalError(`Two button rows claimed the footer of ${titleWords(title)}`)
    }
    setClaimed(claimedRef.current)
  }, [title])
  const release = useCallback(() => {
    claimedRef.current = Math.max(0, claimedRef.current - 1)
    setClaimed(claimedRef.current)
  }, [])
  const hostValue = useMemo(
    () => ({ host: footerHost, formId, title: titleWords(title), claim, release, acceptFormRows: footer == null }),
    [footerHost, formId, title, claim, release, footer],
  )

  const discardCopy = discardChangesCopy()
  const footerRef = useRef<HTMLDivElement>(null)
  const [fallbackError, setFallbackError] = useState(false)
  const panelError = saving ? null : (error ?? null)
  const bodyNodeRef = useRef<HTMLDivElement | null>(null)
  const setBodyNode = useCallback(
    (node: HTMLDivElement | null) => {
      bodyNodeRef.current = node
      if (bodyRef) bodyRef.current = node
    },
    [bodyRef],
  )
  useLayoutEffect(() => {
    const hasRow = Boolean(
      footerRef.current?.querySelector("[data-button-row]") ||
        footerHost?.querySelector("[data-button-row]"),
    )
    setFallbackError(Boolean(panelError) && !hasRow)
    if (process.env.NODE_ENV === "production") return
    if (footer != null) return
    const timer = window.setTimeout(() => {
      const body = bodyNodeRef.current
      if (!body) return
      for (const form of body.querySelectorAll("form")) {
        const submitRows = [...form.querySelectorAll("[data-button-row]")].filter((row) =>
          row.querySelector('button[type="submit"]'),
        )
        const footerSubmit = Boolean(
          footerHost?.querySelector('[data-button-row] button[type="submit"]'),
        )
        if (submitRows.length > 0 && !footerSubmit) {
          throw new InternalError(`The submit row of ${titleWords(title)} is not in the footer`)
        }
        const formHasSubmit = Boolean(form.querySelector('button[type="submit"]'))
        if (formHasSubmit && !footerSubmit && submitRows.length === 0) {
          throw new InternalError(`The submit row of ${titleWords(title)} is not in the footer`)
        }
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [panelError, footer, footerHost, claimed, title])
  const errorContext = {
    error: panelError,
    pending: saving,
    claim: () => {},
  }
  const showFooter = footer != null || claimed > 0 || Boolean(panelError)

  return (
    <LayerBoundary>
    <SidePanelDismissContext.Provider value={requestDismiss}>
      <SidePanelErrorContext.Provider value={errorContext}>
        <div
          ref={rootRef}
          data-overlay-id={overlayId}
          className="fixed inset-0 z-50 mt-0! h-dvh"
          onSubmit={stopLayerSubmit}
        >
          <button
            type="button"
            className={cn("absolute inset-0", !inPlace && sidePanelScrimClass)}
            aria-label="Dismiss"
            onClick={() => requestDismiss()}
          />
          <aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-label={titleWords(title)}
            tabIndex={-1}
            className={cn(
              "absolute inset-y-0 right-0 flex h-dvh w-full flex-col bg-background shadow-xl outline-none sm:w-[560px]",
              !inPlace && "animate-[side-panel-in_200ms_ease-out]",
            )}
          >
            <style>{`@keyframes side-panel-in { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>
            <OverlayHeader
              title={title}
              titleId={titleId}
              summary={summary}
              leading={leading}
              isSecond={isSecond || goesBack}
              closeDisabled={saving}
              onClose={() => requestDismiss()}
            />
            {context ? (
              <div className="shrink-0 border-b bg-muted/60 px-4 py-3 text-sm text-muted-foreground">{context}</div>
            ) : null}
            <div
              ref={setBodyNode}
              data-panel-body=""
              className="min-h-0 flex-1 overflow-y-auto p-4"
            >
              <SidePanelFooterHostContext.Provider value={hostValue}>
                <PanelPlaceProvider>{children}</PanelPlaceProvider>
              </SidePanelFooterHostContext.Provider>
            </div>
            <div
              className={showFooter ? "flex shrink-0 flex-col gap-3 border-t p-4" : "hidden"}
              data-panel-footer=""
            >
              {fallbackError ? <ButtonRow error={panelError} /> : null}
              {footer != null ? (
                <SidePanelFooterRowContext.Provider value={true}>
                  <div ref={footerRef}>{footer}</div>
                </SidePanelFooterRowContext.Provider>
              ) : (
                <div ref={setFooterHost} />
              )}
            </div>
          </aside>
        </div>
        <LayerBoundary>
          <ConfirmDialog
            open={discardOpen}
            onOpenChange={setDiscardOpen}
            title={discardCopy.title}
            description={discardCopy.description}
            cancelLabel="Keep editing"
            confirmLabel="Discard"
            tone="destructive"
            onConfirm={() => {
              setDiscardOpen(false)
              stateRef.current.onDismiss()
            }}
          />
        </LayerBoundary>
      </SidePanelErrorContext.Provider>
    </SidePanelDismissContext.Provider>
    </LayerBoundary>
  )
}

/**
 * The one panel footer: Save and Cancel, Remove where there is one, Edit on
 * details, or Done for a list that saves as it goes.
 */
export function SidePanelFooter({
  saving = false,
  saveDisabled = false,
  saveLabel = "Save",
  pendingWords,
  onRemove,
  onCancel,
  onSave,
  onEdit,
  extra,
  error,
}: {
  saving?: boolean
  saveDisabled?: boolean
  saveLabel?: string
  pendingWords?: string
  onRemove?: () => void
  onCancel?: () => void
  onSave?: () => void
  onEdit?: () => void
  extra?: ReactNode
  error?: string | null
}) {
  const dismiss = useSidePanelDismiss()
  const cancel = onCancel ?? dismiss ?? undefined
  if (onEdit) {
    return (
      <SidePanelFooterRowContext.Provider value={true}>
      <ButtonRow
        error={error}
        main={
          <Button kind="main" type="button" onClick={onEdit}>
            Edit
          </Button>
        }
        secondary={extra}
      />
      </SidePanelFooterRowContext.Provider>
    )
  }
  const doneOnly = saveLabel === "Done" && !onCancel
  return (
    <SidePanelFooterRowContext.Provider value={true}>
    <ButtonRow
      pending={saving}
      error={saving ? null : error}
      main={
        onSave ? (
          <Button
            kind="main"
            type="button"
            disabled={saveDisabled}
            pending={saving}
            pendingWords={pendingWords ?? SAVING}
            onClick={onSave}
          >
            {saveLabel === SAVING ? "Save" : saveLabel}
          </Button>
        ) : undefined
      }
      secondary={
        doneOnly
          ? extra
          : cancel
            ? [
                <Button key="cancel" kind="secondary" type="button" onClick={cancel}>
                  Cancel
                </Button>,
                extra,
              ]
            : extra
      }
      remove={
        onRemove ? (
          <Button kind="delete" type="button" onClick={onRemove}>
            Remove
          </Button>
        ) : undefined
      }
    />
    </SidePanelFooterRowContext.Provider>
  )
}
