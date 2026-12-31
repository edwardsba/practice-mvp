/**
 * Every field look (FD-2, FD-3, FD-7, FD-9). Height, corners, border, padding,
 * text size, focus, error, disabled and locked live here. The base never sets
 * fill, border colour, text colour, padding, height or appearance. Each look
 * gets its fill and its border colour from exactly one place.
 */

import { fieldErrorBorderLook } from "@/lib/ui/message-look"

/** Shared box. No fill, border colour, text colour, padding, height or appearance. */
export const fieldBaseLook =
  "flex w-full min-w-0 rounded-lg border shadow-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 text-base lg:text-sm"

/** Ordinary fill. Locked uses the locked fill instead. */
export const fieldFillLook = "bg-transparent dark:bg-input/30"

/** Horizontal padding of a text box. */
export const fieldPadLook = "px-2.5"

/** One-line height and vertical padding. */
export const fieldLineLook = "h-11 min-h-11 py-1"

/** Border colour of an ordinary field. Error and selected use their own. */
export const fieldBorderLook = "border-input focus-visible:border-ring"

/** Dropdown: native arrow hidden, room for the shared arrow. */
export const fieldDropdownLook = "appearance-none pl-2.5 pr-8"

/** Empty words, when the chosen option is the empty value. */
export const fieldDropdownEmptyLook =
  "text-foreground has-[option[value='']:checked]:text-muted-foreground"

export const fieldDropdownArrowLook =
  "pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"

/** Long text box. */
export const fieldLongLook = "min-h-24 py-2"

/** Locked field (FD-9). */
export const fieldLockedLook = "bg-muted text-foreground"

/** Error border. Replaces the ordinary border colour. */
export const fieldErrorLook = fieldErrorBorderLook

/** Date box (DT-8): the same box as every field, a button-like box with the date and an icon. */
export const fieldDateLook =
  "cursor-pointer items-center justify-between gap-2 text-left aria-disabled:cursor-not-allowed aria-disabled:opacity-50"

/** Date box words: the date, or "Select a date" in the empty dropdown grey. */
export const fieldDateValueLook = "min-w-0 truncate text-foreground"
export const fieldDateEmptyLook = "min-w-0 truncate text-muted-foreground"

export const fieldDateIconLook = "pointer-events-none size-4 shrink-0 text-muted-foreground"

/** Picker box (FD-16): the same box, but it grows for a long name and the line under it. */
export const fieldPickerLook =
  "min-h-11 cursor-pointer items-center justify-between gap-2 py-2 text-left"
export const fieldPickerIconLook = "pointer-events-none size-4 shrink-0 text-muted-foreground"

/** The open picker: white, thin border, the shared popover corners and shadow. */
export const datePickerLook =
  "fixed z-[60] flex flex-col overflow-y-auto overscroll-contain rounded-lg border bg-popover p-2 text-popover-foreground shadow-md"

/**
 * The days, the years and the months all take this height: the weekday row
 * (32 px) and six weeks of 44 px. The picker's top row never moves.
 */
export const datePickerBodyLook = "h-74 shrink-0 overflow-y-auto"

/** Weekday names over the month grid. */
export const monthGridHeadLook = "flex h-8 items-center justify-center text-xs font-medium text-muted-foreground"

/** One week: seven equal columns. */
export const monthGridWeekLook = "grid grid-cols-7"

/** One day: 44 px high, an equal share of the width. */
export const monthGridCellLook =
  "flex h-11 min-w-0 cursor-pointer items-center justify-center outline-none aria-disabled:cursor-not-allowed [&:focus-visible>span]:ring-3 [&:focus-visible>span]:ring-ring/50"

/** The number in its circle. Chosen is filled, today has a thin outline, a day that is both is filled. */
export const monthGridDayLook = "mx-auto flex size-9 items-center justify-center rounded-full text-base lg:text-sm"
export const monthGridDayChosenLook = "bg-primary text-primary-foreground"
export const monthGridDayTodayLook = "border border-foreground"
export const monthGridDayPlainLook = "hover:bg-muted"
/** A day of the months either side, or one that can't be picked. */
export const monthGridDayMutedLook = "text-muted-foreground"
export const monthGridDayBlockedLook = "line-through opacity-60 hover:bg-transparent"

/** A year or a month in the picker's lists. */
export const datePickerChoiceLook =
  "flex h-11 cursor-pointer items-center justify-center rounded-lg text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:text-sm"
export const datePickerChoiceChosenLook = "bg-primary text-primary-foreground"
export const datePickerChoicePlainLook = "hover:bg-muted"
export const datePickerChoiceBlockedLook =
  "cursor-not-allowed text-muted-foreground line-through opacity-60 hover:bg-transparent"

/** File box. */
export const fieldFileLook =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border px-3 text-base lg:text-sm"

export const fieldFileDisabledLook = "cursor-not-allowed"

/** Answer row (FD-4, FD-6). One row for a circle or a tick. Border colour comes from plain, selected or error. */
export const fieldAnswerRowLook =
  "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors"

export const fieldAnswerRowPlainLook = "border-input hover:bg-muted/60"

export const fieldAnswerRowSelectedLook = "border-primary bg-primary/5"

export const fieldAnswerRowDisabledLook = "cursor-not-allowed"

export const fieldAnswerTextLook = "text-base leading-snug lg:text-sm"

/** Place for the circle or tick: one line of the words, content centred. */
export const fieldAnswerControlLook =
  "flex h-[1lh] shrink-0 items-center text-base leading-snug lg:text-sm"

