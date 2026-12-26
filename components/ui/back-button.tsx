"use client"

import Link from "next/link"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import {
  Suspense,
  startTransition,
  useEffect,
  useState,
  type MouseEvent,
} from "react"

import { Button } from "@/components/ui/button"
import {
  ConfirmDialog,
  discardChangesCopy,
} from "@/components/ui/confirm-dialog"
import {
  getDefaultParent,
  getOwnLabel,
  getPageEntry,
  type PageNavData,
  type PageRegistryKey,
  type NavTarget,
} from "@/lib/navigation/page-registry"
import { hasBackArrow } from "@/lib/navigation/page-types"
import {
  browserMemoryStore,
  buildMountInput,
  mountPage,
  normalizePageHref,
  resolveBackTarget,
} from "@/lib/navigation/parent-memory"

export type BackButtonProps = {
  page: PageRegistryKey
  data?: PageNavData
  /** When set, Back asks "Discard changes?" first if true (NV-4, PN-4). */
  isDirty?: boolean
  /** Custom dialog title (defaults to "Discard changes?"). */
  discardTitle?: string
  /** Custom sentence for the discard dialog (defaults to generic copy). */
  discardDescription?: string
  /** Identifying query keys to keep on the page href (e.g. clientId). */
  identifyingSearchKeys?: string[]
}

function pageHrefFromLocation(
  pathname: string,
  searchParams: URLSearchParams | null,
  identifyingSearchKeys: string[] | undefined
): string {
  if (!identifyingSearchKeys?.length || !searchParams) {
    return normalizePageHref(pathname)
  }
  const params = new URLSearchParams()
  for (const key of identifyingSearchKeys) {
    const value = searchParams.get(key)
    if (value) params.set(key, value)
  }
  const qs = params.toString()
  return normalizePageHref(qs ? `${pathname}?${qs}` : pathname)
}

export function BackButton({
  page,
  data = {},
  isDirty = false,
  discardTitle,
  discardDescription,
  identifyingSearchKeys,
}: BackButtonProps) {
  const entry = getPageEntry(page)
  if (!hasBackArrow(entry.type, { menuEntity: entry.menuEntity })) {
    return null
  }

  const defaultParent = getDefaultParent(page, data)
  if (!defaultParent) return null

  return (
    <Suspense
      fallback={
        <Button variant="ghost" size="sm" className="mb-1 -ml-2 min-h-11 max-w-full min-w-0" asChild>
          <Link href={defaultParent.href} className="min-w-0 break-words [overflow-wrap:anywhere]">
            {defaultParent.label}
          </Link>
        </Button>
      }
    >
      <BackButtonInner
        page={page}
        data={data}
        defaultParent={defaultParent}
        isDirty={isDirty}
        discardTitle={discardTitle}
        discardDescription={discardDescription}
        identifyingSearchKeys={identifyingSearchKeys}
      />
    </Suspense>
  )
}

function BackButtonInner({
  page,
  data,
  defaultParent,
  isDirty,
  discardTitle,
  discardDescription,
  identifyingSearchKeys,
}: {
  page: PageRegistryKey
  data: PageNavData
  defaultParent: NavTarget
  isDirty: boolean
  discardTitle?: string
  discardDescription?: string
  identifyingSearchKeys?: string[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [target, setTarget] = useState<NavTarget>(defaultParent)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)

  const dataKey = JSON.stringify(data)
  const defaultKey = `${defaultParent.href}|${defaultParent.label}`

  useEffect(() => {
    const store = browserMemoryStore()
    if (!store) return
    const href = pageHrefFromLocation(
      pathname,
      searchParams,
      identifyingSearchKeys
    )
    const input = buildMountInput(page, href, data)
    input.ownLabel = getOwnLabel(page, data)
    mountPage(store, input)
    const resolved = resolveBackTarget(store, href, defaultParent) ?? defaultParent
    startTransition(() => {
      setTarget(resolved)
    })
    // dataKey / defaultKey stand in for data and defaultParent identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional stable deps
  }, [page, dataKey, defaultKey, pathname, searchParams, identifyingSearchKeys])

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!isDirty) return
    event.preventDefault()
    setPendingHref(target.href)
    setDiscardOpen(true)
  }

  const copy = discardChangesCopy()

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-1 -ml-2 min-h-11 max-w-full min-w-0" asChild>
        <Link
          href={target.href}
          onClick={onClick}
          className="min-w-0 break-words [overflow-wrap:anywhere]"
        >
          {target.label}
        </Link>
      </Button>
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={(next) => {
          setDiscardOpen(next)
          if (!next) setPendingHref(null)
        }}
        title={discardTitle ?? copy.title}
        description={discardDescription ?? copy.description}
        confirmLabel={copy.confirmLabel}
        onConfirm={() => {
          const href = pendingHref ?? target.href
          setPendingHref(null)
          router.push(href)
        }}
      />
    </>
  )
}

/** Record this page in tab memory without rendering a back button (Home / Main lists). */
export function RecordPageVisit({
  page,
  data = {},
  identifyingSearchKeys,
}: {
  page: PageRegistryKey
  data?: PageNavData
  identifyingSearchKeys?: string[]
}) {
  return (
    <Suspense fallback={null}>
      <RecordPageVisitInner
        page={page}
        data={data}
        identifyingSearchKeys={identifyingSearchKeys}
      />
    </Suspense>
  )
}

function RecordPageVisitInner({
  page,
  data,
  identifyingSearchKeys,
}: {
  page: PageRegistryKey
  data: PageNavData
  identifyingSearchKeys?: string[]
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const dataKey = JSON.stringify(data)

  useEffect(() => {
    const store = browserMemoryStore()
    if (!store) return
    const href = pageHrefFromLocation(
      pathname,
      searchParams,
      identifyingSearchKeys
    )
    mountPage(store, buildMountInput(page, href, data))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional stable deps
  }, [page, dataKey, pathname, searchParams, identifyingSearchKeys])

  return null
}
