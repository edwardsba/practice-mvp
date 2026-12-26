"use client"

import { useState } from "react"

import {
  AnswerList,
  DetailLine,
  DetailList,
} from "@/components/shared/details"
import { FoldingCard, SectionCards } from "@/components/shared/section-card"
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

export function AnswerSections({
  sections,
}: {
  sections: AnswerSection[]
}) {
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
    <SectionCards>
      {sections.map((section) => {
        const open = !section.skipped && Boolean(openSections[section.groupLabel])
        const heading =
          section.letter != null
            ? `${section.letter} · ${section.title}`
            : section.title

        return (
          <FoldingCard
            key={section.groupLabel || "responses"}
            page="/clients/[client_id]/results/[result_id]"
            title={lettered && section.letter != null ? section.title : heading}
            letter={
              lettered && section.letter != null
                ? { letter: section.letter, status: "not_started" }
                : undefined
            }
            notAsked={section.skipped}
            open={open}
            onOpenChange={() => {
              if (!section.skipped) toggle(section.groupLabel)
            }}
          >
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
          </FoldingCard>
        )
      })}
    </SectionCards>
  )
}
