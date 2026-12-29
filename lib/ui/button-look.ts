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

/** Words sit in a box that may shrink, so one long word wraps inside the padding. */
export const buttonLabelLook = "min-w-0"

export const buttonKindLook = {
  main: "w-auto border-transparent bg-primary text-primary-foreground hover:bg-primary/80 focus-visible:border-ring focus-visible:ring-ring/50",
  secondary:
    "w-auto border-border bg-background hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
  delete:
    "w-auto border-transparent bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30",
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
 * Button row (BT-8). Under 640 px: stacked, full width, main on top, remove
 * at the bottom with a clear gap. From 640 px: remove far left, secondary,
 * main far right. data-button-slot is set by ButtonRow.
 */
export const buttonRowLook =
  "flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end"

/** A button fills its slot on a phone, also when it has a small form of its own. */
const fillSlotLook =
  "[&>*]:w-full sm:[&>*]:w-auto [&>form>[data-shared-button]]:w-full sm:[&>form>[data-shared-button]]:w-auto"

export const buttonRowMainSlotLook = `order-1 w-full min-w-0 sm:order-3 sm:w-auto ${fillSlotLook}`

export const buttonRowSecondarySlotLook =
  `order-2 flex w-full min-w-0 flex-col gap-2 sm:order-2 sm:w-auto sm:flex-row sm:flex-wrap ${fillSlotLook}`

export const buttonRowRemoveSlotLook =
  `order-3 mt-4 w-full min-w-0 sm:order-1 sm:mt-0 sm:mr-auto sm:w-auto ${fillSlotLook}`

/**
 * The same row at the foot of a full-size view (BT-12): one line on a phone, so
 * what is being looked at keeps the height. From 640 px it is the ordinary row.
 */
export const oneLineRowLook = "flex min-w-0 flex-row items-center gap-2 sm:flex-wrap sm:justify-end"

export const oneLineMainSlotLook = `order-1 min-w-0 flex-1 sm:order-3 sm:flex-none ${fillSlotLook}`

export const oneLineSecondarySlotLook = `order-2 flex min-w-0 flex-1 gap-2 sm:order-2 sm:flex-none ${fillSlotLook}`

export const moreActionsLook = {
  stacked: `order-2 flex w-full min-w-0 flex-col gap-2 sm:order-2 sm:w-auto sm:flex-row sm:flex-wrap ${fillSlotLook}`,
  oneLine: "hidden min-w-0 gap-2 sm:order-1 sm:flex sm:flex-wrap",
  menu: "order-3 shrink-0 sm:hidden",
}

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

/** Appointments list filters. */
export const filterButtonLook =
  "inline-flex min-h-8 items-center justify-center rounded-lg border px-2.5 text-sm font-medium"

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
