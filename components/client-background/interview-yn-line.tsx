"use client"

import {
  attentionAnswerOutlineClass,
  clientAnswerOutlineClass,
  statusColours,
  type StatusColourName,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import {
  NO_DISABLED_TITLE,
  type YnLineModel,
  type YnRecorded,
} from "@/lib/client-background/interview-yn-line"

const buttonBase =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

function outlineRing(tone: StatusColourName | null, isClientAnswer: boolean, selected: boolean): string {
  if (selected) {
    return "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
  }
  if (isClientAnswer) {
    if (tone === "client") return clientAnswerOutlineClass
    if (tone === "attention") return attentionAnswerOutlineClass
  }
  if (tone === null) return "border border-input bg-background text-foreground hover:bg-muted"
  return "border border-transparent bg-background text-foreground hover:bg-muted"
}

/**
 * FM-9 Yes / No line: one coloured block — client text left, Yes / No right.
 */
export function InterviewYnLine({
  model,
  name,
  busy = false,
  onSelect,
}: {
  model: YnLineModel
  name: string
  busy?: boolean
  onSelect: (value: "yes" | "no") => void
}) {
  const soft = model.tone ? statusColours[model.tone].soft : undefined
  // Tone is chosen by clientAnswerColour in the Yes / No model. Layout stays here.
  return (
    <div className={cn("space-y-1", soft && "rounded-md")}>
      <div className={cn("flex flex-wrap items-center justify-between gap-2 px-2.5 py-2", soft)}>
        <p className="min-w-0 flex-1 text-sm">{model.leftText}</p>
        <div role="radiogroup" aria-label={name} className="inline-flex flex-wrap gap-1">
          {(["yes", "no"] as const).map((value) => {
            const selected = model.recorded === value
            const isClient = model.clientYesNo === value
            const noLocked = value === "no" && model.noDisabled
            const disabled = busy || noLocked
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={noLocked || undefined}
                title={noLocked ? NO_DISABLED_TITLE : undefined}
                disabled={disabled}
                className={cn(
                  buttonBase,
                  outlineRing(model.tone, isClient, selected),
                  noLocked && "cursor-not-allowed opacity-50"
                )}
                onClick={() => {
                  if (noLocked) return
                  onSelect(value)
                }}
              >
                {value === "yes" ? "Yes" : "No"}
              </button>
            )
          })}
        </div>
      </div>
      {model.note ? (
        <p className={cn("px-2 py-1.5 text-sm", statusColours.attention.soft)}>{model.note}</p>
      ) : null}
    </div>
  )
}

/** Convenience: select the client's outlined answer in one tap. */
export function ynSelectFromModel(model: YnLineModel): YnRecorded {
  return model.clientYesNo
}
