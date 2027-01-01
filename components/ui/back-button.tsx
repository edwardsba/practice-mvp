"use client"

import { Link } from "@/components/shared/page-link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  Suspense,
  startTransition,
  useEffect,
  useState,
} from "react"

import { backButtonLook } from "@/lib/ui/button-look"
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
        <Link href={defaultParent.href} className={backButtonLook}>
          {defaultParent.label}
        </Link>
      }
    >
      <BackButtonInner
        page={page}
        data={data}
        defaultParent={defaultParent}
        identifyingSearchKeys={identifyingSearchKeys}
      />
    </Suspense>
  )
}

function BackButtonInner({
  page,
  data,
  defaultParent,
  identifyingSearchKeys,
}: {
  page: PageRegistryKey
  data: PageNavData
  defaultParent: NavTarget
  identifyingSearchKeys?: string[]
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [target, setTarget] = useState<NavTarget>(defaultParent)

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

  return (
    <Link href={target.href} className={backButtonLook} data-back-arrow="">
      {target.label}
    </Link>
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
