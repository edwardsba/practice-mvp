/**
 * Every field look (FD-2, FD-3, FD-7, FD-9). Height, corners, border, padding,
 * text size, focus, error, disabled and locked live here. The base and a
 * variation never set the same thing. Nothing else writes how a field looks.
 */

/** Shared box without height, border colour, or dropdown extras. */
export const fieldBaseLook =
  "flex w-full min-w-0 rounded-lg border bg-transparent shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 text-base lg:text-sm dark:bg-input/30"

/** Horizontal padding of a text box. */
export const fieldPadLook = "px-2.5"

/** One-line height and vertical padding. */
export const fieldLineLook = "h-11 min-h-11 py-1"

/** Border colour of an ordinary field. */
export const fieldBorderLook = "border-input"

/** Dropdown: native arrow hidden, room for the shared arrow. */
export const fieldDropdownLook = "appearance-none pl-2.5 pr-8"

export const fieldDropdownArrowLook =
  "pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"

/** Long text box. */
export const fieldLongLook = "min-h-24 py-2"

/** Locked field (FD-9). */
export const fieldLockedLook = "bg-muted text-foreground"

/** Error border. */
export const fieldErrorLook = "border-destructive"

/** Empty dropdown words. */
export const fieldEmptyLook = "text-muted-foreground"

export const fieldFilledLook = "text-foreground"

/** Date box keeps the look it already had. */
export const fieldDateLook = "box-border max-w-full appearance-none text-left"

/** File box. */
export const fieldFileLook =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-input px-3 text-base lg:text-sm"

export const fieldFileDisabledLook = "cursor-not-allowed"

/** Answer row, plain and selected (FD-4, FD-6). */
export const fieldAnswerRowLook =
  "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors"

export const fieldAnswerRowPlainLook = "border-input hover:bg-muted/60"

export const fieldAnswerRowSelectedLook = "border-primary bg-primary/5"

export const fieldAnswerRowDisabledLook = "cursor-not-allowed"

export const fieldAnswerTextLook = "text-base leading-snug lg:text-sm"

export const fieldTickRowLook =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-input px-3 py-3 transition-colors hover:bg-muted/60 has-[:checked]:border-primary has-[:checked]:bg-primary/5"

/** Square tick and round choice. */
export const fieldTickBoxLook = "size-4 shrink-0 rounded-sm border border-muted-foreground"

export const fieldRadioLook =
  "aspect-square size-4 shrink-0 rounded-full border border-muted-foreground text-primary shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"

export const fieldChoiceLook =
  "peer size-4 shrink-0 rounded-[4px] border border-input shadow-xs transition-shadow outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:bg-input/30"

/** Session notes long text. */
export const fieldLongInlineLook = "h-full min-h-[280px] resize-none border-0 p-0 shadow-none focus-visible:ring-0"

export const fieldLongExpandedLook = "min-h-0 flex-1 resize-none"

/** Typing in a document (FD-14). No box. */
export const fieldDocumentLook =
  "w-full resize-none overflow-hidden whitespace-pre-wrap rounded-md border border-transparent bg-transparent p-0 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground hover:border-input/50 focus-visible:border-input focus-visible:ring-3 focus-visible:ring-ring/50 print:border-none print:p-0 print:shadow-none"

export function fieldBoxLook(options?: { error?: boolean; locked?: boolean; empty?: boolean }): string {
  return [
    fieldBaseLook,
    fieldLineLook,
    fieldPadLook,
    fieldBorderLook,
    options?.locked ? fieldLockedLook : "",
    options?.error ? fieldErrorLook : "",
    options?.empty ? fieldEmptyLook : "",
  ]
    .filter(Boolean)
    .join(" ")
}

export function fieldSelectLook(options?: { error?: boolean; empty?: boolean }): string {
  return [
    fieldBaseLook,
    fieldLineLook,
    fieldBorderLook,
    fieldDropdownLook,
    options?.error ? fieldErrorLook : "",
    options?.empty ? fieldEmptyLook : "",
  ]
    .filter(Boolean)
    .join(" ")
}

export function fieldLongBoxLook(options?: { error?: boolean }): string {
  return [fieldBaseLook, fieldLongLook, fieldPadLook, fieldBorderLook, options?.error ? fieldErrorLook : ""]
    .filter(Boolean)
    .join(" ")
}
