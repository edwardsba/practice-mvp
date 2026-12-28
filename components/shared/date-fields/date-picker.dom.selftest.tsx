/**
 * DT-8: taps the real date picker (GU-10). On its own, in a range, with a
 * time, inside SidePanel, inside SaveForm and in an assessment form. Run on
 * its own, this file runs itself again with TZ=UTC, TZ=Australia/Sydney and
 * TZ=America/Los_Angeles, and checks all three give the same answers.
 */

import { show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { join } from "node:path"

if (typeof globalThis.requestAnimationFrame !== "function") {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0) as unknown as number
}
if (typeof window.scrollTo !== "function") window.scrollTo = () => {}
if (typeof HTMLElement.prototype.scrollIntoView !== "function") HTMLElement.prototype.scrollIntoView = () => {}

import { act, useState } from "react"

import { ElementControl } from "@/components/assessments/form/element-control"
import { DateField, DateOfBirthField, DateRangeField, DateTimeField, FlexibleDateField } from "@/components/shared/date-fields"
import { DATE_EMPTY_WORDS } from "@/components/shared/date-fields/date-field"
import { pickerYears } from "@/components/shared/date-fields/date-picker"
import {
  PICKER_EDGE_PX,
  PICKER_MAX_WIDTH_PX,
  PICKER_MIN_WIDTH_PX,
  placePicker,
} from "@/components/shared/date-fields/picker-place"
import { SaveForm } from "@/components/shared/save-form"
import { SidePanel } from "@/components/shared/side-panel"
import type { FormElement } from "@/lib/assessments/form-rules"
import { formatDateWithWeekday, formatMonth, WEEKDAY_LABELS } from "@/lib/dates/format"
import { daysInMonth } from "@/lib/dates/partial-date"
import { addDaysToDate, currentPracticeYear, readDateValue, todayDateString } from "@/lib/dates/practice-time"
import { RANGE_END_BEFORE_START } from "@/lib/dates/range"
import { fieldDateEmptyLook } from "@/lib/ui/field-look"

const ZONES = ["UTC", "Australia/Sydney", "America/Los_Angeles"]
const answers: string[] = []
function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, `${label} (TZ=${process.env.TZ})`)
  answers.push(`${label}: ${JSON.stringify(actual)}`)
}

const TODAY = todayDateString()

// --- Helpers that use the page as a person would. -----------------------------------------

function box(root: ParentNode = document) {
  return root.querySelector<HTMLElement>("[data-date-box]")!
}
function boxes() {
  return [...document.querySelectorAll<HTMLElement>("[data-date-box]")]
}
function picker() {
  return document.querySelector<HTMLElement>("[data-date-picker]")
}
function pickers() {
  return document.querySelectorAll("[data-date-picker]").length
}
function cell(date: string) {
  return picker()!.querySelector<HTMLElement>(`[data-date="${date}"]`)
}
function buttonIn(root: ParentNode, words: string) {
  return [...root.querySelectorAll<HTMLButtonElement>("button")].find(
    (button) => (button.getAttribute("aria-label") ?? button.textContent ?? "").trim() === words,
  )
}
function heading() {
  return [...picker()!.querySelectorAll<HTMLButtonElement>("button")][0]!
}
function shownMonth() {
  return heading().textContent!.trim()
}
async function press(target: Element, key: string) {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }))
  })
}
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}
function nameOf(element: HTMLElement) {
  return (element.getAttribute("aria-labelledby") ?? "")
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ")
    .trim()
}
function weeksShown() {
  return picker()!.querySelectorAll("[data-week]").length
}

/** A field that keeps its own value, like most pages. */
function Single(props: { initial?: string; min?: string; max?: string; required?: boolean; hint?: string; error?: string; disabled?: boolean; onChange?: (value: string) => void; label?: string }) {
  const [value, setValue] = useState(props.initial ?? "")
  return (
    <DateField
      id="plan_date"
      name="plan_date"
      label={props.label ?? "Date of plan"}
      value={value}
      min={props.min}
      max={props.max}
      required={props.required}
      hint={props.hint}
      error={props.error}
      disabled={props.disabled}
      onChange={(next) => {
        setValue(next)
        props.onChange?.(next)
      }}
    />
  )
}

