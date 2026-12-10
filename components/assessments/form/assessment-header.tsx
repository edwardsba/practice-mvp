/**
 * Assessment form header (AT-3).
 */

export function AssessmentHeader({
  variant,
  practiceName,
  title,
}: {
  variant: "client" | "practitioner"
  /** Client: practice name in small grey text. */
  practiceName?: string | null
  /** Client: client-facing name. Practitioner: nickname. */
  title: string
}) {
  if (variant === "client") {
    return (
      <header className="space-y-3">
        {practiceName?.trim() ? (
          <p className="text-sm text-muted-foreground">{practiceName.trim()}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      </header>
    )
  }

  return (
    <header>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
    </header>
  )
}
