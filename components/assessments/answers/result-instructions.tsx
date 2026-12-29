import { DetailLine, DetailList } from "@/components/shared/details"
import { SectionCard } from "@/components/shared/section-card"

/**
 * What the client was asked before the questions, in the same words as the
 * form (AT-28). Which results show it is decided by `resultInstructionsOf`.
 */
export function ResultInstructions({
  instructions,
}: {
  instructions: string | null
}) {
  if (!instructions) return null
  return (
    <SectionCard title="Instructions">
      <DetailList>
        <DetailLine
          value={<span className="leading-relaxed">{instructions}</span>}
        />
      </DetailList>
    </SectionCard>
  )
}
