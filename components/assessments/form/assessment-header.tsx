/**
 * Assessment form header (AT-3).
 */

import type { Ref } from "react"
import { titleWords } from "@/lib/ui/title-words"

export function AssessmentHeader({
  variant,
  practiceName,
  title,
  headingRef,
}: {
  variant: "client" | "practitioner"
  /** Client: practice name in small grey text. */
  practiceName?: string | null
  /** Client: client-facing name. Practitioner: nickname. */
  title: string
  /** Client step title, focused when a new step is shown (AT-27). */
  headingRef?: Ref<HTMLHeadingElement>
}) {
  if (variant === "client") {
    return (
      <header className="space-y-3">
        {practiceName?.trim() ? (
          <p className="text-sm text-muted-foreground">{practiceName.trim()}</p>
        ) : null}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight outline-none"
        >
          {titleWords(title)}
        </h1>
      </header>
    )
  }

  return (
    <header>
      <h1 className="text-2xl font-semibold tracking-tight">{titleWords(title)}</h1>
    </header>
  )
}
