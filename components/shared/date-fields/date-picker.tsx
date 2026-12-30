"use client"

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"

import { Button, IconButton } from "@/components/shared/buttons"
import { besideLook } from "@/lib/ui/button-look"
import { MonthGrid } from "@/components/shared/date-fields/month-grid"
import { placePicker, type PickerPlace } from "@/components/shared/date-fields/picker-place"
import { useOverlayLayer } from "@/components/shared/overlay-stack"
import { shiftAnchorDate } from "@/lib/calendar/dates"
import { formatMonth } from "@/lib/dates/format"
import { formatPartialDate, MONTH_LABELS } from "@/lib/dates/partial-date"
import { addDaysToDate, currentPracticeYear, todayDateString } from "@/lib/dates/practice-time"
import {
  datePickerChoiceBlockedLook,
  datePickerChoiceChosenLook,
  datePickerChoiceLook,
  datePickerChoicePlainLook,
  datePickerBodyLook,
  datePickerLook,
} from "@/lib/ui/field-look"
import { cn } from "@/lib/utils"

type View = "days" | "years" | "months"

const YEARS_EACH_SIDE = 10

/** The days, years or months list: what the date box opens and controls. */
export function pickerListId(pickerId: string) {
  return `${pickerId}-list`
}

function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`
}

function monthEnd(date: string): string {
  return addDaysToDate(shiftAnchorDate(monthStart(date), "month", 1), -1)
}

/** The years the list offers: 10 each side of this year, cut by the limits, always with the saved year. */
export function pickerYears(options: { thisYear: number; min?: string; max?: string; saved?: string }): number[] {
  const minYear = options.min ? Number(options.min.slice(0, 4)) : -Infinity
  const maxYear = options.max ? Number(options.max.slice(0, 4)) : Infinity
  let low = Math.max(options.thisYear - YEARS_EACH_SIDE, minYear)
  let high = Math.min(options.thisYear + YEARS_EACH_SIDE, maxYear)
  if (low > high) {
    low = maxYear < options.thisYear ? Math.max(minYear, maxYear - YEARS_EACH_SIDE * 2) : minYear
    high = maxYear < options.thisYear ? maxYear : Math.min(maxYear, minYear + YEARS_EACH_SIDE * 2)
  }
  const years = new Set<number>()
  for (let year = low; year <= high; year += 1) years.add(year)
  if (options.saved) years.add(Number(options.saved.slice(0, 4)))
  return [...years].sort((a, b) => a - b)
}

/**
 * A tap outside closes the picker and does nothing else: the rest of that tap
 * (mouse down, up and its click) never reaches what is under it, however long
 * the finger stays down. It follows the tap, not a clock: it ends with that
 * tap's click, when the browser cancels the tap because it became a scroll,
 * or when the next tap starts.
 */
function swallowRestOfTap(down: Event) {
  const pointerId = (down as PointerEvent).pointerId
  const swallowed = ["mousedown", "pointerup", "mouseup", "click"] as const
  const swallow = (event: Event) => {
    // A click from the keyboard (detail 0) isn't part of any tap.
    if (event.type === "click" && (event as MouseEvent).detail === 0) return done()
    event.preventDefault()
    event.stopPropagation()
    if (event.type === "click") done()
  }
  const hideTouchEnd = (event: Event) => event.stopPropagation()
  const nextTap = (event: Event) => {
    if (event !== down) done()
  }
  const cancelled = (event: Event) => {
    if ((event as PointerEvent).pointerId === pointerId) done()
  }
  function done() {
    for (const type of swallowed) document.removeEventListener(type, swallow, true)
    document.removeEventListener("touchend", hideTouchEnd, true)
    document.removeEventListener("pointerdown", nextTap, true)
    document.removeEventListener("pointercancel", cancelled, true)
  }
  for (const type of swallowed) document.addEventListener(type, swallow, true)
  document.addEventListener("touchend", hideTouchEnd, true)
  document.addEventListener("pointerdown", nextTap, true)
  document.addEventListener("pointercancel", cancelled, true)
}

/** A choice list (years or months) that moves with the arrow keys. */
function ChoiceList({
  id,
  label,
  columns,
  choices,
  focusIndex,
  onFocusIndex,
  onPick,
}: {
  id: string
  label: string
  columns: number
  choices: { key: string; text: string; chosen: boolean; allowed: boolean }[]
  focusIndex: number
  onFocusIndex: (index: number) => void
  onPick: (index: number) => void
}) {
  const listRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-choice-index="${focusIndex}"]`)?.focus({ preventScroll: true })
  }, [focusIndex])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }
    const step = steps[event.key]
    if (step !== undefined) {
      event.preventDefault()
      onFocusIndex(Math.min(choices.length - 1, Math.max(0, focusIndex + step)))
      return
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault()
      onFocusIndex(event.key === "Home" ? 0 : choices.length - 1)
      return
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      if (choices[focusIndex]?.allowed) onPick(focusIndex)
    }
  }

  return (
    <div
      ref={listRef}
      id={id}
      role="listbox"
      aria-label={label}
      className="grid gap-1 py-1"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      onKeyDown={onKeyDown}
    >
      {choices.map((choice, index) => (
        <div
          key={choice.key}
          role="option"
          data-choice-index={index}
          tabIndex={index === focusIndex ? 0 : -1}
          aria-selected={choice.chosen}
          aria-disabled={choice.allowed ? undefined : true}
          className={cn(
            datePickerChoiceLook,
            choice.chosen ? datePickerChoiceChosenLook : datePickerChoicePlainLook,
            !choice.allowed && datePickerChoiceBlockedLook,
          )}
          onClick={() => {
            if (choice.allowed) onPick(index)
          }}
        >
          {choice.text}
        </div>
      ))}
    </div>
  )
}

