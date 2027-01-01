"use client"

import {
  forwardRef,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from "react"
import { Link } from "@/components/shared/page-link"

import { useLeadsNowhere } from "@/components/shared/panel-place"
import { useButtonRowPending } from "@/components/shared/buttons/button-row-context"
import { buttonLabelLook, buttonLook, type ButtonKind } from "@/lib/ui/button-look"

type SharedButtonProps = {
  kind: ButtonKind
  children: ReactNode
  pending?: boolean
  pendingWords?: string
  disabled?: boolean
  href?: string
  type?: "button" | "submit" | "reset"
  onClick?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void
  name?: string
  value?: string
  form?: string
  id?: string
  download?: boolean | string
  target?: string
  rel?: string
} & Omit<
  ButtonHTMLAttributes<HTMLButtonElement> & AnchorHTMLAttributes<HTMLAnchorElement>,
  "kind" | "children" | "disabled" | "href" | "type" | "onClick" | "className" | "style" | "color"
>

export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, SharedButtonProps>(
  function Button(
    {
      kind,
      children,
      pending = false,
      pendingWords,
      disabled = false,
      href,
      type = "button",
      onClick,
      ...rest
    },
    ref,
  ) {
    const rowPending = useButtonRowPending()
    const leadsNowhere = useLeadsNowhere()
    const busy = pending || rowPending
    const inactive = disabled || busy
    const label = busy && pendingWords ? pendingWords : children
    const look = buttonLook(kind)

    if (href) {
      // A Link loads its address early. Anything under /api/ would then run,
      // and be recorded, without a tap (PV-12).
      const external =
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        href.startsWith("/api/") ||
        Boolean(rest.download)
      if (external) {
        return (
          <a
            ref={ref as Ref<HTMLAnchorElement>}
            href={inactive ? undefined : href}
            data-shared-button={kind}
            aria-disabled={inactive || undefined}
            className={look}
            onClick={(event) => {
              if (inactive) {
                event.preventDefault()
                return
              }
              onClick?.(event)
            }}
            {...rest}
          >
            <span className={buttonLabelLook}>{label}</span>
          </a>
        )
      }
      // In a panel over a document, nothing leads away from it (PN-9).
      if (leadsNowhere) return null
      return (
        <Link
          ref={ref as Ref<HTMLAnchorElement>}
          href={href}
          data-shared-button={kind}
          aria-disabled={inactive || undefined}
          className={look}
          onClick={(event) => {
            if (inactive) {
              event.preventDefault()
              return
            }
            onClick?.(event)
          }}
          {...rest}
        >
          <span className={buttonLabelLook}>{label}</span>
        </Link>
      )
    }

    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        type={type}
        data-shared-button={kind}
        className={look}
        disabled={inactive}
        onClick={onClick as ButtonHTMLAttributes<HTMLButtonElement>["onClick"]}
        {...rest}
      >
        <span className={buttonLabelLook}>{label}</span>
      </button>
    )
  },
)