async function mount(node: React.ReactNode) {
  const close = await show(node)
  await settle()
  return close
}

async function open(target = box()) {
  await tap(target)
  await settle()
  assert.ok(picker(), "the picker opened")
}

async function main() {
  // --- The box ------------------------------------------------------------------------------
  let close = await mount(<Single initial="2027-02-15" hint="When the plan was made." />)
  check("box shows the date with its weekday", box().textContent, "Mon, 15 Feb 2027")
  check("box is the same field box", box().className.includes("h-11") && box().className.includes("rounded-lg") && box().className.includes("border"), true)
  check("box has a calendar icon", Boolean(box().querySelector("svg")), true)
  check("nothing can be typed", document.querySelectorAll('input:not([type="hidden"]), textarea').length, 0)
  check("box name is the label and the date", nameOf(box()), "Date of plan Mon, 15 Feb 2027")
  check("box acts as a button that opens a picker", [box().getAttribute("role"), box().getAttribute("aria-expanded")], ["combobox", "false"])
  check("hint stays", document.body.textContent!.includes("When the plan was made."), true)
  await close()

  close = await mount(<Single required error="Choose a date." />)
  check("empty box says Select a date", box().textContent, DATE_EMPTY_WORDS)
  check("empty words are the muted dropdown grey", box().querySelector("span")!.className, fieldDateEmptyLook)
  check("required star stays", document.querySelector("label")!.textContent, "Date of plan *")
  check("error stays and shows the red outline", [document.querySelector('[role="alert"]')?.textContent, box().getAttribute("aria-invalid")], ["Choose a date.", "true"])
  await close()

  close = await mount(<Single initial="2027-02-15" disabled />)
  await tap(box())
  await settle()
  check("a disabled box doesn't open", [pickers(), box().getAttribute("aria-disabled"), box().tabIndex], [0, "true", -1])
  await close()

  // --- The open picker ----------------------------------------------------------------------
  let changes: string[] = []
  close = await mount(<Single initial="2027-02-15" onChange={(value) => changes.push(value)} />)
  await open()
  check("opens on the chosen month", shownMonth(), "Feb 2027")
  check("only one picker", pickers(), 1)
  check("box says it is open", box().getAttribute("aria-expanded"), "true")
  check("weekday headings Mon to Sun", [...picker()!.querySelectorAll("[data-weekdays] span")].map((th) => th.textContent), [...WEEKDAY_LABELS])
  check("width is the field's, at least 288 px", window.innerWidth - parseFloat(picker()!.style.left) - parseFloat(picker()!.style.right), PICKER_MIN_WIDTH_PX)
  check("the arrows and the month are at least 44 px buttons", [...picker()!.querySelectorAll("button")].slice(0, 3).every((button) => /\bh-11\b|\bsize-11\b|min-h-11/.test(button.className)), true)
  check("days are 44 px high", [...picker()!.querySelectorAll("[data-date]")].every((td) => td.className.includes("h-11")), true)
  check("focus is on the chosen day", document.activeElement?.getAttribute("data-date"), "2027-02-15")
  const chosen = cell("2027-02-15")!
  check("each day's name is its full date", chosen.getAttribute("aria-label"), "Mon, 15 Feb 2027")
  check("the chosen day is announced and filled", [chosen.getAttribute("aria-selected"), chosen.querySelector("span")!.className.includes("bg-primary")], ["true", true])
  check("bottom row: Today and Clear", [Boolean(buttonIn(picker()!, "Today")), Boolean(buttonIn(picker()!, "Clear"))], [true, true])
  await tap(cell("2027-02-20")!)
  await settle()
  check("picking a day sets the value, closes and returns focus", [changes, pickers(), document.activeElement === box(), box().textContent], [["2027-02-20"], 0, true, "Sat, 20 Feb 2027"])
  await open()
  check("reopens on the new month with the new day chosen", [shownMonth(), cell("2027-02-20")!.getAttribute("aria-selected")], ["Feb 2027", "true"])
  await tap(buttonIn(picker()!, "Next month")!)
  check("next arrow", shownMonth(), "Mar 2027")
  await tap(buttonIn(picker()!, "Previous month")!)
  await tap(buttonIn(picker()!, "Previous month")!)
  check("previous arrow", shownMonth(), "Jan 2027")
  await press(document.activeElement!, "Escape")
  await settle()
  check("Escape closes and changes nothing", [pickers(), changes, document.activeElement === box()], [0, ["2027-02-20"], true])
  await close()

  // Today, Clear, and the day that is both today and chosen.
  changes = []
  close = await mount(<Single initial={TODAY} onChange={(value) => changes.push(value)} />)
  await open()
  const todayCell = cell(TODAY)!
  check("today is announced", todayCell.getAttribute("aria-current"), "date")
  check("a day that is both chosen and today is filled", todayCell.querySelector("span")!.className.includes("bg-primary"), true)
  await tap(buttonIn(picker()!, "Clear")!)
  await settle()
  check("Clear empties the field and closes", [changes, pickers(), box().textContent], [[""], 0, DATE_EMPTY_WORDS])
  await open()
  check("with nothing chosen it opens on this month", shownMonth(), formatMonth(TODAY))
  check("today has a thin outline", cell(TODAY)!.querySelector("span")!.className.includes("border-foreground"), true)
  await tap(buttonIn(picker()!, "Today")!)
  await settle()
  check("Today sets today and closes", [changes, pickers()], [["", TODAY], 0])
  await close()

  close = await mount(<Single required initial="2027-02-15" />)
  await open()
  check("Clear only when not required", Boolean(buttonIn(picker()!, "Clear")), false)
  await press(document.activeElement!, "Escape")
  await close()

  // Years and months.
  close = await mount(<Single initial="2015-06-10" />)
  await open()
  await tap(heading())
  await settle()
  const years = [...picker()!.querySelectorAll("[role=option]")].map((option) => Number(option.textContent))
  const thisYear = currentPracticeYear()
  check("years run 10 each side of this year and include the saved year", [years[0], years.at(-1), years.includes(2015)], [Math.min(2015, thisYear - 10), thisYear + 10, true])
  await tap([...picker()!.querySelectorAll<HTMLElement>("[role=option]")].find((option) => option.textContent === "2028")!)
  await settle()
  check("picking a year shows its twelve months", picker()!.querySelectorAll("[role=option]").length, 12)
  await tap([...picker()!.querySelectorAll<HTMLElement>("[role=option]")].find((option) => option.textContent === "Feb")!)
  await settle()
  check("picking a month returns to its days", [shownMonth(), Boolean(cell("2028-02-29"))], ["Feb 2028", true])
  await tap(cell("2028-02-29")!)
  await settle()
  check("29 Feb can be picked", box().textContent, "Tue, 29 Feb 2028")
  await close()

  check("pickerYears cut by limits", pickerYears({ thisYear: 2026, min: "2024-05-01", max: "2027-01-31" }), [2024, 2025, 2026, 2027])
  check("pickerYears keeps a saved year outside the limits", pickerYears({ thisYear: 2026, min: "2024-05-01", max: "2025-01-31", saved: "2019-03-01" }), [2019, 2024, 2025])
  check("pickerYears with limits far away", pickerYears({ thisYear: 2026, min: "1950-01-01", max: "1960-12-31" }), Array.from({ length: 11 }, (_, index) => 1950 + index))

  // Limits.
  changes = []
  close = await mount(<Single min="2027-02-10" max="2027-03-05" onChange={(value) => changes.push(value)} />)
  await open()
  check("nothing chosen opens on the nearest allowed month", shownMonth(), TODAY < "2027-02-10" ? "Feb 2027" : "Mar 2027")
  if (shownMonth() === "Mar 2027") await tap(buttonIn(picker()!, "Previous month")!)
  const blocked = cell("2027-02-09")!
  check("a day before min is not allowed, grey and struck", [blocked.getAttribute("aria-disabled"), blocked.querySelector("span")!.className.includes("line-through")], ["true", true])
  await tap(blocked)
  await settle()
  check("it can't be picked", [changes, pickers()], [[], 1])
  check("arrows stop at the last month with an allowed day", (buttonIn(picker()!, "Previous month") as HTMLButtonElement).disabled, true)
  check("Today is hidden when it isn't allowed", Boolean(buttonIn(picker()!, "Today")), false)
  await tap(buttonIn(picker()!, "Next month")!)
  check("next arrow stops too", (buttonIn(picker()!, "Next month") as HTMLButtonElement).disabled, true)
  await press(document.activeElement!, "Escape")
  await close()

  // A limit of one single day, and a saved date outside the limits.
  close = await mount(<Single min="2027-07-01" max="2027-07-01" initial="2027-08-15" />)
  await open()
  check("a saved date outside the limits still opens on its month", shownMonth(), "Aug 2027")
  check("and is shown chosen but not allowed", [cell("2027-08-15")!.getAttribute("aria-selected"), cell("2027-08-15")!.getAttribute("aria-disabled")], ["true", "true"])
  await tap(buttonIn(picker()!, "Previous month")!)
  check("the one allowed day", [...picker()!.querySelectorAll("[data-date]:not([aria-disabled])")].map((td) => td.getAttribute("data-date")), ["2027-07-01"])
  await press(document.activeElement!, "Escape")
  await close()

  // Weeks: a four-, five- and six-week month, both daylight saving changes, 31 Dec to 1 Jan.
  for (const [month, weeks] of [["2027-02-10", 4], ["2027-03-10", 5], ["2027-08-10", 6], ["2027-04-04", 5], ["2027-10-03", 5], ["2026-12-31", 5]] as const) {
    close = await mount(<Single initial={month} />)
    await open()
    check(`${formatMonth(month)} shows ${weeks} weeks`, weeksShown(), weeks)
    const inMonth = [...picker()!.querySelectorAll<HTMLElement>("[data-in-month]")].map((td) => td.getAttribute("data-date"))
    const parts = readDateValue(month)!
    check(`${formatMonth(month)} shows each of its days once`, [inMonth.length, new Set(inMonth).size], [daysInMonth(parts.year, parts.month), daysInMonth(parts.year, parts.month)])
    await press(document.activeElement!, "Escape")
    await close()
  }

  // Keyboard.
  changes = []
  close = await mount(<Single initial="2026-12-31" onChange={(value) => changes.push(value)} />)
  box().focus()
  await press(box(), "ArrowDown")
  await settle()
  check("Down opens with focus on the chosen day", document.activeElement?.getAttribute("data-date"), "2026-12-31")
  await press(document.activeElement!, "ArrowRight")
  check("Right moves a day, into the next month and year", [document.activeElement?.getAttribute("data-date"), shownMonth()], ["2027-01-01", "Jan 2027"])
  await press(document.activeElement!, "ArrowDown")
  check("Down moves a week", document.activeElement?.getAttribute("data-date"), "2027-01-08")
  await press(document.activeElement!, "ArrowUp")
  await press(document.activeElement!, "ArrowLeft")
  check("Up and Left move back", document.activeElement?.getAttribute("data-date"), "2026-12-31")
  await press(document.activeElement!, "PageDown")
  check("Page Down moves a month, keeping the last day", document.activeElement?.getAttribute("data-date"), "2027-01-31")
  await press(document.activeElement!, "PageUp")
  await press(document.activeElement!, "Home")
  check("Home goes to Monday", document.activeElement?.getAttribute("data-date"), "2026-12-28")
  await press(document.activeElement!, "End")
  check("End goes to Sunday", document.activeElement?.getAttribute("data-date"), "2027-01-03")
  await press(document.activeElement!, "Enter")
  await settle()
  check("Enter picks", [changes, pickers(), document.activeElement === box()], [["2027-01-03"], 0, true])
  await press(box(), "Enter")
  await settle()
  check("Enter opens", pickers(), 1)
  await press(document.activeElement!, "Escape")
  await settle()
  await press(box(), " ")
  await settle()
  check("Space opens", pickers(), 1)
  const focusables = [...picker()!.querySelectorAll<HTMLElement>("button:not([disabled]), [tabindex='0']")]
  focusables.at(-1)!.focus()
  await press(focusables.at(-1)!, "Tab")
  check("Tab stays inside while it's open", picker()!.contains(document.activeElement), true)
  await press(document.activeElement!, "Escape")
  await close()

  // A tap outside closes only the picker, and the tap does nothing else.
  let outsideTaps = 0
  close = await mount(
    <>
      <Single initial="2027-02-15" />
      <button type="button" onClick={() => (outsideTaps += 1)}>
        Elsewhere
      </button>
    </>,
  )
  await open()
  await tap(buttonIn(document, "Elsewhere")!)
  await settle()
  check("a tap outside closes the picker and does nothing else", [pickers(), outsideTaps, box().textContent], [0, 0, "Mon, 15 Feb 2027"])
  await tap(buttonIn(document, "Elsewhere")!)
  check("the next tap works as normal", outsideTaps, 1)
  await open()
  await tap(box())
  await settle()
  check("tapping the box again closes it", pickers(), 0)
  await close()

  // Two fields in a row: never two pickers.
  close = await mount(
    <>
      <Single initial="2027-02-15" />
      <DateField id="second" label="Second date" defaultValue="2027-05-01" />
    </>,
  )
  await open(boxes()[0])
  boxes()[1]!.focus()
  await press(boxes()[1]!, "Enter")
  await settle()
  check("opening a second picker closes the first", [pickers(), shownMonth()], [1, "May 2027"])
  await press(document.activeElement!, "Escape")
  await close()

  // --- A range -------------------------------------------------------------------------------
  function Range() {
    const [start, setStart] = useState("2027-03-10")
    const [end, setEnd] = useState("2027-03-20")
    return <DateRangeField id="claim" startName="start_date" endName="end_date" start={start} end={end} onStartChange={setStart} onEndChange={setEnd} />
  }
  close = await mount(<Range />)
  const [startBox, endBox] = boxes()
  await open(endBox)
  check("the end can't be before the start", [cell("2027-03-09")!.getAttribute("aria-disabled"), cell("2027-03-10")!.getAttribute("aria-disabled")], ["true", null])
  await press(document.activeElement!, "Escape")
  await open(startBox)
  await tap(buttonIn(picker()!, "Next month")!)
  await tap(cell("2027-04-02")!)
  await settle()
  check("moving the start after the end keeps the end and shows the message", [endBox!.textContent, document.querySelector('[role="alert"]')?.textContent], ["Sat, 20 Mar 2027", RANGE_END_BEFORE_START])
  await close()

  function EmptyEnd() {
    const [start, setStart] = useState("2027-03-10")
    const [end, setEnd] = useState("")
    return <DateRangeField id="fee" start={start} end={end} onStartChange={setStart} onEndChange={setEnd} />
  }
  close = await mount(<EmptyEnd />)
  check("a blank end still means ongoing", document.body.textContent!.includes("Leave blank if it's ongoing."), true)
  await open(boxes()[1])
  check("an empty end opens on the start's month", shownMonth(), "Mar 2027")
  await press(document.activeElement!, "Escape")
  await close()

  // --- With a time ---------------------------------------------------------------------------
  function WithTime() {
    const [date, setDate] = useState("")
    const [time, setTime] = useState("09:00:00")
    return <DateTimeField id="appointment" date={date} time={time} onDateChange={setDate} onTimeChange={setTime} intervalMinutes={30} required />
  }
  close = await mount(<WithTime />)
  await open()
  await tap(cell(TODAY)!)
  await settle()
  check("date and time: picking a date keeps the time", [box().textContent, (document.querySelector("select") as HTMLSelectElement).value], [formatDateWithWeekday(TODAY), "09:00:00"])
  await close()

  // --- Inside SaveForm -----------------------------------------------------------------------
  const sent: Array<string | null> = []
  let fail = true
  function Saving() {
    const [error, setError] = useState<string | null>(null)
    return (
      <SaveForm
        action={async (data) => {
          sent.push(data.get("date_of_plan") as string | null)
          setError(fail ? "Couldn't save. Try again." : null)
        }}
      >
        <DateField id="date_of_plan" name="date_of_plan" label="Date of plan" required />
        <DateField id="review_date" name="review_date" label="Review date" defaultValue="2027-06-01" />
        {error ? <p>{error}</p> : null}
        <button type="submit">Save</button>
      </SaveForm>
    )
  }
  close = await mount(<Saving />)
  const form = document.querySelector("form")!
  await act(async () => form.requestSubmit())
  await settle()
  check("an empty required date refuses the save", sent, [])
  check("with the shared field error, a red outline and focus", [document.querySelector('[role="alert"]')?.textContent, box().getAttribute("aria-invalid"), document.activeElement === box()], ["Choose a date.", "true", true])
  await open()
  await tap(cell(TODAY)!)
  await settle()
  check("picking clears the error", document.querySelector('[role="alert"]'), null)
  await act(async () => {
    form.requestSubmit()
    form.requestSubmit()
  })
  await settle()
  check("pressing Save twice quickly sends once", sent.length, 1)
  check("the value goes as yyyy-MM-dd under its name", [sent[0], new window.FormData(form).get("review_date")], [TODAY, "2027-06-01"])
  check("a failed save keeps both dates", [boxes()[0]!.textContent, boxes()[1]!.textContent, document.body.textContent!.includes("Couldn't save.")], [formatDateWithWeekday(TODAY), "Tue, 1 Jun 2027", true])
  fail = false
  await act(async () => form.requestSubmit())
  await settle()
  check("then a save that works sends the same date", sent, [TODAY, TODAY])
  await close()

  // A plain form.
  let plain: string | null = null
  close = await mount(
    <form
      onSubmit={(event) => {
        event.preventDefault()
        plain = new window.FormData(event.currentTarget).get("plan_date") as string
      }}
    >
      <Single initial="2027-02-15" />
    </form>,
  )
  await act(async () => document.querySelector("form")!.requestSubmit())
  check("a plain form gets the value", plain, "2027-02-15")
  await close()

  // --- Inside SidePanel ----------------------------------------------------------------------
  function InPanel() {
    const [open, setOpen] = useState(true)
    const [value, setValue] = useState("2027-02-15")
    const dirty = value !== "2027-02-15"
    return open ? (
      <SidePanel title="Assessment details" dirty={dirty} onDismiss={() => setOpen(false)}>
        {Array.from({ length: 12 }, (_, index) => (
          <p key={index}>Line {index + 1}</p>
        ))}
        <DateField id="panel_date" label="Date completed" value={value} onChange={setValue} />
      </SidePanel>
    ) : (
      <p>Panel closed</p>
    )
  }
  close = await mount(<InPanel />)
  await open()
  await press(document.activeElement!, "Escape")
  await settle()
  check("Escape in a side panel closes only the picker", [pickers(), document.querySelectorAll('[role="dialog"]').length], [0, 1])
  await open()
  await tap(document.querySelector<HTMLElement>('[aria-label="Dismiss"]')!)
  await settle()
  check("a tap outside in a side panel closes only the picker", [pickers(), document.querySelectorAll('[role="dialog"]').length], [0, 1])
  check("closing the picker without choosing isn't a change", document.body.textContent!.includes("Discard"), false)
  await open()
  await tap(cell("2027-02-16")!)
  await settle()
  await press(box(), "Escape")
  await settle()
  check("a changed date counts as a change", [document.querySelectorAll('[role="dialog"]').length >= 1, document.body.textContent!.includes("Discard")], [true, true])
  await close()

  // --- In an assessment form: onBlur runs when the person leaves the field. ------------------
  const element: FormElement = {
    elementKey: "event_date",
    elementType: "date",
    questionText: "When did it happen?",
    groupLabel: null,
    subgroupLabel: null,
    displayOrder: 1,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [],
  }
  const blurs: string[] = []
  function Assessment() {
    const [values, setValues] = useState<string[]>([])
    return (
      <>
        <ElementControl element={element} values={values} onChange={setValues} onDateBlur={(value) => blurs.push(value)} />
        <button type="button">Next question</button>
      </>
    )
  }
  close = await mount(<Assessment />)
  check("the question is the box's name", nameOf(box()), `When did it happen? ${DATE_EMPTY_WORDS}`)
  box().focus()
  await open()
  check("opening the picker isn't leaving the field", blurs, [])
  await tap(cell(TODAY)!)
  await settle()
  await act(async () => buttonIn(document, "Next question")!.focus())
  check("leaving the field runs onBlur with the current value", blurs, [TODAY])
  await close()

  // --- Day lists read 5, not 05 --------------------------------------------------------------
  close = await mount(
    <>
      <DateOfBirthField id="dob" label="Date of birth" defaultValue="1990-05-04" />
      <FlexibleDateField id="when" dateLabel="When" value="2019-03-05" onChange={() => {}} mode="date-only" />
    </>,
  )
  const dayOptions = [...document.querySelectorAll("select")].flatMap((select) => [...select.options].map((option) => option.textContent ?? ""))
  check("Day lists read 5, not 05", [dayOptions.includes("5"), dayOptions.some((text) => /^0\d$/.test(text))], [true, false])
  await close()

  // --- Where it opens ------------------------------------------------------------------------
  const screen = { width: 375, height: 667 }
  check("below the box, the box's width", placePicker({ top: 100, bottom: 144, left: 16, width: 343 }, 400, screen), { top: 148, left: 16, right: 16, width: 343, maxHeight: 667 - 144 - 4 - 8, side: "below" })
  check("above when there's no room below", placePicker({ top: 500, bottom: 544, left: 16, width: 343 }, 400, screen).side, "above")
  check("neither: kept inside the screen", placePicker({ top: 280, bottom: 324, left: 16, width: 343 }, 600, screen), { top: 59, left: 16, right: 16, width: 343, maxHeight: 667 - 16, side: "neither" })
  check("at least 288 px, never past the edge", placePicker({ top: 0, bottom: 44, left: 300, width: 60 }, 300, screen), { top: 48, left: 375 - 8 - 288, right: 8, width: 288, maxHeight: 667 - 44 - 12, side: "below" })
  check("at most 360 px", placePicker({ top: 0, bottom: 44, left: 20, width: 900 }, 300, { width: 1200, height: 900 }).width, PICKER_MAX_WIDTH_PX)
  check("on a 320 px screen it fits", placePicker({ top: 0, bottom: 44, left: 16, width: 400 }, 300, { width: 320, height: 568 }).width, 320 - PICKER_EDGE_PX * 2)

  // --- 2,000 random runs across the three zones ----------------------------------------------
  await randomRuns()
}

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