/**
 * DT-8: the open picker. Drawn at the top of the page, over everything, on
 * the one overlay stack. Escape or a tap outside closes only the picker.
 */
export function DatePicker({
  id,
  anchor,
  labelledBy,
  shownLabel,
  value,
  min,
  max,
  openOn,
  canClear,
  onPick,
  onClose,
}: {
  id: string
  anchor: HTMLElement
  /** The field's label, which names the picker too. */
  labelledBy: string
  /** The field's shown label: a picker opened above goes above it too. Empty when the label is hidden. */
  shownLabel: RefObject<HTMLElement | null>
  value: string
  min?: string
  max?: string
  /** The month to open on when nothing is chosen (the start of a range). */
  openOn?: string
  canClear: boolean
  onPick: (value: string) => void
  onClose: () => void
}) {
  const today = todayDateString()
  const isAllowed = (date: string) => (!min || date >= min) && (!max || date <= max)
  const clamp = (date: string) => (min && date < min ? min : max && date > max ? max : date)
  const monthAllowed = (date: string) =>
    (!max || monthStart(date) <= max) && (!min || monthEnd(date) >= min)

  const start = value || clamp(openOn || today)
  const [view, setView] = useState<View>("days")
  const [month, setMonth] = useState(monthStart(start))
  const [focusDate, setFocusDate] = useState(value || (isAllowed(today) && !openOn ? today : start))
  const [gridFocus, setGridFocus] = useState(true)
  const [listFocus, setListFocus] = useState(0)
  const [listYear, setListYear] = useState(Number(month.slice(0, 4)))
  const rootRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useLayoutEffect(() => {
    onCloseRef.current = onClose
  })
  const scrolledFor = useRef(false)
  const [place, setPlace] = useState<PickerPlace | null>(null)
  const headingId = `${id}-heading`
  const listId = pickerListId(id)

  useOverlayLayer({
    kind: "menu",
    trapTab: true,
    root: () => rootRef.current,
    onEscape: onClose,
    returnFocus: () => anchor,
  })

  useEffect(() => {
    function outside(event: Event) {
      const target = event.target as Node | null
      if (!target || rootRef.current?.contains(target)) return
      event.preventDefault()
      event.stopPropagation()
      swallowRestOfTap(event)
      onCloseRef.current()
    }
    document.addEventListener("pointerdown", outside, true)
    return () => document.removeEventListener("pointerdown", outside, true)
  }, [])

  useLayoutEffect(() => {
    function measure() {
      const panel = rootRef.current
      if (!panel) return
      const viewport = window.visualViewport
      const screen = { width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight }
      // Its whole height, borders too, even while held to a smaller maxHeight.
      const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight
      const label = shownLabel.current
      const placeNow = () => placePicker(anchor.getBoundingClientRect(), height, screen, label?.getBoundingClientRect().top)
      let next = placeNow()
      if (next.side === "neither" && !scrolledFor.current) {
        scrolledFor.current = true
        ;(anchor.closest<HTMLElement>("[data-date-field]") ?? anchor).scrollIntoView({ block: "start" })
        next = placeNow()
      }
      setPlace((current) =>
        current &&
        current.top === next.top &&
        current.left === next.left &&
        current.right === next.right &&
        current.maxHeight === next.maxHeight
          ? current
          : next,
      )
    }
    measure()
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)
    window.visualViewport?.addEventListener("resize", measure)
    return () => {
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
      window.visualViewport?.removeEventListener("resize", measure)
    }
  }, [anchor, shownLabel, view, month])

  function showMonth(date: string) {
    setMonth(monthStart(date))
  }

  function moveFocus(date: string) {
    const next = clamp(date)
    setGridFocus(true)
    setFocusDate(next)
    if (monthStart(next) !== month) showMonth(next)
  }

  function stepMonth(step: -1 | 1) {
    const next = shiftAnchorDate(month, "month", step)
    setGridFocus(false)
    showMonth(next)
    setFocusDate(clamp(shiftAnchorDate(focusDate, "month", step)))
  }

  const thisYear = currentPracticeYear()
  const years = pickerYears({ thisYear, min, max, saved: value })
  const shownYear = Number(month.slice(0, 4))

  function openYears() {
    setView("years")
    setListFocus(Math.max(0, years.indexOf(shownYear)))
  }

  function openMonths(year: number) {
    setListYear(year)
    setView("months")
    setListFocus(year === shownYear ? Number(month.slice(5, 7)) - 1 : 0)
  }

  function chooseMonth(monthIndex: number) {
    const chosen = formatPartialDate({ year: listYear, month: monthIndex + 1, day: 1 })
    setView("days")
    showMonth(chosen)
    setGridFocus(true)
    setFocusDate(clamp(chosen))
  }

  const previousAllowed = monthAllowed(shiftAnchorDate(month, "month", -1))
  const nextAllowed = monthAllowed(shiftAnchorDate(month, "month", 1))

  const panel = (
    <div
      ref={rootRef}
      id={id}
      role="group"
      aria-labelledby={labelledBy}
      data-date-picker=""
      className={datePickerLook}
      style={{
        top: place?.top ?? 0,
        left: place?.left ?? 0,
        right: place?.right,
        maxHeight: place?.maxHeight,
        opacity: place ? 1 : 0,
      }}
    >
      <div className="flex flex-col">
        <div className={`flex min-h-11 items-center justify-between gap-2 ${besideLook}`}>
          <span id={headingId} className="sr-only">
            {formatMonth(month)}
          </span>
          <Button
            kind="secondary"
            aria-label={view === "days" ? `${formatMonth(month)}, choose a year and month` : "Back to the days"}
            onClick={() => (view === "days" ? openYears() : setView("days"))}
          >
            <span className="inline-flex items-center gap-1">
              {view === "months" ? String(listYear) : formatMonth(month)}
              <ChevronDown aria-hidden className="size-4" />
            </span>
          </Button>
          {view === "days" ? (
            <span className="flex items-center gap-1">
              <IconButton name="Previous month" disabled={!previousAllowed} onClick={() => stepMonth(-1)}>
                <ChevronLeft aria-hidden />
              </IconButton>
              <IconButton name="Next month" disabled={!nextAllowed} onClick={() => stepMonth(1)}>
                <ChevronRight aria-hidden />
              </IconButton>
            </span>
          ) : null}
        </div>

        <div className={datePickerBodyLook} data-picker-body="">
          {view === "days" ? (
            <MonthGrid
              id={listId}
              month={month}
              selected={value || undefined}
              today={today}
              focusDate={focusDate}
              isAllowed={isAllowed}
              labelledBy={headingId}
              autoFocus={gridFocus}
              onFocusDate={moveFocus}
              onPick={onPick}
            />
          ) : view === "years" ? (
            <ChoiceList
              id={listId}
              label="Years"
              columns={4}
              focusIndex={listFocus}
              onFocusIndex={setListFocus}
              choices={years.map((year) => ({
                key: String(year),
                text: String(year),
                chosen: year === shownYear,
                allowed: (!min || Number(min.slice(0, 4)) <= year) && (!max || Number(max.slice(0, 4)) >= year),
              }))}
              onPick={(index) => openMonths(years[index]!)}
            />
          ) : (
            <ChoiceList
              id={listId}
              label={`Months of ${listYear}`}
              columns={3}
              focusIndex={listFocus}
              onFocusIndex={setListFocus}
              choices={MONTH_LABELS.map((name, index) => {
                const first = formatPartialDate({ year: listYear, month: index + 1, day: 1 })
                return {
                  key: name,
                  text: name,
                  chosen: monthStart(first) === month,
                  allowed: monthAllowed(first),
                }
              })}
              onPick={chooseMonth}
            />
          )}
        </div>

        <div className={`flex min-h-11 items-center justify-between gap-2 ${besideLook}`}>
          {isAllowed(today) ? (
            <Button kind="secondary" onClick={() => onPick(today)}>
              Today
            </Button>
          ) : (
            <span />
          )}
          {canClear ? (
            <Button kind="secondary" onClick={() => onPick("")}>
              Clear
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )

  return createPortal(panel, document.body)
}
