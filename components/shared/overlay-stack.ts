"use client"

import { useId, useLayoutEffect, useSyncExternalStore } from "react"

/**
 * One stack for side panels, confirm pop-ups, full-size views and menus (PN-2, PN-5).
 * Only the top layer acts on Escape, Tab and a tap outside. Everything under
 * it is inert. Registration happens in a layout effect only.
 */

export type OverlayKind = "panel" | "popup" | "fullsize" | "menu"

export type OverlayLayer = {
  id: string
  kind: OverlayKind
  root: () => HTMLElement | null
  onEscape: () => void
  trapTab: boolean
  /** Where focus goes when this layer closes. Without it, the element that had focus before the layer was drawn. */
  returnFocus?: () => HTMLElement | null
}

type Slot = Pick<OverlayLayer, "root" | "onEscape" | "returnFocus">

const layers: OverlayLayer[] = []
const slots = new Map<string, Slot>()
const focusBefore = new Map<string, HTMLElement | null>()
const listeners = new Set<() => void>()
let listening = false

/**
 * What has focus now, and what had it immediately before. A layer that takes
 * focus while it is being drawn (before it registers) finds what opened it one
 * step back, and only one: when focus had been let go first, there's nothing.
 */
let focusNow: HTMLElement | null = null
let focusJustBefore: HTMLElement | null = null

function focusMoved(event: FocusEvent) {
  const target = event.target
  if (!(target instanceof HTMLElement) || target === focusNow) return
  focusJustBefore = focusNow
  focusNow = target
}

function focusLetGo(event: FocusEvent) {
  // Focus going straight to another element is a move, seen by focusin.
  if (event.relatedTarget) return
  if (event.target === focusNow) focusNow = null
}

if (typeof document !== "undefined") {
  document.addEventListener("focusin", focusMoved, true)
  document.addEventListener("focusout", focusLetGo, true)
}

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

const inerted = new Set<HTMLElement>()

function clearInert() {
  for (const node of inerted) node.removeAttribute("inert")
  inerted.clear()
}

/** Keep a nested layer usable when it is drawn inside the layer under it. */
function inertAround(container: HTMLElement, keep: HTMLElement) {
  for (const child of Array.from(container.children)) {
    if (!(child instanceof HTMLElement)) continue
    if (child === keep) continue
    if (child.contains(keep)) {
      inertAround(child, keep)
      continue
    }
    child.setAttribute("inert", "")
    inerted.add(child)
  }
}

function syncInert() {
  if (typeof document === "undefined") return
  clearInert()
  const top = layers[layers.length - 1]
  const topRoot = top?.root() ?? null
  for (const layer of layers) layer.root()?.removeAttribute("inert")
  if (!top || !topRoot) return
  for (const layer of layers) {
    if (layer.id === top.id) continue
    const root = layer.root()
    if (!root) continue
    if (root.contains(topRoot)) inertAround(root, topRoot)
    else {
      root.setAttribute("inert", "")
      inerted.add(root)
    }
  }
}

function usableFocus(saved: HTMLElement | null) {
  if (!saved || !saved.isConnected || typeof saved.focus !== "function") return false
  if (saved === document.body || saved === document.documentElement) return false
  return true
}

function layerDialog(root: HTMLElement) {
  return root.matches('[role="dialog"]') ? root : (root.querySelector<HTMLElement>('[role="dialog"]') ?? root)
}

function focusTopLayer() {
  const top = layers[layers.length - 1]
  const root = top?.root()
  if (!root) return
  const scope = layerDialog(root)
  const first = focusables(scope)[0]
  ;(first ?? scope).focus({ preventScroll: true })
}

function keepFocusInOpenLayer(saved: HTMLElement | null) {
  const active = document.activeElement as HTMLElement | null
  if (usableFocus(saved) && !usableFocus(active)) {
    saved!.focus({ preventScroll: true })
    if (document.activeElement === saved) return
  }
  if (layers.length === 0) return
  const now = document.activeElement as HTMLElement | null
  if (usableFocus(now)) {
    const top = layers[layers.length - 1]?.root()
    if (top && (top === now || top.contains(now))) return
  }
  if (usableFocus(saved)) {
    saved!.focus({ preventScroll: true })
    if (document.activeElement === saved) return
  }
  focusTopLayer()
}

/**
 * What had focus when this layer was drawn. If the layer took focus while it
 * was being drawn, what had it immediately before. If nothing had focus, nothing:
 * closing the layer never moves focus to something the person had already left.
 */
function focusBeforeLayer(layer: OverlayLayer) {
  const root = layer.root()
  const active = document.activeElement as HTMLElement | null
  if (!usableFocus(active)) return null
  if (!root?.contains(active)) return active
  if (active !== focusNow) return null
  return usableFocus(focusJustBefore) && !root.contains(focusJustBefore) ? focusJustBefore : null
}

export function registerOverlay(layer: OverlayLayer) {
  const index = layers.findIndex((item) => item.id === layer.id)
  if (index >= 0) layers[index] = layer
  else {
    if (typeof document !== "undefined") focusBefore.set(layer.id, focusBeforeLayer(layer))
    layers.push(layer)
  }
  emit()
}

export function unregisterOverlay(id: string) {
  const index = layers.findIndex((item) => item.id === id)
  if (index < 0 && !focusBefore.has(id)) return
  const layer = index >= 0 ? layers[index] : null
  if (index >= 0) layers.splice(index, 1)
  layer?.root()?.removeAttribute("inert")
  const named = layer?.returnFocus?.() ?? null
  const saved = usableFocus(named) ? named : (focusBefore.get(id) ?? null)
  focusBefore.delete(id)
  emit()
  if (typeof document !== "undefined") {
    // Only now are the layers under it usable (not inert), so focus can land there.
    queueMicrotask(() => keepFocusInOpenLayer(saved))
  }
}

export function overlayIndex(id: string) {
  return layers.findIndex((item) => item.id === id)
}

export function overlayCount(kind?: OverlayKind) {
  if (!kind) return layers.length
  return layers.filter((item) => item.kind === kind).length
}

/** Register this layer for as long as it is mounted and active. Layout effect only. */
export function useOverlayLayer(layer: Omit<OverlayLayer, "id"> & { active?: boolean }) {
  const id = useId()
  const active = layer.active !== false

  useLayoutEffect(() => {
    slots.set(id, { root: layer.root, onEscape: layer.onEscape, returnFocus: layer.returnFocus })
  })

  useLayoutEffect(() => {
    if (!active) {
      unregisterOverlay(id)
      slots.delete(id)
      return
    }
    slots.set(id, { root: layer.root, onEscape: layer.onEscape, returnFocus: layer.returnFocus })
    registerOverlay({
      id,
      kind: layer.kind,
      root: () => slots.get(id)?.root() ?? null,
      onEscape: () => slots.get(id)?.onEscape(),
      trapTab: layer.trapTab,
      returnFocus: () => slots.get(id)?.returnFocus?.() ?? null,
    })
    syncInert()
    return () => {
      unregisterOverlay(id)
      slots.delete(id)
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
      if (at < 0) return layers.filter((item) => item.kind === "panel").length
      return layers.slice(0, at).filter((item) => item.kind === "panel").length
    },
    () => 0,
  )

  return { id, index, panelsBefore }
}
