"use client"

import type { TriStateAnswer } from "@/lib/client-background/types"
import {
  answerTagNoClass,
  answerTagNotAskedClass,
  answerTagYesClass,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

export function AnswerTag({ answer }: { answer: TriStateAnswer | null }) {
  if (answer == null) return <span className="text-xs text-muted-foreground">Not answered</span>
  const label = answer === "yes" ? "Yes" : answer === "no" ? "No" : "Not asked"
  const tone =
    answer === "yes"
      ? answerTagYesClass
      : answer === "no"
        ? answerTagNoClass
        : answerTagNotAskedClass
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium", tone)}>
      {label}
    </span>
  )
}
