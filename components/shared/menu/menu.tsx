"use client"

import { Fragment, type ReactNode } from "react"
import { Link } from "@/components/shared/page-link"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { menuItemLook } from "@/lib/ui/menu-look"
import { cn } from "@/lib/utils"
import { titleWords } from "@/lib/ui/title-words"

export type MenuItem = {
  label: string
  /** A line under the name, in grey. */
  hint?: string
  /** Words at the right, such as "Coming soon". */
  note?: string
  disabled?: boolean
  /** The page that is open now. */
  current?: boolean
} & (
  /** A page, named as on the page itself (TX-5). */
  | { page: string }
  /** Something to do that has an address, such as adding. */
  | { href: string }
  /** `keepOpen` while something happens in the menu itself. */
  | { onSelect: () => void; keepOpen?: boolean }
  | { disabled: true }
)

export type MenuGroup = { title?: string; items: readonly MenuItem[] }

/**
 * LS-8: the one menu that drops from a button. Every row is 44 px high. `children` is the
 * button, and passes on every property it is given.
 */
export function Menu({
  children,
  groups,
  align = "end",
  open,
  onOpenChange,
  disabled,
}: {
  children: ReactNode
  groups: readonly MenuGroup[]
  align?: "start" | "end"
  open?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
}) {
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild disabled={disabled}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} collisionPadding={16} className="w-auto max-w-[calc(100vw-2rem)] min-w-56">
        {groups.map((group, index) => (
          <Fragment key={group.title ?? index}>
            {index > 0 ? <DropdownMenuSeparator /> : null}
            {group.title ? <DropdownMenuLabel>{titleWords(group.title)}</DropdownMenuLabel> : null}
            {group.items.map((item) => (
              <Row key={item.label} item={item} />
            ))}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Row({ item }: { item: MenuItem }) {
  const look = cn(menuItemLook, item.current && "bg-muted font-medium")
  const words = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block break-words">{"page" in item ? titleWords(item.label) : item.label}</span>
        {item.hint ? <span className="block text-xs text-muted-foreground">{item.hint}</span> : null}
      </span>
      {item.note ? <span className="shrink-0 text-xs text-muted-foreground">{item.note}</span> : null}
    </>
  )
  const href = "page" in item ? item.page : "href" in item ? item.href : null
  if (href !== null) {
    return (
      <DropdownMenuItem asChild disabled={item.disabled} className={look}>
        <Link href={href} aria-current={item.current ? "page" : undefined}>
          {words}
        </Link>
      </DropdownMenuItem>
    )
  }
  return (
    <DropdownMenuItem
      disabled={item.disabled}
      className={look}
      onSelect={(event) => {
        if (!("onSelect" in item)) return
        if (item.keepOpen) event.preventDefault()
        item.onSelect()
      }}
    >
      {words}
    </DropdownMenuItem>
  )
}
