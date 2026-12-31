/**
 * Every message look (MS). Colours come from statusColours. Shared message
 * parts and the field error outline read these strings. Nothing else writes
 * how a message looks. Message lines stay off the printed page.
 */

import { statusColours } from "@/lib/ui/status-colours"

const noPrint = "no-print"

const wrap = "[overflow-wrap:anywhere]"

/** Kind 1: one red line under the field. */
export const fieldErrorLook = `no-print text-[13px] leading-snug ${wrap} ${statusColours.problem.line}`

/** Kind 2: one red line directly above the buttons. */
export const actionErrorLook = `no-print text-sm ${wrap} ${statusColours.problem.line}`

/** Kind 3 and 4: the notice box. */
export const noticeAttentionLook = `no-print px-3 py-2 text-sm ${wrap} ${statusColours.attention.soft}`

export const noticeProblemLook = `no-print px-3 py-2 text-sm ${wrap} ${statusColours.problem.soft}`

/** Kind 5: one small grey line where the person pressed. */
export const statusLineLook = `no-print text-sm text-muted-foreground ${wrap}`

/** Kind 6: one grey line. Empty lines stay on the printed page. */
export const emptyLineLook = `text-sm text-muted-foreground ${wrap}`

/** Kind 7: the banner that says it's done. */
export const doneBannerLook = `pointer-events-auto flex w-full max-w-lg items-center gap-2 pr-1 pl-3 text-sm shadow-md ${wrap} ${statusColours.done.soft}`

/** Red outline on a missed field or question (kind 1). */
export const fieldErrorBorderLook = "border-destructive focus-visible:border-ring"

export const questionErrorOutlineLook = "border-destructive outline outline-2 outline-destructive/70"

export const questionErrorOutlineOnlyLook = "outline outline-2 outline-destructive/70"

/** Required mark beside a label. Not a message. */
export const requiredStarLook = statusColours.problem.line!

void noPrint
