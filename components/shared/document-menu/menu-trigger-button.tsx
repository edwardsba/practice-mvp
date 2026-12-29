"use client"

import { Menu } from "lucide-react"

import { cardCornerIconLook } from "@/lib/ui/button-look"

/** The ☰ in a card's corner. Passes on every tap property. */
export function MenuTriggerButton({
  label,
  ...rest
}: { label: string } & Omit<React.ComponentProps<"button">, "children" | "className">) {
  return (
    <button {...rest} type="button" className={cardCornerIconLook} aria-label={label}>
      <Menu className="size-4" aria-hidden />
    </button>
  )
}
