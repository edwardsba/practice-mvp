import type { ReactNode } from "react"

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
          {smallWords || badge ? (
            <div className="flex items-start justify-between gap-3">
              {smallWords ? (
                <p className="text-sm text-muted-foreground">{smallWords}</p>
              ) : (
                <span />
              )}
              {badge ? <div className="shrink-0">{badge}</div> : null}
            </div>
          ) : null}
          <h1
            className={
              calendar
                ? "sr-only text-2xl font-semibold tracking-tight sm:not-sr-only"
                : "text-2xl font-semibold tracking-tight"
            }
          >
            {title}
          </h1>
          {summary && !plainTitle ? (
            <div className="mt-1 text-sm text-muted-foreground">{summary}</div>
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
