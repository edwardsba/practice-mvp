"use client"

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react"

import { iconButtonLook } from "@/lib/ui/button-look"

/** A button with only an icon. The accessible name is required. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  {
    name: string
    children: ReactNode
    type?: "button" | "submit"
    disabled?: boolean
    onClick?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"]
    "aria-expanded"?: boolean
    "aria-controls"?: string
    "aria-haspopup"?: ButtonHTMLAttributes<HTMLButtonElement>["aria-haspopup"]
  }
>(function IconButton({ name, children, type = "button", disabled, onClick, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={name}
      data-shared-button="icon"
      className={iconButtonLook}
      disabled={disabled}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  )
})
