"use client"

import { useLayoutEffect, useRef } from "react"

/** For a box that is as tall as its words, so it never scrolls inside itself. The page stays where it is. */
export function useGrowing(words: string | undefined, on = true) {
  const box = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !on) return
    const top = window.scrollY
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
    if (window.scrollY !== top) window.scrollTo({ top })
  }, [words, on])
  return box
}