/** Square tick and round choice. Block, so nothing inside can move them. */
export const fieldTickBoxLook = "block size-4 shrink-0 rounded-sm border border-muted-foreground"

export const fieldRadioLook =
  "block aspect-square size-4 shrink-0 rounded-full border border-muted-foreground text-primary shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"

/** Session notes long text. Inline is its own look, with no box. */
export const fieldLongInlineLook = "block w-full min-h-[160px] read-only:min-h-0 text-base leading-relaxed lg:text-sm resize-none overflow-hidden border-0 p-0 shadow-none outline-none focus-visible:ring-0"

export const fieldLongExpandedLook = "min-h-0 flex-1 resize-none"

/**
 * The size of anything typed (PH-3). Under 16 px, an iPhone zooms the whole page in and
 * leaves it there, which pushes the buttons off the screen.
 */
export const fieldTypedTextLook = "text-base lg:text-sm"

/** Typing in a document (FD-14). No box. */
export const fieldDocumentLook =
  "w-full resize-none overflow-hidden whitespace-pre-wrap rounded-md border border-transparent bg-transparent p-0 text-base leading-relaxed lg:text-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-input/50 focus-visible:border-input focus-visible:ring-3 focus-visible:ring-ring/50 print:border-none print:p-0 print:shadow-none"

function borderColour(error?: boolean): string {
  return error ? fieldErrorLook : fieldBorderLook
}

export function fieldBoxLook(options?: { error?: boolean; locked?: boolean }): string {
  return [
    fieldBaseLook,
    fieldLineLook,
    fieldPadLook,
    options?.locked ? "" : fieldFillLook,
    options?.locked ? fieldLockedLook : "",
    borderColour(options?.error),
  ]
    .filter(Boolean)
    .join(" ")
}

export function fieldPickerBoxLook(options?: { error?: boolean }): string {
  return [fieldBaseLook, fieldPadLook, fieldFillLook, borderColour(options?.error), fieldPickerLook].join(" ")
}

/** A row in the choosing step: the same row as an answer, for tapping. */
export function fieldPickerRowLook(options?: { selected?: boolean; disabled?: boolean }): string {
  return `${fieldAnswerLook(options)} w-full items-center text-left`
}

export function fieldSelectLook(options?: { error?: boolean }): string {
  return [
    fieldBaseLook,
    fieldLineLook,
    fieldFillLook,
    borderColour(options?.error),
    fieldDropdownLook,
    fieldDropdownEmptyLook,
  ].join(" ")
}

export function fieldLongBoxLook(options?: { error?: boolean; expanded?: boolean }): string {
  return [
    fieldBaseLook,
    options?.expanded ? "" : fieldLongLook,
    fieldPadLook,
    fieldFillLook,
    borderColour(options?.error),
    options?.expanded ? fieldLongExpandedLook : "",
  ]
    .filter(Boolean)
    .join(" ")
}

export function fieldFileBoxLook(options?: { error?: boolean; disabled?: boolean }): string {
  return [fieldFileLook, borderColour(options?.error), options?.disabled ? fieldFileDisabledLook : ""]
    .filter(Boolean)
    .join(" ")
}

export function fieldAnswerLook(options?: { selected?: boolean; error?: boolean; disabled?: boolean }): string {
  return [
    fieldAnswerRowLook,
    options?.disabled ? fieldAnswerRowDisabledLook : "",
    options?.error ? fieldErrorLook : options?.selected ? fieldAnswerRowSelectedLook : fieldAnswerRowPlainLook,
  ]
    .filter(Boolean)
    .join(" ")
}

/** Every combination the look file can draw, for the guard. */
export function fieldLookCombinations(): { name: string; parts: string[] }[] {
  return [
    { name: "box", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldFillLook, fieldBorderLook] },
    { name: "box error", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldFillLook, fieldErrorLook] },
    { name: "picker", parts: [fieldBaseLook, fieldPadLook, fieldFillLook, fieldBorderLook, fieldPickerLook] },
    { name: "dropdown", parts: [fieldBaseLook, fieldLineLook, fieldFillLook, fieldBorderLook, fieldDropdownLook, fieldDropdownEmptyLook] },
    { name: "dropdown error", parts: [fieldBaseLook, fieldLineLook, fieldFillLook, fieldErrorLook, fieldDropdownLook, fieldDropdownEmptyLook] },
    { name: "long box", parts: [fieldBaseLook, fieldLongLook, fieldPadLook, fieldFillLook, fieldBorderLook] },
    { name: "long box error", parts: [fieldBaseLook, fieldLongLook, fieldPadLook, fieldFillLook, fieldErrorLook] },
    { name: "date", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldFillLook, fieldBorderLook, fieldDateLook] },
    { name: "locked", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldLockedLook, fieldBorderLook] },
    { name: "locked error", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldLockedLook, fieldErrorLook] },
    { name: "inline long text", parts: [fieldLongInlineLook] },
    { name: "document text", parts: [fieldDocumentLook] },
    { name: "expanded long text", parts: [fieldBaseLook, fieldPadLook, fieldFillLook, fieldBorderLook, fieldLongExpandedLook] },
    { name: "answer row", parts: [fieldAnswerRowLook, fieldAnswerRowPlainLook] },
    { name: "answer row selected", parts: [fieldAnswerRowLook, fieldAnswerRowSelectedLook] },
    { name: "answer row error", parts: [fieldAnswerRowLook, fieldErrorLook] },
    { name: "answer control", parts: [fieldAnswerControlLook] },
    { name: "file", parts: [fieldFileLook, fieldBorderLook] },
    { name: "file error", parts: [fieldFileLook, fieldErrorLook] },
  ]
}
