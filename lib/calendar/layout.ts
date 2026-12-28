/**
 * DT-9: where every appointment goes in the calendar's Day and Week grids, on
 * a phone and a computer. Nothing loaded for the days on screen is left out:
 * each appointment is drawn, or counted in the "+N" on one that is drawn.
 */

import type { CalendarAppointment } from "@/lib/appointments/load"
import { parseTimeStringToMinutes } from "@/lib/calendar/time-slots"

/** One row of the grid is 48 px tall: an hour on a phone, the practitioner's interval on a computer. */
export const CALENDAR_ROW_HEIGHT_PX = 48
/** The space kept around each block, on every side. */
export const CALENDAR_BLOCK_GAP_PX = 2
/** A very short appointment is still this tall, unless the next block in its lane starts sooner. */
export const CALENDAR_MIN_BLOCK_HEIGHT_PX = 24

const DAY_MINUTES = 24 * 60

/**
 * `side-by-side`: appointments at the same time share the column's width
 * (Day view on any screen, Week view on a computer).
 * `one-with-count`: the column is too narrow, so one is drawn with "+N"
 * (Week view on a phone).
 */
export type CalendarOverlap = "side-by-side" | "one-with-count"

export type PlacedAppointment = {
  appointment: CalendarAppointment
  topPx: number
  heightPx: number
  /** Share of the day column's width, from its left edge: 0 to 1. */
  left: number
  width: number
  /** Appointments at the same time that this block stands for (phone week only). */
  hidden: CalendarAppointment[]
}

export type CalendarDayLayout = {
  date: string
  placed: PlacedAppointment[]
}

export type CalendarGridRow = {
  /** Start of the row, as `HH:mm`. */
  time: string
  /** 48 px, except a last row cut short at midnight. */
  heightPx: number
}

export type CalendarGridLayout = {
  /** No row starts at or after midnight, and the grid ends there at the latest. */
  rows: CalendarGridRow[]
  rowMinutes: number
  startMinutes: number
  heightPx: number
  days: CalendarDayLayout[]
}

type Span = { appointment: CalendarAppointment; start: number; end: number }

function isCancelled(appointment: CalendarAppointment): boolean {
  return appointment.status === "cancelled"
}

/** 9:00 to 9:30 and 9:30 to 10:00 don't overlap. */
function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end
}

function spanOf(appointment: CalendarAppointment): Span {
  const start = parseTimeStringToMinutes(appointment.appointmentTime)
  const length = Math.max(1, Number(appointment.durationMinutes) || 0)
  return { appointment, start, end: start + length }
}

/** Booked before cancelled, then by start time, then the longer one first. */
function byPriority(a: Span, b: Span): number {
  const cancelled = Number(isCancelled(a.appointment)) - Number(isCancelled(b.appointment))
  if (cancelled !== 0) return cancelled
  if (a.start !== b.start) return a.start - b.start
  if (a.end !== b.end) return b.end - a.end
  return a.appointment.appointmentId.localeCompare(b.appointment.appointmentId)
}

/** Groups of appointments joined by overlapping times. */
function clustersOf(spans: Span[]): Span[][] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || a.end - b.end)
  const clusters: Span[][] = []
  let current: Span[] = []
  let currentEnd = -1
  for (const span of sorted) {
    if (current.length > 0 && span.start >= currentEnd) {
      clusters.push(current)
      current = []
    }
    current.push(span)
    currentEnd = current.length === 1 ? span.end : Math.max(currentEnd, span.end)
  }
  if (current.length > 0) clusters.push(current)
  return clusters
}

/** First free lane for each appointment, taken in priority order, so booked ones get the left lanes. */
function lanesOf(cluster: Span[]): Map<Span, number> {
  const lanes: Span[][] = []
  const laneOf = new Map<Span, number>()
  for (const span of [...cluster].sort(byPriority)) {
    let lane = lanes.findIndex((taken) => taken.every((other) => !overlaps(other, span)))
    if (lane === -1) {
      lane = lanes.length
      lanes.push([])
    }
    lanes[lane].push(span)
    laneOf.set(span, lane)
  }
  return laneOf
}

/** In the phone week, one drawn per time; a cancelled one is drawn only where no booked one overlaps it. */
function shownWithCounts(cluster: Span[]): Map<Span, Span[]> {
  const shown = new Map<Span, Span[]>()
  const hidden: Span[] = []
  for (const span of [...cluster].sort(byPriority)) {
    const clashes = [...shown.keys()].some((other) => overlaps(other, span))
    const bookedClash =
      isCancelled(span.appointment) &&
      cluster.some((other) => !isCancelled(other.appointment) && overlaps(other, span))
    if (clashes || bookedClash) hidden.push(span)
    else shown.set(span, [])
  }
  const drawn = [...shown.keys()]
  for (const span of hidden) {
    const host =
      drawn.find((other) => overlaps(other, span)) ??
      [...drawn].sort((a, b) => Math.abs(a.start - span.start) - Math.abs(b.start - span.start))[0]
    shown.get(host)!.push(span)
  }
  return shown
}

function sameLane(a: PlacedAppointment, b: PlacedAppointment): boolean {
  return a !== b && a.left < b.left + b.width - 1e-9 && b.left < a.left + a.width - 1e-9
}

/**
 * Blocks in one lane never share time, so their true boxes never cover each
 * other. Each block is made at least 24 px tall where there is room: first
 * downwards, then by moving its top up and shortening the block above. A block
 * squeezed at the bottom of the grid (11:55 pm) is moved up. Nothing leaves
 * the grid and every block keeps some height.
 */
