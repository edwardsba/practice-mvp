import { linkTextClass } from "@/lib/ui/status-colours"

/**
 * Every button look (BT-1). Height, padding, corners, text size, colours and
 * borders live here. Shared parts and the named exceptions in BT-11 read these
 * strings. Nothing else writes how a button looks.
 */

export const BUTTON_HEIGHT_PX = 44

/**
 * Shared 44 px control. Height, padding, corners and wrapping live here.
 * Width, border colour and fill belong to the kind, or to the row that
 * places the button. The base and a kind never set the same thing.
 */
export const buttonBaseLook =
  "inline-flex min-h-11 max-w-full min-w-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-center text-sm font-medium break-words [overflow-wrap:anywhere] whitespace-normal transition-all outline-none select-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

/** Beside something on the same line, such as one entry of a list: only as wide as its words. */
export const besideLook = "[&>*]:w-auto"

/** Words sit in a box that may shrink, so one long word wraps inside the padding. */
export const buttonLabelLook = "min-w-0"

export const buttonKindLook = {
  main: "w-full sm:w-auto border-transparent bg-primary text-primary-foreground hover:bg-primary/80 focus-visible:border-ring focus-visible:ring-ring/50",
  secondary:
    "w-full sm:w-auto border-border bg-background hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
  delete:
    "w-full sm:w-auto border-transparent bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30",
  add: "w-full border-dashed border-border bg-background hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50",
} as const

export type ButtonKind = keyof typeof buttonKindLook

export function buttonLook(kind: ButtonKind): string {
  return `${buttonBaseLook} ${buttonKindLook[kind]}`
}

/** Icon-only control such as ×. 44 px tap area. */
export const iconButtonLook =
  "relative inline-flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4"

/**
 * Card corner: 28 px look, 44 px tap area (PG-7, PG-8). Its words stay on one
 * line, so they can never spill out of the button. The heading wraps instead.
 */
export const cardCornerLook =
  "relative inline-flex h-7 min-h-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-2.5 text-[0.8rem] font-medium whitespace-nowrap after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']"

export const cardCornerIconLook =
  "relative inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] [&_svg]:size-4"

/** Back arrow above the header (PG-2). */
export const backButtonLook =
  "mb-1 -ml-2 inline-flex min-h-11 max-w-full min-w-0 items-center justify-center rounded-lg px-2.5 text-sm font-medium break-words [overflow-wrap:anywhere] hover:bg-muted"

/** Dialog and sheet close. */
export const overlayCloseLook =
  "absolute inline-flex size-11 items-center justify-center rounded-lg opacity-70 hover:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50"

/**
 * Button row (BT-8), the same order at every width: main on the right. On a phone two
 * buttons share the line equally. When the words of one don't fit in half, each takes
 * a line of its own, main on top: a wrapped row is drawn from the bottom up. Remove has
 * its own line underneath, and is at the far left from 640 px.
 */
export const buttonRowLook = "flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-end sm:gap-2"

export const buttonRowPairLook =
  "flex min-w-0 flex-wrap-reverse gap-2 sm:order-2 sm:items-center sm:justify-end"

/** Half the line, or all of it when alone or when the words need it. A button fills its slot, also in a small form of its own. */
const slotLook =
  "min-w-fit flex-[1_1_calc(50%-0.25rem)] sm:flex-none [&>*]:w-full sm:[&>*]:w-auto [&>form>[data-shared-button]]:w-full sm:[&>form>[data-shared-button]]:w-auto"

export const buttonRowMainSlotLook = `order-2 ${slotLook}`

export const buttonRowSecondarySlotLook = `order-1 ${slotLook}`

export const buttonRowRemoveSlotLook =
  "w-full min-w-0 [&>*]:w-full sm:order-1 sm:mr-auto sm:w-auto sm:[&>*]:w-auto"

export const addButtonWrapLook = "w-full min-w-0"

/** Page header action: full width on a phone, natural width from 640 px. */
export const pageHeaderActionLook =
  "w-full sm:w-auto sm:shrink-0 [&>*]:w-full sm:[&>*]:w-auto"

/** Purple client answer buttons (part 4). Colours stay in status-colours. */
export const clientAnswerButtonLook =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted"

/** ⊕ and tree choices (part 4). */
export const treeAddButtonLook =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full"

export const treeAddChoiceLook =
  "inline-flex min-h-11 items-center rounded-md px-3 text-sm"

/** Yes / No and answer rows (part 4) keep the field kit look. */
export const answerRowButtonLook = "min-h-11"

/** Calendar controls and appointments drawn on it (part 4). */
export const calendarControlLook =
  "inline-flex min-h-8 items-center justify-center rounded-lg border border-border bg-background px-2.5 text-sm font-medium"

export const calendarIconLook =
  "inline-flex size-8 items-center justify-center rounded-lg border border-border bg-background"

export const calendarViewLook =
  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors"

export const calendarViewActiveLook = "bg-primary text-primary-foreground"

export const calendarViewIdleLook = "text-muted-foreground hover:text-foreground"

export const calendarControlActiveLook =
  "inline-flex min-h-8 items-center justify-center rounded-lg border border-transparent bg-primary px-2.5 text-sm font-medium text-primary-foreground"

export const calendarPlusLook =
  "inline-flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"

/** Tappable rows, cards, folding headings, Still to ask, picker results. */
export const tappableRowLook = "min-h-11 w-full text-left"

/** Progress chips. */
export const progressChipLook = "inline-flex items-center justify-center"

/** App menu and dropdown triggers. */
export const appMenuButtonLook =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-2.5 text-sm font-medium hover:bg-muted"

/** A filter over a list (LS-7). */
export const filterButtonLook =
  "inline-flex min-h-11 items-center justify-center rounded-lg border px-3 text-sm font-medium"

export const filterButtonActiveLook =
  "border-transparent bg-primary text-primary-foreground"

export const filterButtonIdleLook = "border-border bg-background"

/** Letter editor toolbar. */
export const letterToolbarButtonLook =
  "inline-flex h-8 items-center justify-center rounded-lg border px-2.5 text-sm font-medium"

export const letterToolbarActiveLook =
  "border-transparent bg-primary text-primary-foreground"

export const letterToolbarIdleLook = "border-border bg-background"

/** Email template variable chips. */
export const emailChipLook =
  "inline-flex min-h-8 items-center rounded-lg border border-border bg-background px-2.5 text-sm font-medium hover:bg-muted disabled:pointer-events-none disabled:opacity-50"

/** Blue words that open something, and nothing more (BT-5). */
export const panelTextLinkLook = `inline-flex min-h-11 items-center text-sm font-medium ${linkTextClass}`
