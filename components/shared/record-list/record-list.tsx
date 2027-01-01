"use client"

import { Fragment, useState, type ReactNode } from "react"
import { Link } from "@/components/shared/page-link"
import { ChevronRight } from "lucide-react"
import { usePageMove } from "@/components/shared/leaving"

import {
  NameWithStatus,
  RecordCard,
  RecordCardList,
  RecordStatusLine,
  type RecordPart,
} from "@/components/shared/details"
import { EmptyLine } from "@/components/shared/messages"
import { useLeadsNowhere } from "@/components/shared/panel-place"
import { ListMore } from "@/components/shared/record-list/list-more"
import { StatusBadge } from "@/components/ui/status-badge"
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
import type { StatusConfig } from "@/lib/status"
import { LIST_SHOWN } from "@/lib/lists/shown"
import { recordListDesignOrThrow } from "@/lib/ui/record-list"
import { InternalError } from "@/lib/ui/user-message"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

export type RecordListPart =
  | "name"
  | "fact"
  | "status"
  | "second-status"
  | "hidden"
  | "action"

export type RecordListColumn = {
  id: string
  label: string
  part: RecordListPart
  /** For text and dates that need the label on a phone, such as a date that is not the item's own. */
  labelled?: boolean
}

export type RecordListStatus = {
  status: string
  statusMap: Record<string, StatusConfig>
}

/** A fact or name is plain text or a number. A status column takes a status, or nothing. */
export type RecordListFact = string | number | null | undefined
export type RecordListValue = RecordListFact | RecordListStatus

type CellFor<Part extends RecordListPart> = Part extends "action"
  ? ReactNode
  : Part extends "status" | "second-status"
    ? RecordListStatus | null | undefined
    : Part extends "hidden"
      ? RecordListValue
      : RecordListFact

type RecordListCells<Columns extends readonly RecordListColumn[]> = {
  [Column in Columns[number] as Column["id"]]: CellFor<Column["part"]>
}

export type RecordListItem<
  Columns extends readonly RecordListColumn[] = readonly RecordListColumn[],
> = {
  key: string
  href?: string
  onOpen?: () => void
  cells: RecordListCells<Columns>
  problem?: boolean
  /** What the item is made of, inside its own card or under its own row (LS-11). Not on a Find list. */
  parts?: readonly RecordPart[]
  /** Shown in place of the item, for an edit form that opens on the list. */
  replace?: ReactNode
}

const wrap = "min-w-0 break-words [overflow-wrap:anywhere]"

type DrawnItem = {
  key: string
  href?: string
  onOpen?: () => void
  cells: Record<string, unknown>
  problem?: boolean
  parts?: readonly RecordPart[]
  replace?: ReactNode
}

function isStatus(value: unknown): value is RecordListStatus {
  return Boolean(
    value &&
      typeof value === "object" &&
      "status" in value &&
      "statusMap" in value &&
      typeof (value as RecordListStatus).status === "string",
  )
}

function isEmpty(value: unknown): boolean {
  if (value == null || value === false || value === "") return true
  if (
    typeof value === "string" &&
    (value.trim() === "" || value.trim() === "—")
  )
    return true
  if (isStatus(value) && !value.status.trim()) return true
  return false
}

function plainText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number")
    return String(value)
  if (isStatus(value)) {
    return value.statusMap[value.status]?.label ?? value.status
  }
  return ""
}

function needsFactLabel(value: unknown): boolean {
  const text = plainText(value).trim()
  if (text === "Yes" || text === "No") return true
  if (/^[+-]?\d+(\.\d+)?$/.test(text)) return true
  if (/^\$/.test(text)) return true
  if (/^\d+\s*(of|\/)\s*\d+$/.test(text)) return true
  if (/^\d+\/10$/.test(text)) return true
  return false
}

function withLabel(label: string, text: string): string {
  if (!text) return text
  if (text.startsWith(`${label}:`) || text.startsWith(`${label} `)) return text
  return `${label}: ${text}`
}

function drawValue(value: unknown): ReactNode {
  if (isEmpty(value)) return null
  if (isStatus(value)) {
    return <StatusBadge status={value.status} statusMap={value.statusMap} />
  }
  if (typeof value === "string" || typeof value === "number") return value
  return null
}

function opens(item: DrawnItem): boolean {
  return Boolean(item.href || item.onOpen)
}

function phoneNameNode(
  columns: readonly RecordListColumn[],
  item: DrawnItem,
): ReactNode {
  const parts = columns
    .filter((column) => column.part === "name")
    .map((column) => {
      const value = item.cells[column.id]
      if (isEmpty(value)) return null
      const text = plainText(value)
      if (!text) return null
      if (/^\d+$/.test(text)) return `${column.label} ${text}`
      return text
    })
    .filter((value): value is string => Boolean(value))
  if (parts.length === 0) return null
  return joinNameParts(parts)
}

function isTimePart(text: string): boolean {
  return /^\d{1,2}:\d{2}\s*[ap]m$/i.test(text.trim())
}

function isDatePart(text: string): boolean {
  return /\d/.test(text) && !isTimePart(text)
}

