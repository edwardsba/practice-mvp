"use client"

import { useRef, useState } from "react"

import { LayerBoundary } from "@/components/shared/layer-boundary"
import { useOverlayLayer } from "@/components/shared/overlay-stack"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { Notice } from "@/components/shared/messages"
import { confirmingWords, couldNotConfirm } from "@/lib/ui/message-words"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { TextField } from "@/components/shared/fields/text-field"
import { messageForUser } from "@/lib/ui/user-message"
import { titleWords } from "@/lib/ui/title-words"

/** Standard "Discard changes?" wording (PN-5). */
export function discardChangesCopy(): {
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
} {
  return {
    title: "Discard changes?",
    description: "You have unsaved changes. Discard them, or keep editing.",
    confirmLabel: "Discard",
    cancelLabel: "Keep editing",
  }
}

export type ConfirmWorthCheckingLink = {
  key: string
  label: string
  onSelect: () => void
}

/**
 * One shared "are you sure" dialog for the whole app (PN-5).
 * Escape or tapping outside cancels. Focus starts on Cancel, or on the one
 * button when there is nothing to confirm.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  items,
  confirmLabel,
  cancelLabel = "Cancel",
  singleButton = false,
  onConfirm,
  tone = "destructive",
  requireText,
  worthChecking,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Optional short lines listed in the dialog body (e.g. FM-11 warnings). */
  items?: readonly string[]
  confirmLabel: string
  cancelLabel?: string
  /** One button only, when there is nothing to confirm. */
  singleButton?: boolean
  onConfirm: () => void | Promise<void>
  tone?: "destructive" | "default"
  /** User must type this exact word before the action is enabled (e.g. "DELETE"). */
  requireText?: string
  /** Worth-checking links, drawn by the shared Notice. A tap closes the pop-up and runs onSelect. */
  worthChecking?: {
    heading: string
    links: readonly ConfirmWorthCheckingLink[]
  }
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [typed, setTyped] = useState("")
  const oneButton = singleButton

  function resetLocalState() {
    setPending(false)
    setError(null)
    setTyped("")
  }

  function handleOpenChange(next: boolean) {
    if (pending) return
    if (!next) resetLocalState()
    onOpenChange(next)
  }

  async function handleConfirm() {
    setError(null)
    setPending(true)
    try {
      await onConfirm()
      resetLocalState()
      onOpenChange(false)
    } catch (err) {
      setError(
        messageForUser(err, couldNotConfirm(confirmLabel))
      )
      setPending(false)
    }
  }

  const requireOk = !requireText || typed === requireText
  useOverlayLayer({
    kind: "popup",
    active: open,
    trapTab: false,
    root: () => contentRef.current,
    onEscape: () => handleOpenChange(false),
  })

  return (
    <LayerBoundary>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        contentRef={contentRef}
        className="max-w-md"
        onEscapeKeyDown={(event) => {
          event.preventDefault()
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          resetLocalState()
          if (oneButton) confirmRef.current?.focus()
          else cancelRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{titleWords(title)}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : items && items.length > 0 ? (
            <DialogDescription asChild>
              <ul className="list-disc space-y-1 pl-5 text-left text-sm text-muted-foreground">
                {items.map((item, index) => (
                  <li key={`${index}-${item}`}>{item}</li>
                ))}
              </ul>
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {description && items && items.length > 0 ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {items.map((item, index) => (
              <li key={`${index}-${item}`}>{item}</li>
            ))}
          </ul>
        ) : null}

        {worthChecking && worthChecking.links.length > 0 ? (
          <Notice
            tone="attention"
            heading={worthChecking.heading}
            items={worthChecking.links.map((link) => (
              <button
                key={link.key}
                type="button"
                className="text-left underline"
                onClick={() => {
                  handleOpenChange(false)
                  link.onSelect()
                }}
              >
                {link.label}
              </button>
            ))}
          />
        ) : null}

        {requireText ? (
          <TextField
            id="confirm_dialog_require_text"
            label={`Type ${requireText} to confirm`}
            value={typed}
            onChange={setTyped}
            disabled={pending}
            autoComplete="off"
          />
        ) : null}

        {oneButton ? (
          <ButtonRow
            error={error}
            pending={pending}
            main={
              <Button
                ref={confirmRef}
                kind="main"
                type="button"
                disabled={!requireOk}
                pending={pending}
                pendingWords={confirmingWords(confirmLabel)}
                onClick={() => void handleConfirm()}
              >
                {confirmLabel}
              </Button>
            }
          />
        ) : (
          <ButtonRow
            error={error}
            pending={pending}
            main={
              tone === "destructive" ? (
                <Button
                  ref={confirmRef}
                  kind="delete"
                  type="button"
                  disabled={!requireOk}
                  pending={pending}
                  pendingWords={confirmingWords(confirmLabel)}
                  onClick={() => void handleConfirm()}
                >
                  {confirmLabel}
                </Button>
              ) : (
                <Button
                  ref={confirmRef}
                  kind="main"
                  type="button"
                  disabled={!requireOk}
                  pending={pending}
                  pendingWords={confirmingWords(confirmLabel)}
                  onClick={() => void handleConfirm()}
                >
                  {confirmLabel}
                </Button>
              )
            }
            secondary={
              <Button
                ref={cancelRef}
                kind="secondary"
                type="button"
                onClick={() => handleOpenChange(false)}
              >
                {cancelLabel}
              </Button>
            }
          />
        )}
      </DialogContent>
    </Dialog>
    </LayerBoundary>
  )
}
