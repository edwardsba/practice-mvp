"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronRight } from "lucide-react"

import { RecordCard, RecordCardList } from "@/components/shared/details"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  getPageEntry,
  type PageRegistryKey,
} from "@/lib/navigation/page-registry"
import { recordListDesignOrThrow } from "@/lib/ui/record-list"
import { InternalError } from "@/lib/ui/user-message"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

export type RecordListPart = "name" | "fact" | "status" | "second-status" | "hidden"

export type RecordListColumn = {
  id: string
  label: string
  part: RecordListPart
  /** On a phone, put the column label in front of the fact, e.g. Score: 12. */
  labelled?: boolean
}

export type RecordListItem = {
  key: string
  href?: string
  onOpen?: () => void
  cells: Record<string, ReactNode>
  problem?: boolean
  /** The row's own link or button. Tapping it does not open the row. */
  action?: ReactNode
  /** Shown in place of the item, for an edit form that opens on the list. */
  replace?: ReactNode
}

const wrap = "min-w-0 break-words [overflow-wrap:anywhere]"

function isEmpty(value: ReactNode): boolean {
  if (value == null || value === false || value === "") return true
  if (typeof value === "string" && (value.trim() === "" || value.trim() === "—")) return true
  return false
}

function textOf(value: ReactNode): string {
  if (typeof value === "string" || typeof value === "number") return String(value)
  return ""
}

function opens(item: RecordListItem): boolean {
  return Boolean(item.href || item.onOpen)
}

function nameColumns(columns: readonly RecordListColumn[]): RecordListColumn[] {
  const names = columns.filter((column) => column.part === "name")
  const first = names.find((column) => column.label === "First name")
  const last = names.find((column) => column.label === "Last name")
  if (first && last) {
    return [last, first, ...names.filter((column) => column !== first && column !== last)]
  }
  return names
}

function phoneName(columns: readonly RecordListColumn[], item: RecordListItem): ReactNode {
  const parts = nameColumns(columns)
    .map((column) => item.cells[column.id])
    .filter((value) => !isEmpty(value))
  if (parts.length === 0) return null
  if (parts.every((part) => typeof part === "string" || typeof part === "number")) {
    return parts.map(String).join(", ")
  }
  return parts.map((part, index) => (
    <span key={index}>
      {index > 0 ? ", " : null}
      {part}
    </span>
  ))
}

function factText(
  columns: readonly RecordListColumn[],
  item: RecordListItem,
  includeHidden: boolean
): string {
  const parts: string[] = []
  for (const column of columns) {
    if (column.part !== "fact" && !(includeHidden && column.part === "hidden")) continue
    const value = item.cells[column.id]
    if (isEmpty(value)) continue
    const text = textOf(value)
    if (!text) continue
    parts.push(column.labelled ? `${column.label}: ${text}` : text)
  }
  return parts.join(" · ")
}

function cardFacts(columns: readonly RecordListColumn[], item: RecordListItem): ReactNode[] {
  const facts: ReactNode[] = []
  for (const column of columns) {
    if (column.part !== "fact" && column.part !== "hidden") continue
    const value = item.cells[column.id]
    if (isEmpty(value)) continue
    if (column.labelled) {
      facts.push(
        <span key={column.id}>
          {column.label}: {value}
        </span>
      )
    } else {
      facts.push(value)
    }
  }
  return facts
}

function SlimRow({
  item,
  columns,
}: {
  item: RecordListItem
  columns: readonly RecordListColumn[]
}) {
  const name = phoneName(columns, item)
  const facts = factText(columns, item, false)
  const status = columns.find((column) => column.part === "status")
  const second = columns.find((column) => column.part === "second-status")
  const statusNode = status ? item.cells[status.id] : null
  const secondNode = second ? item.cells[second.id] : null
  const canOpen = opens(item)
  const body = (
    <>
      <span className={cn("min-w-0 flex-1", wrap)}>
        {name ? <span className={cn("block text-sm font-semibold", wrap)}>{name}</span> : null}
        {facts ? (
          <span className={cn("mt-0.5 block text-sm text-muted-foreground", wrap)}>{facts}</span>
        ) : null}
        {second && !isEmpty(secondNode) ? (
          <span className={cn("mt-0.5 block text-sm", wrap)}>
            {second.label} {secondNode}
          </span>
        ) : null}
      </span>
      {status && !isEmpty(statusNode) ? <span className="shrink-0">{statusNode}</span> : null}
      {canOpen ? (
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      ) : null}
    </>
  )
  const rowClass =
    "flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  if (item.href) {
    return (
      <Link href={item.href} className={rowClass}>
        {body}
      </Link>
    )
  }
  if (item.onOpen) {
    return (
      <button type="button" onClick={item.onOpen} className={rowClass}>
        {body}
      </button>
    )
  }
  return <div className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left">{body}</div>
}

