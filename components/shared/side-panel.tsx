"use client"

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { ArrowLeft, X } from "lucide-react"

import { Button, ButtonRow, IconButton } from "@/components/shared/buttons"
import { SidePanelDismissContext, useSidePanelDismiss } from "@/components/shared/side-panel-dismiss"
import { SidePanelErrorContext } from "@/components/shared/side-panel-error"
import { ConfirmDialog, discardChangesCopy } from "@/components/ui/confirm-dialog"
import { resolveReturnFocusTarget } from "@/lib/ui/section-form-panel"
import { SAVING } from "@/lib/ui/message-words"
import { sidePanelScrimClass } from "@/lib/ui/status-colours"

/** Open panels in mount order, so a panel can tell it is the second one (PN-2). */
const openSidePanels: string[] = []
const panelListeners = new Set<() => void>()
function emitPanelStack() {
  for (const listener of panelListeners) listener()
}
function subscribePanelStack(listener: () => void) {
  panelListeners.add(listener)
  return () => {
    panelListeners.delete(listener)
  }
}

/**
 * Shared right-hand side panel (PN-2, FM-13).
 * Full screen on a phone; 560 px from 640 px up. First panel has ×; a second
 * panel has Back. SidePanel owns leaving and "Discard changes?".
 */
export function SidePanel({
  title,
  summary,
  leading,
  ariaLabel,
  onDismiss,
  context,
  children,
  footer,
  error,
  returnFocusRef,
  dirty = false,
  saving = false,
  bodyRef,
}: {
  title: string
  /** One summary line under the title (info page). */
  summary?: string
  /** Avatar (people), tag (events), or nothing (relationships, issues). */
  leading?: ReactNode
  ariaLabel?: string
  onDismiss: () => void
  /** Optional grey context strip (e.g. “Adding to: …”). */
  context?: ReactNode
  children: ReactNode
  footer?: ReactNode
  /** Save or load error. Drawn by the footer ButtonRow, above the buttons. */
  error?: string | null
  /** Element that opened the panel — focus returns here on close. */
  returnFocusRef?: React.RefObject<HTMLElement | null>
  /** True when any field has unsaved edits. */
  dirty?: boolean
  /** Disables leaving while a save is in progress. */
  saving?: boolean
  /** Optional ref attached to the scrollable body container (e.g. scroll to a group on open). */
  bodyRef?: React.RefObject<HTMLDivElement | null>
}) {
  const panelId = useId()
  const stackIndex = useSyncExternalStore(
    subscribePanelStack,
    () => openSidePanels.indexOf(panelId),
    () => -1
  )
  const isSecond = stackIndex > 0
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const titleId = useId()
  const previousFocus = useRef<HTMLElement | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)

  const stateRef = useRef({ onDismiss, dirty, saving, discardOpen })
  useLayoutEffect(() => {
    stateRef.current = { onDismiss, dirty, saving, discardOpen }
  })

  function requestDismiss() {
    const current = stateRef.current
    if (current.saving) return
    if (current.dirty) {
      setDiscardOpen(true)
      return
    }
    current.onDismiss()
  }

  useLayoutEffect(() => {
    openSidePanels.push(panelId)
    emitPanelStack()
    return () => {
      const index = openSidePanels.lastIndexOf(panelId)
      if (index >= 0) openSidePanels.splice(index, 1)
      emitPanelStack()
    }
  }, [panelId])

  // Focus trap + Escape + scroll preservation: run once on mount/unmount only.
  // Re-running when onDismiss identity changes (every parent keystroke) stole
  // focus from the active input and closed the iOS keyboard (Round AP.2).
  useEffect(() => {
    previousFocus.current = document.activeElement as HTMLElement | null
    const savedScrollX = window.scrollX
    const savedScrollY = window.scrollY
    const panel = panelRef.current
    const explicitReturnTo = returnFocusRef?.current ?? null
    if (!panel) return

    const focusables = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1)

    const first = focusables()[0]
    ;(first ?? panel).focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (stateRef.current.discardOpen) return
        const target = event.target
        if (target instanceof Node && target !== document.body && !rootRef.current?.contains(target)) {
          return
        }
        event.stopPropagation()
        requestDismiss()
        return
      }
      if (event.key !== "Tab" || !panelRef.current) return
      const items = focusables()
      if (items.length === 0) {
        event.preventDefault()
        panelRef.current.focus()
        return
      }
      const firstItem = items[0]!
      const lastItem = items[items.length - 1]!
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    window.addEventListener("keydown", onKeyDown, true)
    return () => {
      window.removeEventListener("keydown", onKeyDown, true)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount only; callbacks via ref
  }, [])

  const discardCopy = discardChangesCopy()
  const footerRef = useRef<HTMLDivElement>(null)
  const [fallbackError, setFallbackError] = useState(false)
  const panelError = saving ? null : (error ?? null)
  useLayoutEffect(() => {
    const hasRow = Boolean(footerRef.current?.querySelector("[data-button-row]"))
    setFallbackError(Boolean(panelError) && Boolean(footer) && !hasRow)
  }, [panelError, footer])
  const errorContext = {
    error: panelError,
    pending: saving,
    claim: () => {},
  }
  return (
      <SidePanelDismissContext.Provider value={requestDismiss}>
        <div ref={rootRef} className="fixed inset-0 z-50 mt-0! h-dvh">
          <button
            type="button"
            className={`absolute inset-0 ${sidePanelScrimClass}`}
            aria-label="Dismiss"
            onClick={() => requestDismiss()}
          />
          <aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-label={ariaLabel ?? title}
            tabIndex={-1}
            className="absolute inset-y-0 right-0 flex h-dvh w-full animate-[side-panel-in_200ms_ease-out] flex-col bg-background shadow-xl outline-none sm:w-[560px]"
          >
            <style>{`@keyframes side-panel-in { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>
            <header className="flex shrink-0 items-start gap-3 border-b px-4 py-4">
              {isSecond ? (
                <>
                  <IconButton name="Back" disabled={saving} onClick={() => requestDismiss()}>
                    <ArrowLeft className="size-4" />
                  </IconButton>
                  {leading ? <div className="mt-0.5 shrink-0">{leading}</div> : null}
                  <div className="min-w-0 flex-1">
                    <h2 id={titleId} className="text-lg font-semibold leading-snug break-words">
                      {title}
                    </h2>
                    {summary ? <p className="mt-0.5 text-sm text-muted-foreground break-words">{summary}</p> : null}
                  </div>
                </>
              ) : (
                <>
                  {leading ? <div className="mt-0.5 shrink-0">{leading}</div> : null}
                  <div className="min-w-0 flex-1">
                    <h2 id={titleId} className="text-lg font-semibold leading-snug break-words">
                      {title}
                    </h2>
                    {summary ? <p className="mt-0.5 text-sm text-muted-foreground break-words">{summary}</p> : null}
                  </div>
                  <IconButton name="Close" disabled={saving} onClick={() => requestDismiss()}>
                    <X className="size-4" />
                  </IconButton>
                </>
              )}
            </header>
            {context ? (
              <div className="shrink-0 border-b bg-muted/60 px-4 py-3 text-sm text-muted-foreground">{context}</div>
            ) : null}
            <div
              ref={bodyRef}
              className={
                footer != null
                  ? "min-h-0 flex-1 flex flex-col overflow-y-auto p-4"
                  : "min-h-0 flex-1 flex flex-col overflow-hidden"
              }
            >
              {children}
            </div>
            {footer ? (
              <div className="shrink-0 border-t p-4">
                <SidePanelErrorContext.Provider value={errorContext}>
                  <>
                    {fallbackError ? <ButtonRow error={panelError} /> : null}
                    <div ref={footerRef}>{footer}</div>
                  </>
                </SidePanelErrorContext.Provider>
              </div>
            ) : error ? (
              <div className="shrink-0 border-t p-4">
                <ButtonRow error={saving ? null : error} />
              </div>
            ) : null}
          </aside>
        </div>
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
      </SidePanelDismissContext.Provider>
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
      <ButtonRow
        error={error}
        main={
          <Button kind="main" type="button" onClick={onEdit}>
            Edit
          </Button>
        }
        secondary={extra}
      />
    )
  }
  const doneOnly = saveLabel === "Done" && !onCancel
  return (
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
  )
}
