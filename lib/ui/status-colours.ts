/**
 * Shared status colours — one meaning each.
 * See AGENTS.md "Colours: one meaning each."
 *
 * All Tailwind palette classes for these meanings live here so the rest of
 * the app imports these strings instead of writing amber-/emerald-/etc.
 *
 * Contrast (approx WCAG AA for small text, ≥4.5:1):
 * | Name      | Light text on bg                         | Dark text on bg                          |
 * |-----------|------------------------------------------|------------------------------------------|
 * | neutral   | neutral-800 on neutral-50 ≈ 14.5:1       | neutral-100 on neutral-900 ≈ 14.5:1      |
 * | attention | amber-950 on amber-50 ≈ 12.6:1           | amber-100 on amber-950 ≈ 11.8:1          |
 * | done      | emerald-900 on emerald-50 ≈ 8.6:1        | emerald-100 on emerald-950 ≈ 10.4:1      |
 * | problem   | red-900 on red-50 ≈ 8.3:1                | red-100 on red-950 ≈ 10.1:1              |
 * | client    | violet-950 on violet-50 ≈ 12.6:1         | violet-100 on violet-950 ≈ 11.6:1        |
 * | links     | blue-700 on white ≈ 5.5:1                | blue-300 on neutral-950 ≈ 8.6:1          |
 * Neutral vs attention also differ in lightness (neutral-800 vs amber-950 text;
 * cool grey vs warm amber backgrounds). Blue is reserved for links only.
 */

export type StatusColourName = "neutral" | "attention" | "done" | "problem" | "client"

export type StatusColourStyles = {
  /** Soft notice / tag box: background, border, text. */
  soft: string
  /** Compact pill or inline badge. */
  pill: string
  /** Progress chip / number badge. */
  chip: string
  /** Badge component variant body. */
  badge: string
  /** Text-only tone (status pills, inline labels). */
  text: string
  /** A line of words on a plain background. Problem errors use this. */
  line?: string
}

/**
 * Full static class strings (required for Tailwind 4 detection).
 * Do not build these with string concatenation of palette names.
 */
export const statusColours: Record<StatusColourName, StatusColourStyles> = {
  neutral: {
    soft: "rounded-md border border-neutral-300 bg-neutral-50 text-neutral-800 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100",
    pill: "rounded bg-neutral-100 px-1.5 py-0.5 text-xs font-medium text-neutral-800 dark:bg-neutral-800 dark:text-neutral-100",
    chip: "border-neutral-300 bg-neutral-50 text-neutral-800 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100",
    badge:
      "border-neutral-300 bg-neutral-50 text-neutral-800 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100",
    text: "text-neutral-800 dark:text-neutral-200",
  },
  attention: {
    soft: "rounded-md border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100",
    pill: "rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-950 dark:bg-amber-900 dark:text-amber-100",
    chip: "border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100",
    badge:
      "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100",
    text: "text-amber-950 dark:text-amber-100",
  },
  done: {
    soft: "rounded-md border border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100",
    pill: "inline-flex rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
    chip: "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
    text: "text-emerald-900 dark:text-emerald-100",
  },
  problem: {
    soft: "rounded-md border border-red-300 bg-red-50 text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-100",
    pill: "rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-900 dark:bg-red-900 dark:text-red-100",
    chip: "border-red-500 bg-red-50 text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-100",
    badge:
      "border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100",
    text: "text-red-900 dark:text-red-100",
    /** Error line on a plain background. The same red the errors used before MS.1. */
    line: "text-destructive",
  },
  client: {
    soft: "rounded-md border border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-100",
    pill: "rounded bg-violet-100 px-1.5 py-0.5 text-xs font-medium text-violet-950 dark:bg-violet-900 dark:text-violet-100",
    chip: "border-violet-400 bg-violet-50 text-violet-950 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-100",
    badge:
      "border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-100",
    text: "text-violet-950 dark:text-violet-100",
  },
}

/**
 * Links only (BT-5, CL-2). Blue text for a value or name that goes to another page.
 * Underlined on hover. Not a status colour.
 */
export const linkTextClass =
  "text-blue-700 hover:underline dark:text-blue-300"

/** Client "Use client's" / "Use" control on self-report suggestion rows. */
export const clientUseButtonClass =
  "min-h-11 shrink-0 rounded-md bg-violet-700 px-3 text-sm font-medium text-white hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500"

/** Self-report suggestion row shell (Client: … + Use client's / Keep). */
export const clientSuggestionRowClass =
  "flex items-center justify-between gap-2 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1.5 dark:border-violet-700 dark:bg-violet-950"