/** Random months, chosen dates and limits: every day once under its weekday, limits held, the tapped day kept. */
async function randomRuns() {
  const zoneIndex = Math.max(0, ZONES.indexOf(process.env.TZ ?? "UTC"))
  const random = seeded(20261228 + zoneIndex)
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1))
  const runs = Number(process.env.DATE_PICKER_RUNS ?? 700)
  const failures: string[] = []
  let picked = 0
  for (let run = 0; run < runs; run += 1) {
    const pickedByDay = random() < 0.7
    const thisYear = currentPracticeYear()
    const year = pickedByDay ? between(1995, 2045) : between(thisYear - 10, thisYear + 10)
    const month = between(1, 12)
    const first = `${year}-${String(month).padStart(2, "0")}-01`
    const chosen = pickedByDay ? addDaysToDate(first, between(0, 27)) : ""
    const min = random() < 0.4 ? addDaysToDate(first, between(-40, 20)) : undefined
    const max = random() < 0.4 ? addDaysToDate(first, between(5, 60)) : undefined
    const limits = min && max && max < min ? { min: max, max: min } : { min, max }
    let value = ""
    const close = await show(<DateField id={`run_${run}`} label="Random date" defaultValue={chosen || undefined} min={limits.min} max={limits.max} onChange={(next) => (value = next)} />)
    try {
      await tap(box())
      if (!chosen) {
        await tap(heading())
        await tap([...picker()!.querySelectorAll<HTMLElement>("[role=option]")].find((option) => option.textContent === String(year)) ?? picker()!.querySelector<HTMLElement>("[role=option]")!)
        await tap(picker()!.querySelectorAll<HTMLElement>("[role=option]")[month - 1]!)
      }
      const shown = picker()!.querySelectorAll<HTMLElement>("[data-date]")
      const monthKey = (chosen || first).slice(0, 7)
      const own = [...shown].filter((td) => td.getAttribute("data-date")!.startsWith(monthKey))
      const days = new Set(own.map((td) => td.getAttribute("data-date")))
      const length = daysInMonth(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)))
      if (picker()!.querySelector("[data-weekdays]") && shownMonthOf() === formatMonth(`${monthKey}-01`)) {
        if (own.length !== length || days.size !== length) failures.push(`run ${run}: ${monthKey} shows ${own.length} of ${length} days`)
        shown.forEach((td, index) => {
          const weekday = WEEKDAY_LABELS[index % 7]
          if (!td.getAttribute("aria-label")!.startsWith(`${weekday},`)) failures.push(`run ${run}: ${td.getAttribute("data-date")} under ${weekday}`)
          const date = td.getAttribute("data-date")!
          const allowed = (!limits.min || date >= limits.min) && (!limits.max || date <= limits.max)
          if (allowed !== (td.getAttribute("aria-disabled") !== "true")) failures.push(`run ${run}: ${date} allowed is wrong`)
        })
      }
      const target = shown[between(0, shown.length - 1)]!
      const date = target.getAttribute("data-date")!
      const allowed = (!limits.min || date >= limits.min) && (!limits.max || date <= limits.max)
      await tap(target)
      if (allowed) {
        picked += 1
        if (value !== date) failures.push(`run ${run}: tapped ${date}, value ${value}`)
        if (pickers() !== 0) failures.push(`run ${run}: still open after a pick`)
      } else if (value !== "" || pickers() !== 1) {
        failures.push(`run ${run}: ${date} outside ${limits.min ?? "…"}–${limits.max ?? "…"} was picked`)
      }
    } catch (error) {
      failures.push(`run ${run}: ${(error as Error).message}`)
    }
    await close()
  }
  assert.deepEqual(failures.slice(0, 10), [], `${failures.length} random runs failed (TZ=${process.env.TZ})`)
  assert.ok(picked > runs / 3, "most random runs picked a day")
  answers.push(`random runs: ${runs}, picked ${picked}`)
}

function shownMonthOf() {
  return document.querySelector<HTMLElement>("[data-date-picker] .sr-only")?.textContent?.trim() ?? ""
}

if (process.env.DATE_PICKER_CHILD) {
  main().then(() => {
    console.log(JSON.stringify(answers.filter((line) => !line.startsWith("random runs"))))
    console.log(answers.find((line) => line.startsWith("random runs")))
  })
} else {
  const outputs = ZONES.map((zone) => {
    const output = execFileSync(join(process.cwd(), "node_modules/.bin/tsx"), [__filename], {
      env: { ...process.env, TZ: zone, DATE_PICKER_CHILD: "1" },
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    })
    const lines = output.trim().split("\n")
    console.log(`TZ=${zone}: ${JSON.parse(lines.at(-2)!).length} checks ok; ${lines.at(-1)}`)
    return lines.at(-2)!
  })
  assert.equal(outputs[1], outputs[0], "Sydney and UTC give the same answers")
  assert.equal(outputs[2], outputs[0], "Los Angeles and UTC give the same answers")
  console.log("date-picker.dom.selftest.tsx: ok")
}