/** Date then time join with ", " (DT-1). Every other name part joins with a space. */
function joinNameParts(parts: string[]): string {
  let joined = parts[0] ?? ""
  for (let index = 1; index < parts.length; index++) {
    const previous = parts[index - 1]!
    const next = parts[index]!
    joined +=
      isDatePart(previous) && isTimePart(next) ? `, ${next}` : ` ${next}`
  }
  return joined
}

function factPieces(
  columns: readonly RecordListColumn[],
  item: DrawnItem,
  includeHidden: boolean,
): ReactNode[] {
  const pieces: ReactNode[] = []
  for (const column of columns) {
    if (column.part !== "fact" && !(includeHidden && column.part === "hidden"))
      continue
    const value = item.cells[column.id]
    if (isEmpty(value)) continue
    if (isStatus(value)) continue
    const drawn = drawValue(value)
    if (drawn == null) continue
    const auto = column.labelled || needsFactLabel(value)
    if (auto) pieces.push(withLabel(column.label, plainText(value)))
    else pieces.push(drawn)
  }
  return pieces
}

function factLine(pieces: ReactNode[]): ReactNode {
  if (pieces.length === 0) return null
  if (pieces.every((piece) => typeof piece === "string"))
    return pieces.join(" · ")
  return pieces.map((piece, index) => (
    <span key={index}>
      {index > 0 ? " · " : null}
      {piece}
    </span>
  ))
}

function extraStatusLines(
  columns: readonly RecordListColumn[],
  item: DrawnItem,
): { label: string; status: ReactNode }[] {
  const lines: { label: string; status: ReactNode }[] = []
  for (const column of columns) {
    if (column.part !== "second-status") continue
    const value = item.cells[column.id]
    if (isEmpty(value)) continue
    const drawn = drawValue(value)
    if (drawn == null) continue
    lines.push({ label: column.label, status: drawn })
  }
  return lines
}

function actionNode(
  columns: readonly RecordListColumn[],
  item: DrawnItem,
): ReactNode {
  const column = columns.find((entry) => entry.part === "action")
  if (!column) return null
  const value = item.cells[column.id]
  if (value == null || value === false || value === "") return null
  return value as ReactNode
}

