import { ValueLink } from "@/components/shared/details"
import { SectionCard } from "@/components/shared/section-card"
import { formatDateWithWeekday } from "@/lib/dates/format"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { questionnairesLine } from "@/lib/ui/message-words"

/**
 * One line: when the pre-session questionnaires came in, or which didn't. A missing one is
 * a link to Add assessment with the missing ones ticked (AS-7), to send or to start.
 */
export function SessionNoteQuestionnaires({
  context,
  addHref,
}: {
  context: SessionNoteViewContext
  /** Left out on a version that takes no results. */
  addHref?: (codes: readonly string[]) => string
}) {
  const asked = context.preSession?.questionnaires ?? []
  if (asked.length === 0) return null
  const missing = asked.filter((item) => !item.received).map((item) => item.code)
  const words = questionnairesLine(asked, formatDateWithWeekday(context.preSession?.receivedAt))
  return (
    <SectionCard>
      <p className="text-sm">{missing.length > 0 && addHref ? <ValueLink href={addHref(missing)}>{words}</ValueLink> : words}</p>
    </SectionCard>
  )
}
