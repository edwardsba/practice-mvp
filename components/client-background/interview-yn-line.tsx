"use client"

import {
  ClientAnswerBox,
  clientYesNoButtonClass,
} from "@/components/client-background/client-answer-line"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import {
  NO_DISABLED_TITLE,
  type YnLineModel,
  type YnRecorded,
} from "@/lib/client-background/interview-yn-line"

const buttonBase =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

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
  const body = (
    <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2">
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
                clientYesNoButtonClass(model.state, isClient, selected),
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
  )

  return (
    <div className="space-y-1">
      {model.state ? <ClientAnswerBox state={model.state}>{body}</ClientAnswerBox> : body}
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
