"use client"

import type { ComponentProps } from "react"
import NextLink from "next/link"
import { usePathname } from "next/navigation"

import { opensOverThisPage } from "@/lib/navigation/panel-url"

/**
 * Every link in the app. One that opens a side panel leaves the page under it where it is;
 * any other opens its page at the top (PN-2).
 */
export function Link(props: ComponentProps<typeof NextLink>) {
  const pathname = usePathname()
  const stays = typeof props.href === "string" && opensOverThisPage(props.href, pathname)
  return <NextLink {...props} {...(stays ? { scroll: false } : null)} />
}
