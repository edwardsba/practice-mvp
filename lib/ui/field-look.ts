/**
 * Every field look (FD-2, FD-3, FD-7, FD-9). Height, corners, border, padding,
 * text size, focus, error, disabled and locked live here. The base never sets
 * fill, border colour, text colour, padding, height or appearance. Each look
 * gets its fill and its border colour from exactly one place.
 */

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
export const fieldErrorLook = "border-destructive focus-visible:border-ring"

/** Date box keeps the look it already had. */
export const fieldDateLook = "box-border max-w-full appearance-none text-left"

/** File box. */
export const fieldFileLook =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border px-3 text-base lg:text-sm"

export const fieldFileDisabledLook = "cursor-not-allowed"

/** Answer row (FD-4, FD-6). Border colour comes from plain, selected or error. */
export const fieldAnswerRowLook =
  "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors"

export const fieldAnswerRowPlainLook = "border-input hover:bg-muted/60"

export const fieldAnswerRowSelectedLook = "border-primary bg-primary/5"

export const fieldAnswerRowDisabledLook = "cursor-not-allowed"

export const fieldAnswerTextLook = "text-base leading-snug lg:text-sm"

export const fieldTickRowLook =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 transition-colors hover:bg-muted/60 has-[:checked]:border-primary has-[:checked]:bg-primary/5"

export const fieldTickRowPlainLook = "border-input"

/** Square tick and round choice. */
export const fieldTickBoxLook = "size-4 shrink-0 rounded-sm border border-muted-foreground"

export const fieldRadioLook =
  "aspect-square size-4 shrink-0 rounded-full border border-muted-foreground text-primary shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"

export const fieldChoiceLook =
  "peer size-4 shrink-0 rounded-[4px] border border-input shadow-xs transition-shadow outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:bg-input/30"

/** Session notes long text. Inline is its own look, with no box. */
export const fieldLongInlineLook = "h-full min-h-[280px] resize-none border-0 p-0 shadow-none focus-visible:ring-0"

export const fieldLongExpandedLook = "min-h-0 flex-1 resize-none"

/** Typing in a document (FD-14). No box. */
export const fieldDocumentLook =
  "w-full resize-none overflow-hidden whitespace-pre-wrap rounded-md border border-transparent bg-transparent p-0 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground hover:border-input/50 focus-visible:border-input focus-visible:ring-3 focus-visible:ring-ring/50 print:border-none print:p-0 print:shadow-none"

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

export function fieldTickLook(options?: { error?: boolean }): string {
  return [fieldTickRowLook, options?.error ? fieldErrorLook : fieldTickRowPlainLook].join(" ")
}

/** Every combination the look file can draw, for the guard. */
export function fieldLookCombinations(): { name: string; parts: string[] }[] {
  return [
    { name: "box", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldFillLook, fieldBorderLook] },
    { name: "box error", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldFillLook, fieldErrorLook] },
    { name: "dropdown", parts: [fieldBaseLook, fieldLineLook, fieldFillLook, fieldBorderLook, fieldDropdownLook, fieldDropdownEmptyLook] },
    { name: "dropdown error", parts: [fieldBaseLook, fieldLineLook, fieldFillLook, fieldErrorLook, fieldDropdownLook, fieldDropdownEmptyLook] },
    { name: "long box", parts: [fieldBaseLook, fieldLongLook, fieldPadLook, fieldFillLook, fieldBorderLook] },
    { name: "long box error", parts: [fieldBaseLook, fieldLongLook, fieldPadLook, fieldFillLook, fieldErrorLook] },
    { name: "date", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldFillLook, fieldBorderLook, fieldDateLook] },
    { name: "locked", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldLockedLook, fieldBorderLook] },
    { name: "locked error", parts: [fieldBaseLook, fieldLineLook, fieldPadLook, fieldLockedLook, fieldErrorLook] },
    { name: "inline long text", parts: [fieldLongInlineLook] },
    { name: "expanded long text", parts: [fieldBaseLook, fieldPadLook, fieldFillLook, fieldBorderLook, fieldLongExpandedLook] },
    { name: "answer row", parts: [fieldAnswerRowLook, fieldAnswerRowPlainLook] },
    { name: "answer row selected", parts: [fieldAnswerRowLook, fieldAnswerRowSelectedLook] },
    { name: "answer row error", parts: [fieldAnswerRowLook, fieldErrorLook] },
    { name: "tick row", parts: [fieldTickRowLook, fieldTickRowPlainLook] },
    { name: "tick row error", parts: [fieldTickRowLook, fieldErrorLook] },
    { name: "file", parts: [fieldFileLook, fieldBorderLook] },
    { name: "file error", parts: [fieldFileLook, fieldErrorLook] },
  ]
}
