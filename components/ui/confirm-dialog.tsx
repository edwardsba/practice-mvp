"use client"

import { useRef, useState } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { messageForUser } from "@/lib/ui/user-message"

/** Standard "Discard changes?" wording (PN-5). */
export function discardChangesCopy(): {
  title: string
  description: string
  confirmLabel: string
} {
  return {
    title: "Discard changes?",
    description: "You have unsaved changes. Discard them, or keep editing.",
    confirmLabel: "Discard",
  }
}

function pendingLabel(confirmLabel: string): string {
  const verb = confirmLabel.trim().split(/\s+/)[0] ?? confirmLabel
  if (/e$/i.test(verb)) return `${verb.slice(0, -1)}ing…`
  return `${verb}ing…`
}

/**
 * One shared "are you sure" dialog for the whole app (PN-5).
 * Escape or tapping outside cancels. Focus starts on Cancel.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  items,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  tone = "destructive",
  requireText,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Optional short lines listed in the dialog body (e.g. FM-11 warnings). */
  items?: readonly string[]
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void | Promise<void>
  tone?: "destructive" | "default"
  /** User must type this exact word before the action is enabled (e.g. "DELETE"). */
  requireText?: string
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [typed, setTyped] = useState("")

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
        messageForUser(err, "Something went wrong. Please try again.")
      )
      setPending(false)
    }
  }

  const requireOk = !requireText || typed === requireText

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          resetLocalState()
          cancelRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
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

        {requireText ? (
          <div className="space-y-2">
            <Label htmlFor="confirm_dialog_require_text">
              Type {requireText} to confirm
            </Label>
            <Input
              id="confirm_dialog_require_text"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              disabled={pending}
            />
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <ButtonRow
          pending={pending}
          main={
            tone === "destructive" ? (
              <Button
                kind="delete"
                type="button"
                disabled={!requireOk}
                pending={pending}
                pendingWords={pendingLabel(confirmLabel)}
                onClick={() => void handleConfirm()}
              >
                {confirmLabel}
              </Button>
            ) : (
              <Button
                kind="main"
                type="button"
                disabled={!requireOk}
                pending={pending}
                pendingWords={pendingLabel(confirmLabel)}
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
      </DialogContent>
    </Dialog>
  )
}
