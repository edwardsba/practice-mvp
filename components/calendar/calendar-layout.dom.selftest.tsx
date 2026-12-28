/**
 * DT-9: the real calendar grid, in Day and Week, at phone and computer
 * layouts. Every appointment given is drawn, or counted in a "+N" on one that
 * is drawn, and no block covers another (GU-10).
 */

import { show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { CalendarMonthView } from "@/components/calendar/calendar-month-view"
import { CalendarTimedGrid } from "@/components/calendar/calendar-timed-grid"
import type { CalendarAppointment } from "@/lib/appointments/load"
import { getWeekDays } from "@/lib/calendar/dates"
import { CALENDAR_ROW_HEIGHT_PX } from "@/lib/calendar/layout"

const DAY = "2027-02-15"
const WEEK = getWeekDays(DAY)
const SETTINGS = { startTime: "08:00:00", endTime: "20:00:00", intervalMinutes: 30 }

let nextId = 0
function appointment(time: string, minutes: number, status = "scheduled"): CalendarAppointment {
  nextId += 1
  return {
    appointmentId: `appt-${nextId}`,
    clientId: `client-${nextId}`,
    appointmentDate: DAY,
    appointmentTime: `${time}:00`,
    durationMinutes: minutes,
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

type Layout = "phone" | "computer"
type View = "day" | "week"

type Block = { id: string; top: number; height: number; left: number; width: number; more: number }

function percent(value: string): number {
  const match = /calc\(([\d.]+)%/.exec(value)
  return match ? Number(match[1]) / 100 : Number.NaN
}

function readBlocks(root: HTMLElement): Block[] {
  return [...root.querySelectorAll<HTMLElement>("[data-calendar-appointment]")].map((link) => {
    const box = link.closest<HTMLElement>("[data-calendar-block]")!
    return {
      id: link.dataset.calendarAppointment!,
      top: parseFloat(box.style.top),
      height: parseFloat(box.style.height),
      left: percent(box.style.left),
      width: percent(box.style.width),
      more: link.dataset.calendarMore ? Number(link.dataset.calendarMore) : 0,
    }
  })
}

/**
 * Every placed box has a solid page background under the block's fill, with
 * the block's corners, so hour lines and shading don't show through. A block
 * with "+N" is one link to that day's Day view, filling the block.
 */
function assertBlockShape(label: string, root: HTMLElement) {
  for (const box of root.querySelectorAll<HTMLElement>("[data-calendar-block]")) {
    const classes = box.className.split(/\s+/)
    assert.ok(classes.includes("bg-background"), `${label}: the placed box has a solid background`)
    assert.ok(classes.includes("rounded-md"), `${label}: the solid background has the block's corners`)
    const links = box.querySelectorAll<HTMLAnchorElement>("a")
    assert.equal(links.length, 1, `${label}: one link in the block`)
    const link = links[0]!
    assert.equal(link.parentElement, box, `${label}: the link is the block`)
    assert.ok(link.className.split(/\s+/).includes("h-full"), `${label}: the link fills the block`)
    const more = Number(link.dataset.calendarMore ?? 0)
    if (more > 0) {
      assert.equal(link.getAttribute("href"), `/calendar?view=day&date=${DAY}`, `${label}: +${more} opens that day in Day view`)
      assert.match(
        link.getAttribute("aria-label") ?? "",
        new RegExp(`^Sample\\d+ Person and ${more} more at this time\\. Open Mon, 15 Feb 2027$`),
        `${label}: the block says who and how many more`
      )
      assert.match(link.textContent ?? "", new RegExp(`\\+${more}$`), `${label}: +${more} is at the right, whole`)
    } else {
      assert.match(link.getAttribute("href") ?? "", /appointment/, `${label}: a block with no +N opens its appointment`)
    }
  }
}

function rowLabels(root: HTMLElement): string[] {
  const labelCell = root.querySelector("tbody td")!
  return [...labelCell.children].map((row) => row.textContent ?? "")
}

function gridHeight(root: HTMLElement): number {
  return parseFloat(root.querySelector<HTMLElement>("tbody td + td > div")!.style.height)
}

async function draw(view: View, appointments: CalendarAppointment[]) {
  const close = await show(
    <CalendarTimedGrid
      days={view === "day" ? [DAY] : WEEK}
      appointments={appointments}
      calendarSettings={SETTINGS}
      availabilityBlocks={[]}
      calendarView={view}
      calendarDate={DAY}
    />
  )
  const at = (layout: Layout) => document.querySelector<HTMLElement>(`[data-calendar-layout="${layout}"]`)!
  return { at, close }
}

/** Every appointment given is drawn or counted, and no drawn block covers another. */
function assertNothingLeftOut(label: string, blocks: Block[], given: CalendarAppointment[]) {
  const drawn = blocks.map((block) => block.id)
  const counted = blocks.reduce((sum, block) => sum + block.more, 0)
  assert.equal(new Set(drawn).size, drawn.length, `${label}: nothing drawn twice`)
  assert.equal(drawn.length + counted, given.length, `${label}: every appointment drawn or counted`)
  for (const id of drawn) assert.ok(given.some((item) => item.appointmentId === id), `${label}: ${id} was given`)
  for (const a of blocks) {
    for (const b of blocks) {
      if (a === b) continue
      const across = a.left < b.left + b.width - 1e-3 && b.left < a.left + a.width - 1e-3
      const down = a.top < b.top + b.height && b.top < a.top + a.height
      assert.ok(!(across && down), `${label}: ${a.id} and ${b.id} don't cover each other`)
    }
  }
}

type Case = {
  name: string
  appointments: () => CalendarAppointment[]
  check: (blocks: Block[], given: CalendarAppointment[], where: { view: View; layout: Layout; root: HTMLElement }) => void
}

const booked = (given: CalendarAppointment[]) => given.filter((item) => item.status !== "cancelled")

const cases: Case[] = [
  {
    name: "9:00 cancelled then 9:00 booked",
    appointments: () => [appointment("09:00", 50, "cancelled"), appointment("09:00", 50)],
    check(blocks, given, { view, layout }) {
      if (view === "week" && layout === "phone") {
        assert.deepEqual(blocks.map((block) => [block.id, block.more]), [[booked(given)[0]!.appointmentId, 1]])
        return
      }
      assert.equal(blocks.length, 2)
      const left = blocks.find((block) => block.left === 0)!
      assert.equal(left.id, booked(given)[0]!.appointmentId, "booked first")
      assert.ok(blocks.every((block) => block.width === 0.5))
    },
  },
  {
    name: "9:00 booked then 9:00 cancelled",
    appointments: () => [appointment("09:00", 50), appointment("09:00", 50, "cancelled")],
    check(blocks, given, { view, layout }) {
      if (view === "week" && layout === "phone") {
        assert.deepEqual(blocks.map((block) => [block.id, block.more]), [[booked(given)[0]!.appointmentId, 1]])
        return
      }
      assert.equal(blocks.length, 2)
      assert.equal(blocks.find((block) => block.left === 0)!.id, booked(given)[0]!.appointmentId)
    },
  },
  {
    name: "9:00 and 9:30, 30 minutes each",
    appointments: () => [appointment("09:00", 30), appointment("09:30", 30)],
    check(blocks) {
      assert.equal(blocks.length, 2)
      assert.ok(blocks.every((block) => block.more === 0 && block.width === 1))
      assert.ok(blocks[0]!.top + blocks[0]!.height <= blocks[1]!.top, "one above the other")
    },
  },
  {
    name: "9:00 for 90 minutes, then 10:30 for 50",
    appointments: () => [appointment("09:00", 90), appointment("10:30", 50)],
    check(blocks) {
      assert.equal(blocks.length, 2)
      assert.ok(blocks.every((block) => block.more === 0 && block.width === 1))
    },
  },
  {
    name: "9:00 for 80 minutes and 10:00 for 50",
    appointments: () => [appointment("09:00", 80), appointment("10:00", 50)],
    check(blocks, given, { view, layout }) {
      if (view === "week" && layout === "phone") {
        assert.deepEqual(blocks.map((block) => [block.id, block.more]), [[given[0]!.appointmentId, 1]])
        return
      }
      assert.equal(blocks.length, 2)
      assert.deepEqual(blocks.map((block) => block.width), [0.5, 0.5], "side by side")
    },
  },
  {
    name: "three at 9:00",
    appointments: () => [appointment("09:00", 50), appointment("09:00", 50), appointment("09:00", 50)],
    check(blocks, _given, { view, layout }) {
      if (view === "week" && layout === "phone") {
        assert.deepEqual(blocks.map((block) => block.more), [2])
        return
      }
      assert.equal(blocks.length, 3)
      assert.ok(blocks.every((block) => Math.abs(block.width - 1 / 3) < 1e-3))
    },
  },
  {
    name: "6:30, with hours from 8:00",
    appointments: () => [appointment("06:30", 50)],
    check(blocks, _given, { root, layout }) {
      assert.equal(blocks.length, 1)
      assert.equal(rowLabels(root)[0], "6:00 am", "the grid starts at 6:00")
      const pxPerMinute = CALENDAR_ROW_HEIGHT_PX / (layout === "phone" ? 60 : 30)
      assert.ok(blocks[0]!.top >= 30 * pxPerMinute, "placed at 6:30, not at the top")
    },
  },
  {
    name: "8:30 pm for 80 minutes, with hours to 8:00 pm",
    appointments: () => [appointment("20:30", 80)],
    check(blocks, _given, { root, layout }) {
      assert.equal(blocks.length, 1)
      const block = blocks[0]!
      const pxPerMinute = CALENDAR_ROW_HEIGHT_PX / (layout === "phone" ? 60 : 30)
      assert.ok(block.height >= 80 * pxPerMinute - 4 - 1e-9, "drawn for its whole length")
      assert.ok(block.top + block.height <= gridHeight(root), "inside the grid")
      assert.equal(rowLabels(root).at(-1), layout === "phone" ? "9:00 pm" : "9:30 pm")
    },
  },
  {
    name: "none",
    appointments: () => [],
    check(blocks, _given, { root, layout }) {
      assert.equal(blocks.length, 0)
      const labels = rowLabels(root)
      assert.equal(labels[0], "8:00 am")
      assert.equal(labels.at(-1), "8:00 pm")
      assert.equal(labels.length, layout === "phone" ? 13 : 25)
    },
  },
]

async function main() {
  const missed: string[] = []
  for (const testCase of cases) {
    for (const view of ["day", "week"] as const) {
      const given = testCase.appointments()
      const { at, close } = await draw(view, given)
      for (const layout of ["phone", "computer"] as const) {
        const root = at(layout)
        const blocks = readBlocks(root)
        const label = `${testCase.name} · ${view} · ${layout}`
        try {
          assertNothingLeftOut(label, blocks, given)
          assertBlockShape(label, root)
          testCase.check(blocks, given, { view, layout, root })
          console.log(`ok — ${label}`)
        } catch (error) {
          missed.push(`${label}: ${(error as Error).message}`)
        }
      }
      await close()
    }
  }
  assert.deepEqual(missed, [], `Calendar layout faults:\n${missed.map((row) => `  - ${row}`).join("\n")}`)

  const { at, close } = await draw("week", [appointment("09:00", 50), appointment("09:00", 50, "cancelled")])
  const block = at("phone").querySelector<HTMLAnchorElement>("[data-calendar-more]")!
  assert.equal(block.querySelectorAll("a").length, 0, "no separate +1 link")
  assert.match(block.getAttribute("aria-label") ?? "", /^Sample\d+ Person and 1 more at this time\. Open Mon, 15 Feb 2027$/)
  assert.doesNotMatch(block.textContent ?? "", /line-through/)
  let followed = ""
  block.addEventListener("click", (event) => {
    followed = (event.currentTarget as HTMLAnchorElement).getAttribute("href") ?? ""
    event.preventDefault()
  })
  await tap(block)
  assert.equal(followed, `/calendar?view=day&date=${DAY}`, "tapping the block with +1 opens that day in Day view")
  assert.ok(
    at("computer").querySelector('[aria-label="Add appointment on Mon, 15 Feb 2027 at 9:00 am"]'),
    "an empty time is named with its date and time",
  )
  assert.equal(at("computer").querySelectorAll('[aria-label*="2027-02-15"]').length, 0, "no raw dates in names")
  const computerLinks = [...at("computer").querySelectorAll<HTMLAnchorElement>("[data-calendar-appointment]")]
  assert.ok(computerLinks.every((link) => /appointment/.test(link.getAttribute("href") ?? "")), "on a computer each opens its appointment")
  await close()

  const busyDay = Array.from({ length: 6 }, (_, index) => appointment(`${String(9 + index).padStart(2, "0")}:00`, 50))
  const closeMonth = await show(<CalendarMonthView anchorDate={DAY} appointments={busyDay} />)
  const cell = document.querySelector<HTMLElement>(`a[href="/calendar?view=day&date=${DAY}"]`)!
  const [phoneList, wideList] = [...cell.querySelectorAll<HTMLElement>(":scope > div")]
  for (const [layout, list, shown] of [["phone", phoneList!, 2], ["computer", wideList!, 4]] as const) {
    const names = [...list.children].filter((item) => !/more$/.test(item.textContent ?? ""))
    const more = Number(/\+(\d+) more/.exec(list.textContent ?? "")?.[1] ?? 0)
    assert.equal(names.length, shown, `month ${layout}: ${shown} names shown`)
    assert.equal(names.length + more, busyDay.length, `month ${layout}: every appointment shown or in "+N more"`)
  }
  const grid = cell.parentElement!
  const busyWeek = Math.floor([...grid.children].indexOf(cell) / 7)
  const rowMin = [...grid.style.gridTemplateRows.matchAll(/minmax\(([\d.]+)rem/g)].map((match) => Number(match[1]))
  assert.ok(rowMin[busyWeek]! > 8, "a busy week's row grows to fit four names and +N more")
  assert.equal(rowMin[busyWeek === 0 ? 1 : 0], 3.5, "a quiet week keeps its height")
  await closeMonth()

  console.log("calendar-layout.dom.selftest.tsx: ok")
}

main()