function SlimRow({
  item,
  columns,
}: {
  item: DrawnItem
  columns: readonly RecordListColumn[]
}) {
  const name = phoneNameNode(columns, item)
  const facts = factLine(factPieces(columns, item, false))
  const status = columns.find((column) => column.part === "status")
  const statusValue = status ? item.cells[status.id] : null
  const extras = extraStatusLines(columns, item)
  const canOpen = opens(item)
  const statusNode =
    status && !isEmpty(statusValue) ? drawValue(statusValue) : null
  const body = (
    <>
      <span className={cn("min-w-0 flex-1", wrap)}>
        {name || statusNode ? (
          <NameWithStatus
            name={
              name ? (
                <span className={cn("block text-sm font-semibold", wrap)}>
                  {name}
                </span>
              ) : null
            }
            status={statusNode}
          />
        ) : null}
        {facts ? (
          <span
            className={cn("mt-0.5 block text-sm text-muted-foreground", wrap)}
          >
            {facts}
          </span>
        ) : null}
        {extras.map((line) => (
          <RecordStatusLine
            key={line.label}
            label={line.label}
            status={line.status}
          />
        ))}
      </span>
      {canOpen ? (
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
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
  return (
    <div className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left">
      {body}
    </div>
  )
}

function TableView({
  items,
  columns,
  empty,
}: {
  items: readonly DrawnItem[]
  columns: readonly RecordListColumn[]
  empty: string
}) {
  const move = usePageMove()
  const tabNameId = columns.find((column) => column.part === "name")?.id
  const openItem = (item: DrawnItem) => {
    if (item.replace) return
    if (item.onOpen) item.onOpen()
    else if (item.href) move.ask(item.href)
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
                <EmptyLine>{empty}</EmptyLine>
              </TableCell>
            </TableRow>
          ) : (
            items.map((item) => {
              if (item.replace) {
                return (
                  <TableRow key={item.key}>
                    <TableCell
                      colSpan={Math.max(columns.length, 1)}
                      className="whitespace-normal"
                    >
                      {item.replace}
                    </TableCell>
                  </TableRow>
                )
              }
              const canOpen = opens(item)
              return (
                <Fragment key={item.key}>
                  <TableRow
                    className={cn(
                      canOpen && "cursor-pointer hover:bg-muted/50",
                      item.problem && statusColours.problem.soft,
                    )}
                    onClick={
                      canOpen
                        ? (event) => {
                            const target = event.target as HTMLElement
                            const interactive = target.closest("a,button")
                            // A link opens itself, and asks first if it has to (FM-17).
                            if (interactive?.matches("a, button:not([data-record-list-name])")) return
                            openItem(item)
                          }
                        : undefined
                    }
                  >
                    {columns.map((column) => {
                      const raw = item.cells[column.id]
                      const isTabName = column.id === tabNameId
                      let content: ReactNode
                      if (column.part === "action") {
                        content =
                          isEmpty(raw) && raw !== 0 ? "—" : (raw as ReactNode)
                      } else if (isEmpty(raw)) {
                        content = "—"
                      } else {
                        content = drawValue(raw) ?? "—"
                      }
                      if (isTabName && item.href) {
                        content = (
                          <Link
                            href={item.href}
                            data-record-list-name=""
                            className={cn("font-semibold", wrap)}
                          >
                            {content}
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
                            {content}
                          </button>
                        )
                      } else if (column.part === "name") {
                        content = (
                          <span className={cn("font-semibold", wrap)}>
                            {content}
                          </span>
                        )
                      }
                      return (
                        <TableCell
                          key={column.id}
                          className={cn("whitespace-normal", wrap)}
                        >
                          {content}
                        </TableCell>
                      )
                    })}
                  </TableRow>
                  {item.parts?.map((part, index) => (
                    <TableRow key={index} className="hover:bg-transparent">
                      <TableCell className={cn("whitespace-normal pl-6 text-muted-foreground", wrap)}>
                        {part.label}
                      </TableCell>
                      <TableCell
                        colSpan={Math.max(columns.length - 1, 1)}
                        className={cn("whitespace-normal", wrap)}
                      >
                        {part.value}
                      </TableCell>
                    </TableRow>
                  ))}
                </Fragment>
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
export function RecordList<const Columns extends readonly RecordListColumn[]>({
  page,
  items,
  columns,
  empty,
  more,
}: {
  page: PageRegistryKey
  items: readonly RecordListItem<Columns>[]
  columns: Columns
  empty: string
  /** For `FindList`, whose rows are asked for a few at a time. Any other long list is cut here. */
  more?: { total: number; pending: boolean; onMore: () => void }
}) {
  const [shown, setShown] = useState(LIST_SHOWN)
  const entry = getPageEntry(page)
  if (!entry) {
    throw new InternalError("RecordList needs a registered page")
  }
  const design = recordListDesignOrThrow(entry.type, page)
  const findList = design.phone === "slim"
  const leadsNowhere = useLeadsNowhere()
  const listed = (more ? items : items.slice(0, shown)) as readonly DrawnItem[]

  if (process.env.NODE_ENV !== "production") {
    const opensSomething = listed.some(
      (item) => opens(item) || Boolean(item.replace),
    )
    if (findList && listed.some((item) => item.parts?.length)) {
      throw new InternalError("A Find list keeps every row the same size (LS-9)")
    }
    const hides = columns.some(
      (column) =>
        column.part === "hidden" || (findList && column.part === "action"),
    )
    if (hides && items.length > 0 && !opensSomething) {
      throw new InternalError(
        "RecordList can hide a detail only when the item opens something",
      )
    }
    if (
      design.phone === "cards" &&
      columns.some((column) => column.part === "hidden")
    ) {
      throw new InternalError("A card shows everything")
    }
  }

  // In a panel over a document, an item is only read (PN-9).
  const drawn = leadsNowhere ? listed.map((item) => ({ ...item, href: undefined })) : listed

  const phone =
    drawn.length === 0 ? (
      <EmptyLine>{empty}</EmptyLine>
    ) : design.phone === "slim" ? (
      <div className="overflow-hidden rounded-lg border">
        {drawn.map((item, index) => (
          <div key={item.key} className={index > 0 ? "border-t" : undefined}>
            {item.replace ? (
              item.replace
            ) : (
              <SlimRow item={item} columns={columns} />
            )}
          </div>
        ))}
      </div>
    ) : (
      <RecordCardList>
        {drawn.map((item) => {
          if (item.replace) return <div key={item.key}>{item.replace}</div>
          const status = columns.find((column) => column.part === "status")
          const statusValue = status ? item.cells[status.id] : null
          const facts = factPieces(columns, item, true)
          return (
            <RecordCard
              key={item.key}
              name={phoneNameNode(columns, item)}
              facts={facts}
              status={!isEmpty(statusValue) ? drawValue(statusValue) : null}
              secondStatuses={extraStatusLines(columns, item)}
              problem={item.problem}
              href={item.href}
              onOpen={item.onOpen}
              action={actionNode(columns, item)}
              parts={item.parts}
            />
          )
        })}
      </RecordCardList>
    )

  const rest = (
    <ListMore
      shown={drawn.length}
      total={more?.total ?? items.length}
      pending={more?.pending}
      onMore={more?.onMore ?? (() => setShown((now) => now + LIST_SHOWN))}
    />
  )

  if (design.wide === "cards") {
    return (
      <div data-record-list="cards">
        {phone}
        {rest}
      </div>
    )
  }

  return (
    // A table needs 512 px of its own, so a narrow column keeps the phone's rows.
    <div className="@container min-w-0">
      <div className="@lg:hidden" data-record-list={design.phone}>
        {phone}
      </div>
      <div className="hidden overflow-x-auto @lg:block" data-record-list="table">
        <TableView items={drawn} columns={columns} empty={empty} />
      </div>
      {rest}
    </div>
  )
}
