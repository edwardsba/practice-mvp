/**
 * Assessment instructions (AT-5). Left out when null/empty.
 */

export function AssessmentInstructions({
  instructions,
}: {
  instructions?: string | null
}) {
  const text = instructions?.trim()
  if (!text) return null
  return (
    <p className="text-base leading-relaxed text-muted-foreground">{text}</p>
  )
}
