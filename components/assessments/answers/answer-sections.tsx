"use client"

import { useState } from "react"

import {
  AnswerList,
  DetailLine,
  DetailList,
} from "@/components/shared/details"
import type {
  AnswerDisplay,
  AnswerSection,
} from "@/lib/assessments/answer-rows"

function AnswerCell({ answer }: { answer: AnswerDisplay }) {
  if (answer.kind === "none") {
    return null
  }

  if (answer.kind === "not_answered") {
    return (
      <p className="text-sm font-normal text-muted-foreground italic">Not answered</p>
    )
  }

  if (answer.kind === "list") {
    return <AnswerList items={answer.values} />
  }

  return (
    <p className="text-sm font-medium whitespace-pre-wrap">{answer.value}</p>
  )
}

export function AnswerSections({ sections }: { sections: AnswerSection[] }) {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    () =>
      Object.fromEntries(
        sections.filter((s) => !s.skipped).map((s) => [s.groupLabel, true])
      )
  )

  function toggle(groupLabel: string) {
    setOpenSections((prev) => ({
      ...prev,
      [groupLabel]: !prev[groupLabel],
    }))
  }

  const lettered = sections.some((section) => section.letter != null)

  return (
    <div className="space-y-3">
      {sections.map((section) => {
        const open = !section.skipped && Boolean(openSections[section.groupLabel])
        const heading =
          section.letter != null
            ? `${section.letter} · ${section.title}`
            : section.title

        return (
          <section
            key={section.groupLabel || "responses"}
            className="rounded-lg border"
          >
            <h2>
              <button
                type="button"
                className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left"
                aria-expanded={section.skipped ? false : open}
                disabled={section.skipped}
                onClick={() => {
                  if (!section.skipped) toggle(section.groupLabel)
                }}
              >
                {lettered && section.letter != null ? (
                  <span className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border text-sm font-semibold">
                    {section.letter}
                  </span>
                ) : null}
                <span className="flex-1 text-sm font-semibold">
                  {lettered && section.letter != null ? section.title : heading}
                </span>
                {section.skipped ? (
                  <span className="text-xs text-muted-foreground">Not asked</span>
                ) : (
                  <span className="text-muted-foreground" aria-hidden>
                    {open ? "▾" : "▸"}
                  </span>
                )}
              </button>
            </h2>
            {open ? (
              <div className="border-t px-4 py-2.5">
                <DetailList wideLabel>
                  {section.rows.map((row, index) => {
                    if (row.kind === "subheading") {
                      return (
                        <DetailLine
                          key={`sub-${section.letter ?? "q"}-${index}-${row.label}`}
                          indent={row.indent ?? 0}
                          label={
                            <span className="text-[11px] font-medium tracking-wide uppercase">
                              {row.label}
                            </span>
                          }
                        />
                      )
                    }

                    const indent = row.depth >= 2 ? 2 : row.depth === 1 ? 1 : 0
                    return (
                      <DetailLine
                        key={`${row.elementKey}-${index}`}
                        indent={indent}
                        label={
                          <>
                            {row.reference ? (
                              <span className="mr-2">{row.reference}</span>
                            ) : null}
                            <span>{row.question}</span>
                            {row.noLongerAsked ? (
                              <span> (no longer asked)</span>
                            ) : null}
                          </>
                        }
                        value={
                          row.answer.kind === "none" ? undefined : (
                            <AnswerCell answer={row.answer} />
                          )
                        }
                      />
                    )
                  })}
                </DetailList>
              </div>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}
