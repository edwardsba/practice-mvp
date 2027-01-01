"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"

import { SearchField } from "@/components/shared/fields"
import { ActionWithMessage } from "@/components/shared/messages"
import { FilterRow } from "@/components/shared/record-list/filter-row"
import { RecordList } from "@/components/shared/record-list/record-list"
import { searchFindList } from "@/lib/lists/actions"
import type { FoundList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"
import { couldNot, emptyList, noneMatch } from "@/lib/ui/message-words"
import { messageForUser } from "@/lib/ui/user-message"

/** Long enough to finish a word. */
const TYPING_MS = 250

/**
 * LS-7: a practice list people look things up in, with one search, one filter row and
 * "Show more". `first` is the first rows, loaded with the page. The list itself is an
 * entry in `lib/lists/find-lists.ts`.
 */
export function FindList({ first }: { first: FoundList | null }) {
  const pathname = usePathname()
  const params = useSearchParams()
  const [search, setSearch] = useState("")
  const [count, setCount] = useState(LIST_SHOWN)
  const [found, setFound] = useState<{ list: FoundList; from: FoundList; search: string } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(0)

  const typed = search.trim()
  const asIs = typed === "" && count === LIST_SHOWN

  // Asked again when the page brings new first rows: a filter, or something saved in the panel over it.
  useEffect(() => {
    const turn = ++latest.current
    if (asIs || !first) return
    const timer = setTimeout(async () => {
      setPending(true)
      try {
        const list = await searchFindList(first.name, {
          filter: first.filter,
          clientId: first.clientId,
          search: typed,
          count,
        })
        if (turn !== latest.current || !list) return
        setFound({ list, from: first, search: typed })
        setError(null)
      } catch (caught) {
        if (turn === latest.current) setError(messageForUser(caught, couldNot("load", "the list")))
      } finally {
        if (turn === latest.current) setPending(false)
      }
    }, TYPING_MS)
    return () => clearTimeout(timer)
  }, [asIs, count, first, typed])

  if (!first) return null
  // Until an answer comes, what is there stays, unless it belongs to another filter.
  const list = !asIs && found && found.from.filter === first.filter ? found.list : first
  const { page, things, filters, searchWords, columns } = first

  function hrefOf(value: string) {
    const next = new URLSearchParams(params.toString())
    if (value === filters?.[0]?.value) next.delete("filter")
    else next.set("filter", value)
    const query = next.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  return (
    <div className="space-y-4">
      <ActionWithMessage
        error={asIs ? null : error}
        control={searchWords ? (
          <SearchField
            id="list_search"
            label={searchWords}
            placeholder={searchWords}
            value={search}
            onChange={(next) => {
              setSearch(next)
              setCount(LIST_SHOWN)
            }}
          />
        ) : null}
      />
      {filters ? <FilterRow label={`Which ${things}`} options={filters} value={first.filter} hrefOf={hrefOf} /> : null}
      <div aria-busy={pending || undefined}>
        <RecordList
          page={page}
          columns={columns}
          items={list.items}
          empty={
            typed || first.filter !== (filters?.[0]?.value ?? "")
              ? noneMatch(things)
              : emptyList(things)
          }
          more={{ total: list.total, pending, onMore: () => setCount((now) => now + LIST_SHOWN) }}
        />
      </div>
    </div>
  )
}
