/** Shared native select look (FD-3, FD-7): 44 px, 16 px text on phones, arrow visible. */
export const selectClassName =
  "flex min-h-11 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 lg:text-sm dark:bg-input/30"

/** 16 px below the lg breakpoint so mobile browsers do not zoom on focus (FD-3, PH-3). */
export const mobileControlClassName = "min-h-11 text-base lg:text-sm"