function fitBlocks(placed: PlacedAppointment[], gridHeightPx: number): void {
  const gap = CALENDAR_BLOCK_GAP_PX
  const gridBottom = gridHeightPx - gap
  const below = (block: PlacedAppointment) =>
    Math.min(gridBottom, ...placed.filter((other) => sameLane(block, other) && other.topPx > block.topPx).map((other) => other.topPx - gap * 2))

  for (const block of [...placed].sort((a, b) => a.topPx - b.topPx)) {
    const room = below(block) - block.topPx
    block.heightPx = Math.min(Math.max(block.heightPx, CALENDAR_MIN_BLOCK_HEIGHT_PX), room)
  }

  for (const block of [...placed].sort((a, b) => b.topPx - a.topPx)) {
    const limit = below(block)
    if (limit - block.topPx >= CALENDAR_MIN_BLOCK_HEIGHT_PX) continue
    const above = placed.filter((other) => sameLane(block, other) && other.topPx < block.topPx)
    let top = block.topPx
    for (const floor of [(other: PlacedAppointment) => Math.min(other.heightPx, CALENDAR_MIN_BLOCK_HEIGHT_PX), () => 1]) {
      const highest = Math.max(gap, ...above.map((other) => other.topPx + floor(other) + gap * 2))
      top = Math.min(block.topPx, Math.max(highest, limit - CALENDAR_MIN_BLOCK_HEIGHT_PX))
      if (limit - top >= CALENDAR_MIN_BLOCK_HEIGHT_PX) break
    }
    block.topPx = top
    block.heightPx = limit - top
    for (const other of above) other.heightPx = Math.min(other.heightPx, top - gap * 2 - other.topPx)
  }
}

function floorHour(minutes: number): number {
  return Math.floor(minutes / 60) * 60
}

function ceilHour(minutes: number): number {
  return Math.ceil(minutes / 60) * 60
}

function clock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
}

/**
 * The grid for Day or Week. Rows start at the practitioner's start time and
 * run to their end time, as before. The grid grows by whole hours to take in
 * the earliest and latest appointment on the days shown.
 */
export function layoutCalendarGrid(input: {
  days: string[]
  appointments: CalendarAppointment[]
  startTime: string
  endTime: string
  rowMinutes: number
  overlap: CalendarOverlap
}): CalendarGridLayout {
  const { days, rowMinutes, overlap } = input
  const shownDays = new Set(days)
  const spans = input.appointments
    .filter((appointment) => shownDays.has(appointment.appointmentDate))
    .map(spanOf)

  const settingsStart = parseTimeStringToMinutes(input.startTime)
  const settingsEnd = Math.max(settingsStart, parseTimeStringToMinutes(input.endTime))
  const settingsBottom =
    settingsStart + (Math.floor((settingsEnd - settingsStart) / rowMinutes) + 1) * rowMinutes
  const earliest = Math.min(settingsStart, ...spans.map((span) => span.start))
  const latest = Math.max(0, ...spans.map((span) => span.end))
  const startMinutes = earliest < settingsStart ? floorHour(earliest) : settingsStart
  const bottom =
    latest > settingsBottom ? Math.max(settingsBottom, Math.min(DAY_MINUTES, ceilHour(latest))) : settingsBottom

  const rowStarts: number[] = []
  for (let minutes = startMinutes; minutes < Math.min(bottom, DAY_MINUTES); minutes += rowMinutes) {
    rowStarts.push(minutes)
  }
  const gridEnd = Math.min(startMinutes + rowStarts.length * rowMinutes, DAY_MINUTES)
  const pxPerMinute = CALENDAR_ROW_HEIGHT_PX / rowMinutes
  const rows = rowStarts.map((minutes) => ({
    time: clock(minutes),
    heightPx: (Math.min(minutes + rowMinutes, gridEnd) - minutes) * pxPerMinute,
  }))
  const heightPx = (gridEnd - startMinutes) * pxPerMinute

  const topOf = (span: Span) => (span.start - startMinutes) * pxPerMinute + CALENDAR_BLOCK_GAP_PX
  const fullHeightOf = (span: Span) =>
    (Math.min(span.end, gridEnd) - span.start) * pxPerMinute - CALENDAR_BLOCK_GAP_PX * 2

  const layoutDays = days.map((date) => {
    const daySpans = spans.filter((span) => span.appointment.appointmentDate === date)
    const placed: PlacedAppointment[] = []
    for (const cluster of clustersOf(daySpans)) {
      if (overlap === "one-with-count") {
        for (const [span, hidden] of shownWithCounts(cluster)) {
          placed.push({
            appointment: span.appointment,
            topPx: topOf(span),
            heightPx: fullHeightOf(span),
            left: 0,
            width: 1,
            hidden: hidden.sort(byPriority).map((other) => other.appointment),
          })
        }
        continue
      }
      const laneOf = lanesOf(cluster)
      const laneCount = Math.max(...laneOf.values()) + 1
      for (const span of cluster) {
        placed.push({
          appointment: span.appointment,
          topPx: topOf(span),
          heightPx: fullHeightOf(span),
          left: laneOf.get(span)! / laneCount,
          width: 1 / laneCount,
          hidden: [],
        })
      }
    }

    fitBlocks(placed, heightPx)
    placed.sort((a, b) => a.topPx - b.topPx || a.left - b.left)
    return { date, placed }
  })

  return { rows, rowMinutes, startMinutes, heightPx, days: layoutDays }
}
