"use client"

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { ArrowLeft, X } from "lucide-react"

import { Button, ButtonRow, IconButton } from "@/components/shared/buttons"
import { SidePanelErrorContext } from "@/components/shared/side-panel-error"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  discardSectionFormCopy,
  resolveReturnFocusTarget,
} from "@/lib/ui/section-form-panel"
import { SAVING } from "@/lib/ui/message-words"
import { sidePanelScrimClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/**
 * Shared right-hand side panel (PN-2, FM-13).
 * See AGENTS.md — "Trees and panels: one look."
 *
 * Variants:
 * - default (info-page-first / record forms): 440 px on desktop, × top right,
 *   optional `leading` + `summary`, caller-supplied `footer`.
 * - section-form (FM-13): full-screen on phones (`← Back` + title, no ×, 48 px
 *   full-width Save fixed at bottom); 560 px slide-in on desktop (`← Back` +
 *   title, no ×, Back + Save on the right). Built-in "Discard changes?"
 *   ConfirmDialog (PN-5), scroll preservation, and focus return.
 */
export function SidePanel({
  variant = "default",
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
  saveDisabled = false,
  saveLabel,
  onSave,
  bodyRef,
}: {
  variant?: "default" | "section-form"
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
  /** Section-form variant: true when any field has unsaved edits. */
  dirty?: boolean
  /** Section-form variant: disables controls while saving. */
  saving?: boolean
  /** Section-form variant: disables Save button. */
  saveDisabled?: boolean
  /** Section-form variant: defaults to "Save" (or "Saving…" while saving). */
  saveLabel?: string
  /** Section-form variant: submits/saves the form. */
  onSave?: () => void
  /** Optional ref attached to the scrollable body container (e.g. scroll to a group on open). */
  bodyRef?: React.RefObject<HTMLDivElement | null>
}) {
  const isSectionForm = variant === "section-form"
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const titleId = useId()
  const previousFocus = useRef<HTMLElement | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)

  const stateRef = useRef({ onDismiss, dirty, saving, isSectionForm, discardOpen })
  useLayoutEffect(() => {
    stateRef.current = { onDismiss, dirty, saving, isSectionForm, discardOpen }
  })

  function requestDismiss() {
    const current = stateRef.current
    if (current.isSectionForm) {
      if (current.saving) return
      if (current.dirty) {
        setDiscardOpen(true)
        return
      }
    }
    current.onDismiss()
  }

  // Focus trap + Escape + scroll preservation: run once on mount/unmount only.
  // Re-running when onDismiss identity changes (every parent keystroke) stole
  // focus from the active input and closed the iOS keyboard (Round AP.2).
  useEffect(() => {
    previousFocus.current = document.activeElement as HTMLElement | null
    const savedScrollX = window.scrollX
    const savedScrollY = window.scrollY
    const panel = panelRef.current
    // Capture the opener once at open; do not re-read after later prop changes.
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
        // Dialogs and menus opened from the panel are portalled outside it;
        // let them take their own Escape instead of closing the panel under them.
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
      if (stateRef.current.isSectionForm) {
        restore?.focus?.({ preventScroll: true })
        requestAnimationFrame(() => {
          window.scrollTo(savedScrollX, savedScrollY)
        })
      } else {
        restore?.focus?.()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount only; callbacks via ref
  }, [])

  const discardCopy = discardSectionFormCopy(title)
  const footerRef = useRef<HTMLDivElement>(null)
  const [fallbackError, setFallbackError] = useState(false)
  const panelError = saving ? null : (error ?? null)
  useLayoutEffect(() => {
    const hasRow = Boolean(footerRef.current?.querySelector("[data-button-row]"))
    setFallbackError(Boolean(panelError) && Boolean(footer) && !isSectionForm && !hasRow)
  }, [panelError, footer, isSectionForm])
  const errorContext = {
    error: panelError,
    pending: saving,
    claim: () => {},
  }
  return (
    <>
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
          className={cn(
            "absolute inset-y-0 right-0 flex h-dvh w-full animate-[side-panel-in_200ms_ease-out] flex-col bg-background shadow-xl outline-none",
            isSectionForm ? "sm:w-[560px]" : "sm:w-[440px]"
          )}
        >
          <style>{`@keyframes side-panel-in { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>
          {isSectionForm ? (
            <header className="flex shrink-0 items-center gap-2 border-b px-3 py-3 sm:px-4">
              <Button
                kind="secondary"
                type="button"
                disabled={saving}
                onClick={() => requestDismiss()}
              >
                <ArrowLeft className="size-4" aria-hidden />
                Back
              </Button>
              <h2
                id={titleId}
                className="min-w-0 flex-1 truncate text-base font-semibold leading-snug sm:text-lg"
              >
                {title}
              </h2>
            </header>
          ) : (
            <header className="flex shrink-0 items-start gap-3 border-b px-4 py-4">
              {leading ? <div className="mt-0.5 shrink-0">{leading}</div> : null}
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="text-lg font-semibold leading-snug break-words">
                  {title}
                </h2>
                {summary ? <p className="mt-0.5 text-sm text-muted-foreground break-words">{summary}</p> : null}
              </div>
              <IconButton name="Close" onClick={() => requestDismiss()}>
                <X className="size-4" />
              </IconButton>
            </header>
          )}
          {context ? (
            <div className="shrink-0 border-b bg-muted/60 px-4 py-3 text-sm text-muted-foreground">{context}</div>
          ) : null}
          <div
            ref={bodyRef}
            className={cn(
              "min-h-0 flex-1 flex flex-col",
              isSectionForm || footer != null ? "overflow-y-auto p-4" : "overflow-hidden"
            )}
          >
            {children}
          </div>
          {isSectionForm && onSave ? (
            <div className="shrink-0 border-t bg-background p-3 sm:p-4">
              {/* Phone: only Save at the bottom, because Back is at the top. */}
              <div className="sm:hidden">
                <ButtonRow
                  pending={saving}
                  error={saving ? null : error}
                  main={
                    <Button
                      kind="main"
                      type="button"
                      disabled={saveDisabled}
                      pending={saving}
                      pendingWords={SAVING}
                      onClick={onSave}
                    >
                      {saveLabel ?? "Save"}
                    </Button>
                  }
                />
              </div>
              <div className="hidden sm:block">
                <ButtonRow
                  pending={saving}
                  error={saving ? null : error}
                  main={
                    <Button
                      kind="main"
                      type="button"
                      disabled={saveDisabled}
                      pending={saving}
                      pendingWords={SAVING}
                      onClick={onSave}
                    >
                      {saveLabel ?? "Save"}
                    </Button>
                  }
                  secondary={
                    <Button
                      kind="secondary"
                      type="button"
                      onClick={() => requestDismiss()}
                    >
                      Back
                    </Button>
                  }
                />
              </div>
            </div>
          ) : footer ? (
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
      {isSectionForm ? (
        <ConfirmDialog
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          title={discardCopy.title}
          description={discardCopy.description}
          cancelLabel={discardCopy.cancelLabel}
          confirmLabel={discardCopy.confirmLabel}
          tone="destructive"
          onConfirm={() => {
            setDiscardOpen(false)
            stateRef.current.onDismiss()
          }}
        />
      ) : null}
    </>
  )
}

/**
 * Form footer: Remove (left, existing only) · Cancel · Save.
 * Without onCancel only the save button shows (e.g. "Done" for lists that save as they go).
 * Fixed at the bottom of the panel.
 */
export function SidePanelFooter({
  saving = false,
  saveDisabled = false,
  saveLabel = "Save",
  onRemove,
  onCancel,
  onSave,
  error,
  className,
}: {
  saving?: boolean
  saveDisabled?: boolean
  saveLabel?: string
  onRemove?: () => void
  onCancel?: () => void
  onSave: () => void
  error?: string | null
  className?: string
}) {
  void className
  return (
    <ButtonRow
      pending={saving}
      error={saving ? null : error}
      main={
        <Button
          kind="main"
          type="button"
          disabled={saveDisabled}
          pending={saving}
          pendingWords={SAVING}
          onClick={onSave}
        >
          {saveLabel === SAVING ? "Save" : saveLabel}
        </Button>
      }
      secondary={
        onCancel ? (
          <Button kind="secondary" type="button" onClick={onCancel}>
            Cancel
          </Button>
        ) : undefined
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
