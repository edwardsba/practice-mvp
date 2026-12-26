/**
 * Every message look (MS). Colours come from statusColours. Shared message
 * parts and the field error outline read these strings. Nothing else writes
 * how a message looks.
 */

import { statusColours } from "@/lib/ui/status-colours"

/** Kind 1: one red line under the field. */
export const fieldErrorLook = `text-[13px] leading-snug ${statusColours.problem.text}`

/** Kind 2: one red line directly above the buttons. */
export const actionErrorLook = `text-sm ${statusColours.problem.text}`

/** Kind 3 and 4: the notice box. */
export const noticeAttentionLook = `px-3 py-2 text-sm ${statusColours.attention.soft}`

export const noticeProblemLook = `px-3 py-2 text-sm ${statusColours.problem.soft}`

/** Kind 5: one small grey line where the person pressed. */
export const statusLineLook = "text-sm text-muted-foreground"

/** Kind 6: one grey line. */
export const emptyLineLook = "text-sm text-muted-foreground"

/** Red outline on a missed field or question (kind 1). */
export const fieldErrorBorderLook = "border-destructive focus-visible:border-ring"

export const questionErrorOutlineLook = "border-destructive outline outline-2 outline-destructive/70"

export const questionErrorOutlineOnlyLook = "outline outline-2 outline-destructive/70"

/** Required mark beside a label. Not a message. */
export const requiredStarLook = "text-destructive"
