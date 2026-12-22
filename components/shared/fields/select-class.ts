/** Shared control look (FD-3): 44 px, 16 px text on phones, 8 px corner. */
export const selectClassName =
  "flex h-11 min-h-11 w-full min-w-0 appearance-none rounded-lg border border-input bg-transparent py-1 pl-2.5 pr-8 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 lg:text-sm dark:bg-input/30"

/** 16 px below the lg breakpoint so mobile browsers do not zoom on focus (FD-3, PH-3). */
export const mobileControlClassName = "min-h-11 w-full rounded-lg text-base lg:text-sm"

/** Square tick box used by TickField, MultiChoiceField and table ticks. */
export const tickBoxClassName = "size-4 shrink-0 rounded-sm border border-muted-foreground"

/** Locked control (FD-9): grey fill, readable dark text, not faded. */
export const lockedControlClassName =
  "flex min-h-11 w-full min-w-0 rounded-lg border border-input bg-muted px-2.5 py-1 text-base text-foreground shadow-xs outline-none lg:text-sm"
