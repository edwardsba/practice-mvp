"use client"

import type { MouseEvent, ReactNode } from "react"

import { Button } from "@/components/shared/buttons/button"
import { addButtonWrapLook } from "@/lib/ui/button-look"

/** Dashed "+ Add …" under a list (BT-7). */
export function AddButton({
  children,
  onClick,
  disabled,
  pending,
  pendingWords,
  type = "button",
}: {
  children: ReactNode
  onClick?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void
  disabled?: boolean
  pending?: boolean
  pendingWords?: string
  type?: "button" | "submit"
}) {
  return (
    <div className={addButtonWrapLook}>
      <Button
        kind="add"
        type={type}
        disabled={disabled}
        pending={pending}
        pendingWords={pendingWords}
        onClick={onClick}
      >
        {children}
      </Button>
    </div>
  )
}
