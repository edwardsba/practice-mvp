import type { ReactNode } from "react"

import { NameWithStatus } from "@/components/shared/details/name-with-status"
import { BackButton, RecordPageVisit } from "@/components/ui/back-button"
import {
  getPageEntry,
  type PageNavData,
  type PageRegistryKey,
} from "@/lib/navigation/page-registry"
import {
  hasBackArrow,
  isOverviewType,
  isPracticeListType,
} from "@/lib/navigation/page-types"

/**
 * One page header (PG-1). The page's type sets the layout.
 * Pages pass words, never a look.
 * On details:entity the chip describes the thing named in the title.
 * On every other label the chip describes the record named in the small words.
 */
export function PageHeader({
  page,
  data = {},
  identifyingSearchKeys,
  kicker,
  title,
  summary,
  badge,
  action,
}: {
  page: PageRegistryKey
  data?: PageNavData
  identifyingSearchKeys?: string[]
  kicker?: string
  title: string
  summary?: ReactNode
  badge?: ReactNode
  action?: ReactNode
}) {
  const entry = getPageEntry(page)
  const type = entry.type
  const showBack = hasBackArrow(type, { menuEntity: entry.menuEntity })
  const plainTitle = isOverviewType(type) || isPracticeListType(type)
  const smallWords = plainTitle ? undefined : kicker
  const calendar = type === "overview:calendar"
  const chipOnTitle = type === "details:entity"

  return (
    <div className="mb-6">
      {showBack ? (
        <BackButton
          page={page}
          data={data}
          identifyingSearchKeys={identifyingSearchKeys}
        />
      ) : (
        <RecordPageVisit
          page={page}
          data={data}
          identifyingSearchKeys={identifyingSearchKeys}
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          {smallWords || (badge && !chipOnTitle) ? (
            <NameWithStatus
              name={
                smallWords ? (
                  <p className="min-w-0 text-sm text-muted-foreground break-words [overflow-wrap:anywhere]">
                    {smallWords}
                  </p>
                ) : (
                  <span />
                )
              }
              status={chipOnTitle ? null : badge}
            />
          ) : null}
          {chipOnTitle ? (
            <NameWithStatus
              name={
                <h1
                  className={
                    calendar
                      ? "sr-only min-w-0 text-2xl font-semibold tracking-tight break-words [overflow-wrap:anywhere] sm:not-sr-only"
                      : "min-w-0 text-2xl font-semibold tracking-tight break-words [overflow-wrap:anywhere]"
                  }
                >
                  {title}
                </h1>
              }
              status={badge}
            />
          ) : (
            <h1
              className={
                calendar
                  ? "sr-only min-w-0 text-2xl font-semibold tracking-tight break-words [overflow-wrap:anywhere] sm:not-sr-only"
                  : "min-w-0 text-2xl font-semibold tracking-tight break-words [overflow-wrap:anywhere]"
              }
            >
              {title}
            </h1>
          )}
          {summary && !plainTitle ? (
            <div className="mt-1 min-w-0 text-sm text-muted-foreground break-words [overflow-wrap:anywhere]">
              {summary}
            </div>
          ) : null}
        </div>
        {action ? (
          <div
            className={
              calendar
                ? "hidden w-full sm:block sm:w-auto sm:shrink-0"
                : "w-full sm:w-auto sm:shrink-0 [&_a]:min-h-11 [&_button]:min-h-11 sm:[&_a]:min-h-8 sm:[&_button]:min-h-8 [&>*]:w-full sm:[&>*]:w-auto"
            }
          >
            {action}
          </div>
        ) : null}
      </div>
    </div>
  )
}
