/**
 * DT-9: layoutCalendarGrid around midnight, and on 2,000 random days from a
 * fixed seed. Every appointment is drawn or counted once, no block covers
 * another in its lane or leaves the grid, and no row starts at midnight.
 */

import assert from "node:assert/strict"

import type { CalendarAppointment } from "@/lib/appointments/load"
import {
  CALENDAR_MIN_BLOCK_HEIGHT_PX,
  layoutCalendarGrid,
  type CalendarGridLayout,
  type CalendarOverlap,
} from "@/lib/calendar/layout"
import { parseTimeStringToMinutes } from "@/lib/calendar/time-slots"

const DAY = "2027-02-15"

let nextId = 0
function appointment(minutes: number, length: number, status = "scheduled"): CalendarAppointment {
  nextId += 1
  const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`
  return {
    appointmentId: `appt-${nextId}`,
    clientId: `client-${nextId}`,
    appointmentDate: DAY,
    appointmentTime: time,
    durationMinutes: length,
    clientFirstName: `Sample${nextId}`,
    clientPreferredName: null,
    clientLastName: "Person",
    location: null,
    mode: "online",
    practiceName: "Sample Practice",
    practiceAddress: null,
    practiceLocationNickname: null,
    preSessionBatterySentAt: null,
    psqBatteryStatus: null,
    status,
  }
}

function layout(
  appointments: CalendarAppointment[],
  hours: [string, string],
  rowMinutes: number,
  overlap: CalendarOverlap
): CalendarGridLayout {
  return layoutCalendarGrid({ days: [DAY], appointments, startTime: hours[0], endTime: hours[1], rowMinutes, overlap })
}

const overlapsInTime = (a: CalendarAppointment, b: CalendarAppointment) => {
  const aStart = parseTimeStringToMinutes(a.appointmentTime)
  const bStart = parseTimeStringToMinutes(b.appointmentTime)
  return aStart < bStart + b.durationMinutes && bStart < aStart + a.durationMinutes
}

/** Every rule the random days check. Returns the faults found. */
function faultsIn(grid: CalendarGridLayout, given: CalendarAppointment[]): string[] {
  const faults: string[] = []
  const placed = grid.days[0]!.placed
  const seen = [...placed.map((block) => block.appointment.appointmentId), ...placed.flatMap((block) => block.hidden.map((item) => item.appointmentId))]
  if (seen.length !== given.length || new Set(seen).size !== seen.length) faults.push("not every appointment drawn or counted exactly once")
  for (const item of given) if (!seen.includes(item.appointmentId)) faults.push(`${item.appointmentId} left out`)

  for (const row of grid.rows) {
    if (parseTimeStringToMinutes(row.time) >= 24 * 60 || row.time >= "24:00") faults.push(`a row starts at ${row.time}`)
    if (!(row.heightPx > 0)) faults.push(`row ${row.time} has no height`)
  }
  const rowsHeight = grid.rows.reduce((sum, row) => sum + row.heightPx, 0)
  if (Math.abs(rowsHeight - grid.heightPx) > 1e-6) faults.push("rows don't add up to the grid")
  if (grid.startMinutes + (grid.heightPx * grid.rowMinutes) / 48 > 24 * 60 + 1e-6) faults.push("the grid runs past midnight")

  for (const block of placed) {
    const id = block.appointment.appointmentId
    if (!(block.heightPx > 0)) faults.push(`${id} has height ${block.heightPx}`)
    if (block.topPx < -1e-9 || block.topPx + block.heightPx > grid.heightPx + 1e-9) faults.push(`${id} leaves the grid`)
    for (const other of placed) {
      if (other === block) continue
      const across = block.left < other.left + other.width - 1e-9 && other.left < block.left + block.width - 1e-9
      const down = block.topPx < other.topPx + other.heightPx - 1e-9 && other.topPx < block.topPx + block.heightPx - 1e-9
      if (across && down) faults.push(`${id} covers ${other.appointment.appointmentId}`)
    }
  }
  const hiddenBooked = placed.flatMap((block) => block.hidden).filter((item) => item.status !== "cancelled")
  for (const block of placed) {
    if (block.appointment.status !== "cancelled") continue
    for (const booked of hiddenBooked) {
      if (overlapsInTime(block.appointment, booked)) faults.push(`cancelled ${block.appointment.appointmentId} drawn over hidden booked ${booked.appointmentId}`)
    }
  }
  return faults
}

// Calendar hours 8:30 am to 11:59 pm with an early appointment: no 24:00 row.
{
  const given = [appointment(6 * 60 + 30, 50)]
  for (const rowMinutes of [15, 20, 30, 45, 60]) {
    const grid = layout(given, ["08:30:00", "23:59:00"], rowMinutes, "side-by-side")
    assert.deepEqual(faultsIn(grid, given), [], `early appointment, ${rowMinutes}-minute rows`)
    assert.equal(grid.rows[0]!.time, "06:00", "the grid starts at 6:00")
    assert.ok(grid.rows.every((row) => row.time < "24:00"), `no row at midnight with ${rowMinutes}-minute rows`)
    assert.equal(grid.startMinutes + (grid.heightPx * rowMinutes) / 48, 24 * 60, "the grid ends at midnight")
  }
  console.log("ok — hours to 11:59 pm with an early appointment: no row at midnight")
}

// A 50-minute appointment at 11:55 pm, the last thing on the grid, alone and after another.
for (const overlap of ["side-by-side", "one-with-count"] as const) {
  for (const rowMinutes of [15, 20, 30, 45, 60]) {
    const late = appointment(23 * 60 + 55, 50)
    const before = appointment(23 * 60, 55)
    for (const given of [[late], [before, late]]) {
      const grid = layout(given, ["08:00:00", "20:00:00"], rowMinutes, overlap)
      assert.deepEqual(faultsIn(grid, given), [], `11:55 pm, ${rowMinutes}-minute rows, ${overlap}`)
      const block = grid.days[0]!.placed.find((item) => item.appointment === late)!
      assert.ok(block.heightPx >= CALENDAR_MIN_BLOCK_HEIGHT_PX, `11:55 pm is at least 24 px tall (${block.heightPx}), ${rowMinutes}-minute rows`)
      assert.ok(block.topPx + block.heightPx <= grid.heightPx, "inside the grid")
    }
  }
}
console.log("ok — 50 minutes at 11:55 pm is drawn at least 24 px tall, inside the grid")

// 2,000 random days from a fixed seed.
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const random = seeded(20261228)
const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)]!
const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1))

const counts = new Set<number>()
const rowKinds = new Set<number>()
const overlapKinds = new Set<string>()
const failures: string[] = []
const DAYS = 2000
for (let day = 0; day < DAYS; day += 1) {
  const count = between(0, 8)
  counts.add(count)
  const given = Array.from({ length: count }, () =>
    appointment(between(0, 287) * 5, between(10, 90), random() < 0.3 ? "cancelled" : "scheduled")
  )
  const rowMinutes = pick([15, 20, 30, 45, 60] as const)
  const overlap = pick(["side-by-side", "one-with-count"] as const)
  const startHour = between(6, 10)
  const hours: [string, string] = [`${String(startHour).padStart(2, "0")}:${pick(["00", "30"])}:00`, pick(["17:00:00", "20:00:00", "22:30:00", "23:59:00"])]
  rowKinds.add(rowMinutes)
  overlapKinds.add(overlap)
  const faults = faultsIn(layout(given, hours, rowMinutes, overlap), given)
  if (faults.length > 0) {
    failures.push(`day ${day} (${count} appointments, ${rowMinutes}-minute rows, ${overlap}, ${hours.join("–")}): ${faults.join("; ")}`)
  }
}

assert.ok(counts.has(0) && counts.has(8), `the random days include 0 and 8 appointments (saw ${[...counts].sort().join(", ")})`)
assert.equal(rowKinds.size, 5, "every row length was tried")
assert.equal(overlapKinds.size, 2, "both overlap kinds were tried")
assert.deepEqual(failures.slice(0, 20), [], `${failures.length} random days broke a rule`)
console.log(`ok — ${DAYS} random days, ${[...counts].sort().join("/")} appointments, rows ${[...rowKinds].sort((a, b) => a - b).join("/")} minutes`)
console.log("layout.selftest.ts: ok")