function TableView({
  items,
  columns,
  empty,
}: {
  items: readonly RecordListItem[]
  columns: readonly RecordListColumn[]
  empty: string
}) {
  const router = useRouter()
  const tabNameId = columns.find((column) => column.part === "name")?.id
  const openItem = (item: RecordListItem) => {
    if (item.replace) return
    if (item.onOpen) item.onOpen()
    else if (item.href) router.push(item.href)
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.id} className="whitespace-normal">
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={Math.max(columns.length, 1)}
                className="h-20 whitespace-normal text-center text-muted-foreground"
              >
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            items.map((item) => {
              if (item.replace) {
                return (
                  <TableRow key={item.key}>
                    <TableCell colSpan={Math.max(columns.length, 1)} className="whitespace-normal">
                      {item.replace}
                    </TableCell>
                  </TableRow>
                )
              }
              const canOpen = opens(item)
              return (
                <TableRow
                  key={item.key}
                  className={cn(
                    canOpen && "cursor-pointer hover:bg-muted/50",
                    item.problem && statusColours.problem.soft
                  )}
                  onClick={
                    canOpen
                      ? (event) => {
                          const target = event.target as HTMLElement
                          const interactive = target.closest("a,button")
                          if (interactive && !interactive.hasAttribute("data-record-list-name")) {
                            return
                          }
                          openItem(item)
                        }
                      : undefined
                  }
                >
                  {columns.map((column) => {
                    const raw = item.cells[column.id]
                    const value = isEmpty(raw) ? "—" : raw
                    const isTabName = column.id === tabNameId
                    let content: ReactNode = value
                    if (isTabName && item.href) {
                      content = (
                        <Link
                          href={item.href}
                          data-record-list-name=""
                          className={cn("font-semibold", wrap)}
                        >
                          {value}
                        </Link>
                      )
                    } else if (isTabName && item.onOpen) {
                      content = (
                        <button
                          type="button"
                          data-record-list-name=""
                          className={cn("text-left font-semibold", wrap)}
                          onClick={(event) => {
                            event.stopPropagation()
                            item.onOpen?.()
                          }}
                        >
                          {value}
                        </button>
                      )
                    } else if (column.part === "name") {
                      content = <span className={cn("font-semibold", wrap)}>{value}</span>
                    }
                    return (
                      <TableCell key={column.id} className={cn("whitespace-normal", wrap)}>
                        {content}
                      </TableCell>
                    )
                  })}
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </div>
  )
}

/**
 * One shared list (LS-1). The page label sets slim rows, cards or a table.
 * Pages pass the items and columns, never a look.
 */
export function RecordList({
  page,
  items,
  columns,
  empty,
}: {
  page: PageRegistryKey
  items: readonly RecordListItem[]
  columns: readonly RecordListColumn[]
  empty: string
}) {
  const entry = getPageEntry(page)
  if (!entry) {
    throw new InternalError("RecordList needs a registered page")
  }
  const design = recordListDesignOrThrow(entry.type, page)

  if (process.env.NODE_ENV !== "production") {
    const opensSomething = items.some((item) => opens(item) || Boolean(item.replace) || Boolean(item.onOpen))
    if (columns.some((column) => column.part === "hidden") && items.length > 0 && !opensSomething) {
      throw new InternalError("RecordList can hide a detail only when the item opens something")
    }
    if (design.phone === "cards" && columns.some((column) => column.part === "hidden")) {
      throw new InternalError("A card shows everything")
    }
  }

  const phone =
    items.length === 0 ? (
      <p className="text-sm text-muted-foreground">{empty}</p>
    ) : design.phone === "slim" ? (
      <div className="overflow-hidden rounded-lg border">
        {items.map((item, index) => (
          <div key={item.key} className={index > 0 ? "border-t" : undefined}>
            {item.replace ? item.replace : <SlimRow item={item} columns={columns} />}
          </div>
        ))}
      </div>
    ) : (
      <RecordCardList>
        {items.map((item) => {
          if (item.replace) return <div key={item.key}>{item.replace}</div>
          const status = columns.find((column) => column.part === "status")
          const second = columns.find((column) => column.part === "second-status")
          return (
            <RecordCard
              key={item.key}
              name={phoneName(columns, item)}
              facts={cardFacts(columns, item)}
              status={status && !isEmpty(item.cells[status.id]) ? item.cells[status.id] : null}
              secondStatus={second && !isEmpty(item.cells[second.id]) ? item.cells[second.id] : null}
              secondStatusLabel={second?.label}
              problem={item.problem}
              href={item.href}
              onOpen={item.onOpen}
              action={item.action}
            />
          )
        })}
      </RecordCardList>
    )

  if (design.wide === "cards") {
    return <div data-record-list="cards">{phone}</div>
  }

  return (
    <div className="min-w-0">
      <div className="sm:hidden" data-record-list={design.phone}>
        {phone}
      </div>
      <div className="hidden sm:block" data-record-list="table">
        <TableView items={items} columns={columns} empty={empty} />
      </div>
    </div>
  )
}
