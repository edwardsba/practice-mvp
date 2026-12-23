"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { MenuTriggerButton } from "@/components/shared/document-menu"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { StatusBadge } from "@/components/ui/status-badge"
import type { StatusConfig } from "@/lib/status"
import { cn } from "@/lib/utils"

type ClientPanelBase = {
  title: string
  children: ReactNode
  className?: string
  id?: string
}

type ClientPanelMenu = ClientPanelBase & {
  control: "menu"
  menuContent: ReactNode
  expandedContent?: never
  openHref?: never
  openLabel?: never
  defaultExpanded?: never
}

type ClientPanelOpen = ClientPanelBase & {
  control: "open"
  openHref: string
  openLabel?: string
  menuContent?: never
  expandedContent?: never
  defaultExpanded?: never
}

/** Same as open, default label "Edit". Supports link navigation or a button callback (FM-12). */
type ClientPanelEdit = ClientPanelBase &
  (
    | {
        control: "edit"
        openHref: string
        onEdit?: never
      }
    | {
        control: "edit"
        openHref?: never
        onEdit: () => void
      }
  ) & {
    openLabel?: string
    menuContent?: never
    expandedContent?: never
    defaultExpanded?: never
  }

type ClientPanelExpand = ClientPanelBase & {
  control: "expand"
  expandedContent: ReactNode
  /** When true, the panel starts open (e.g. from `?open=`). Not remembered between visits. */
  defaultExpanded?: boolean
  menuContent?: never
  openHref?: never
  openLabel?: never
  status?: never
  statusMap?: never
}

type ClientPanelStatus = ClientPanelBase & {
  control: "status"
  status: string
  statusMap: Record<string, StatusConfig>
  menuContent?: never
  expandedContent?: never
  openHref?: never
  openLabel?: never
  defaultExpanded?: never
}

export type ClientPanelProps =
  | ClientPanelMenu
  | ClientPanelOpen
  | ClientPanelEdit
  | ClientPanelExpand
  | ClientPanelStatus

/**
 * Shared client-details panel: title + one control (menu / open / expand / status) + body.
 */
export function ClientPanel(props: ClientPanelProps) {
  const { title, children, className, control, id } = props
  const [expanded, setExpanded] = useState(
    control === "expand" ? Boolean(props.defaultExpanded) : false
  )

  return (
    <Card
      id={id}
      className={cn("scroll-mt-24 gap-4 py-4 shadow-sm", className)}
    >
      <CardHeader className="px-4 py-0">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        <CardCorner>
          {control === "status" ? (
            <StatusBadge status={props.status} statusMap={props.statusMap} />
          ) : null}
          {control === "menu" ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <MenuTriggerButton label="Client menu" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto min-w-56">
                {props.menuContent}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {control === "open" ? (
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href={props.openHref}>
                {props.openLabel ?? "Open ›"}
              </Link>
            </Button>
          ) : null}
          {control === "edit" && "openHref" in props && props.openHref ? (
            props.openLabel ? (
              <Button asChild variant="outline" size="sm" className="min-h-11 shrink-0">
                <Link href={props.openHref}>{props.openLabel}</Link>
              </Button>
            ) : (
              <CardEditLink href={props.openHref} />
            )
          ) : null}
          {control === "edit" && "onEdit" in props && props.onEdit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0"
              onClick={props.onEdit}
            >
              {props.openLabel ?? "Edit"}
            </Button>
          ) : null}
          {control === "expand" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "Collapse ⌃" : "Expand ⌄"}
            </Button>
          ) : null}
        </CardCorner>
      </CardHeader>
      <CardContent className="px-4">
        {control === "expand" && expanded ? props.expandedContent : children}
      </CardContent>
    </Card>
  )
}
