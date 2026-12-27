"use client"

import { useId, useLayoutEffect, useState, useSyncExternalStore } from "react"

/**
 * One stack for side panels, confirm pop-ups and full-size views (PN-2, PN-5).
 * Only the top layer acts on Escape, Tab and a tap outside. Everything under
 * it is inert. A layer knows its place before its first draw.
 */

export type OverlayKind = "panel" | "popup" | "fullsize" | "menu"

export type OverlayLayer = {
  id: string
  kind: OverlayKind
  root: () => HTMLElement | null
  onEscape: () => void
  trapTab: boolean
}

const layers: OverlayLayer[] = []
const slots = new Map<string, { root: () => HTMLElement | null; onEscape: () => void }>()
const listeners = new Set<() => void>()
let listening = false

function emit() {
  for (const listener of listeners) listener()
  syncInert()
  syncListener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function focusables(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1)
}

function onKeyDown(event: KeyboardEvent) {
  const top = layers[layers.length - 1]
  if (!top) return
  if (event.key === "Escape") {
    event.preventDefault()
    event.stopPropagation()
    top.onEscape()
    return
  }
  if (event.key !== "Tab" || !top.trapTab) return
  const root = top.root()
  if (!root) return
  const items = focusables(root)
  if (items.length === 0) {
    event.preventDefault()
    root.focus()
    return
  }
  const firstItem = items[0]!
  const lastItem = items[items.length - 1]!
  if (event.shiftKey && document.activeElement === firstItem) {
    event.preventDefault()
    lastItem.focus()
  } else if (!event.shiftKey && document.activeElement === lastItem) {
    event.preventDefault()
    firstItem.focus()
  }
}

function syncListener() {
  if (typeof window === "undefined") return
  if (layers.length > 0 && !listening) {
    window.addEventListener("keydown", onKeyDown, true)
    listening = true
  } else if (layers.length === 0 && listening) {
    window.removeEventListener("keydown", onKeyDown, true)
    listening = false
  }
}

function syncInert() {
  if (typeof document === "undefined") return
  const topId = layers[layers.length - 1]?.id
  for (const layer of layers) {
    const root = layer.root()
    if (!root) continue
    if (topId && layer.id !== topId) root.setAttribute("inert", "")
    else root.removeAttribute("inert")
  }
}

export function registerOverlay(layer: OverlayLayer, notify = true) {
  const index = layers.findIndex((item) => item.id === layer.id)
  if (index >= 0) layers[index] = layer
  else layers.push(layer)
  if (notify) emit()
  else {
    syncInert()
    syncListener()
  }
}

export function unregisterOverlay(id: string) {
  const index = layers.findIndex((item) => item.id === id)
  if (index >= 0) layers.splice(index, 1)
  const root = typeof document === "undefined" ? null : document.querySelector(`[data-overlay-id="${id}"]`)
  root?.removeAttribute("inert")
  emit()
}

export function overlayIndex(id: string) {
  return layers.findIndex((item) => item.id === id)
}

export function overlayCount(kind?: OverlayKind) {
  if (!kind) return layers.length
  return layers.filter((item) => item.kind === kind).length
}

/** Register this layer for as long as it is mounted and active. Place is known on the first draw. */
export function useOverlayLayer(layer: Omit<OverlayLayer, "id"> & { active?: boolean }) {
  const id = useId()
  const active = layer.active !== false
  useLayoutEffect(() => {
    slots.set(id, { root: layer.root, onEscape: layer.onEscape })
  })

  useState(() => {
    if (typeof window === "undefined" || !active) return 0
    slots.set(id, { root: layer.root, onEscape: layer.onEscape })
    registerOverlay(
      {
        id,
        kind: layer.kind,
        root: () => slots.get(id)?.root() ?? null,
        onEscape: () => slots.get(id)?.onEscape(),
        trapTab: layer.trapTab,
      },
      false,
    )
    return 1
  })

  useLayoutEffect(() => {
    if (!active) {
      slots.delete(id)
      unregisterOverlay(id)
      return
    }
    slots.set(id, { root: layer.root, onEscape: layer.onEscape })
    registerOverlay({
      id,
      kind: layer.kind,
      root: () => slots.get(id)?.root() ?? null,
      onEscape: () => slots.get(id)?.onEscape(),
      trapTab: layer.trapTab,
    })
    syncInert()
    return () => {
      slots.delete(id)
      unregisterOverlay(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers stay current through slots
  }, [active, id])

  const index = useSyncExternalStore(
    subscribe,
    () => overlayIndex(id),
    () => -1,
  )
  const panelsBefore = useSyncExternalStore(
    subscribe,
    () => {
      const at = overlayIndex(id)
      if (at < 0) return 0
      return layers.slice(0, at).filter((item) => item.kind === "panel").length
    },
    () => 0,
  )

  return { id, index, panelsBefore }
}