/** Border-only problem emphasis (e.g. alerts card). */
export const problemBorderClass = "border-red-300 dark:border-red-700"

/** Compact funding / status badge shells. */
export const attentionStatusBadgeClass =
  "inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"

/** Confirmed section chip. Tests compare against this without naming statusColours.done. */
export const doneChipClass = statusColours.done.chip

export const doneStatusBadgeClass =
  "inline-flex rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"

/** Unsaved draft notice under assessment progress chips. */
export const attentionSaveBannerClass =
  "border-b-2 border-amber-400 pb-2 text-sm text-amber-950 dark:border-amber-600 dark:text-amber-100"

/** Pre-filled inline tag (assessment / interview). */
export const attentionPrefilledTagClass =
  "ml-2 align-middle text-xs font-normal text-amber-950 dark:text-amber-100"

/**
 * FM-9 Yes / No button outline when it matches the client's answer
 * (violet on purple lines; amber on yellow check lines).
 */
export const clientAnswerOutlineClass =
  "border-2 border-violet-600 bg-background text-foreground dark:border-violet-400"

export const attentionAnswerOutlineClass =
  "border-2 border-amber-600 bg-background text-foreground dark:border-amber-400"

/** FM-10 tick / cross round controls on a waiting client entry line. */
export const clientEntryActionButtonClass =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-violet-400 text-violet-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-violet-100"

/** FM-10 unplaced-person row on the purple "not placed yet" panel. */
export const clientUnplacedRowClass =
  "flex min-h-12 w-full items-center gap-2 rounded-md border border-violet-300 bg-background px-3 py-2 text-left text-sm font-medium text-violet-950 dark:border-violet-600 dark:text-violet-100"

/**
 * Client-form progress chip / number badge for the page you're on (CP-10).
 * Solid primary with light text and a soft ring — wins over status colours.
 */
export const currentProgressChipClass =
  "border-primary bg-primary text-primary-foreground ring-2 ring-primary/30"

/**
 * Relationship / history tree left-bar colours (not status meanings).
 * See AGENTS.md — "Trees and panels: one look."
 */
export const treeBarColours = {
  /** Level 2 — relationship / issue / single event (4 px). */
  dark: "#334155",
  /** Level 3 — person / event (2 px). */
  mid: "#7c8aa0",
  /** Level 4 — child of a person / sub-event (2 px). */
  light: "#b8c1cf",
} as const

/** Tree line selected fill + title (panel open). */
export const treeSelectedSurfaceClass = "bg-[#dbeafe] text-[#1e3a8a] hover:bg-[#dbeafe]"
export const treeSelectedTitleClass = "text-[#1e3a8a]"

/**
 * Greys, black and white used today. Values are unchanged from the classes
 * they replace (CL-1). Where two jobs use different greys, both stay.
 */
export const documentPaperClass = "bg-white"
export const pdfViewerPageClass = "bg-white"
export const dialogScrimClass = "bg-black/50"
export const sheetScrimClass = "bg-black/10"
export const sidePanelScrimClass = "bg-black/20"
export const interviewSelectedChoiceClass = "bg-neutral-900 text-white"
export const interviewSelectedChoiceOnDarkClass =
  "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
export const interviewSectionNumberClass = "rounded-md border-neutral-900 bg-neutral-900 text-white"
export const answerTagYesClass = "bg-neutral-900 text-white"
export const answerTagNoClass = "bg-neutral-200 text-neutral-700"
export const answerTagNotAskedClass = "border border-dashed border-neutral-400 text-neutral-600"
export const treeInkClass = "text-zinc-900"
export const treeMetaClass = "text-zinc-600"
export const treeLayer4TitleInkClass = "text-zinc-700"
export const treeHoverClass = "hover:bg-zinc-100"
export const treeTagFillClass = "bg-zinc-100"
export const panelGroupHeadingClass = "text-slate-500"
export const fundingProgressClass = "bg-slate-600"
/** Secondary button hover. Same mix the button already used. */
export const buttonSecondaryHoverClass =
  "hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]"
export const fundingStrongBorderClass = "border-2 border-slate-700 bg-background"
export const fundingStrongFillClass = "bg-slate-100 dark:bg-slate-900/60"
export const fundingStrongDividerClass = "border-b border-slate-300 dark:border-slate-700"
export const treeDeceasedBorderClass = "border-2 border-dashed border-[#a1a1aa]"
