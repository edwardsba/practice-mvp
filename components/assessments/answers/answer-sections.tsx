"use client"

import { useState } from "react"

import {
  AnswerList,
  DetailLine,
  DetailList,
} from "@/components/shared/details"
import { EmptyLine } from "@/components/shared/messages"
import {
  CardGroup,
  FoldingCard,
  SectionCard,
  SectionCards,
} from "@/components/shared/section-card"
import {
  ANSWERS_SECTION_TITLE,
  type AnswerDisplay,
  type AnswerRow,
  type AnswerSection,
} from "@/lib/assessments/answer-rows"
import { emptyList } from "@/lib/ui/message-words"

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

type LineRow = Exclude<AnswerRow, { kind: "group_end" }>
type RowGroup = { title: string | null; rows: LineRow[] }

/**
 * Each run of rows under a subheading is a group (PG-4). A list entry's own
 * heading has an indent and stays a line inside its group.
 */
function rowGroups(rows: AnswerRow[]): RowGroup[] {
  const groups: RowGroup[] = [{ title: null, rows: [] }]
  for (const row of rows) {
    if (row.kind === "group_end") {
      groups.push({ title: null, rows: [] })
    } else if (row.kind === "subheading" && row.indent === undefined) {
      groups.push({ title: row.label, rows: [] })
    } else {
      groups.at(-1)!.rows.push(row)
    }
  }
  return groups.filter((group) => group.rows.length > 0)
}

function AnswerLine({ row }: { row: LineRow }) {
  if (row.kind === "subheading") {
    return (
      <DetailLine
        indent={row.indent ?? 0}
        label={<span className="font-medium text-foreground">{row.label}</span>}
      />
    )
  }
  return (
    <DetailLine
      indent={row.depth >= 2 ? 2 : row.depth === 1 ? 1 : 0}
      label={
        <>
          {row.reference ? <span className="mr-2">{row.reference}</span> : null}
          <span>{row.question}</span>
          {row.noLongerAsked ? <span> (no longer asked)</span> : null}
        </>
      }
      value={
        row.answer.kind === "none" ? undefined : (
          <AnswerCell answer={row.answer} />
        )
      }
    />
  )
}

function SectionAnswers({ rows }: { rows: AnswerRow[] }) {
  const groups = rowGroups(rows)
  if (groups.length === 0) {
    return <EmptyLine>{emptyList("answers", { yet: false })}</EmptyLine>
  }
  return groups.map((group, index) => (
    <CardGroup key={index} title={group.title}>
      <DetailList wideLabel>
        {group.rows.map((row, rowIndex) => (
          <AnswerLine key={rowIndex} row={row} />
        ))}
      </DetailList>
    </CardGroup>
  ))
}

/**
 * Every result's answers (AT-23). One section is a plain card that doesn't
 * fold (FM-15). Several are folding cards.
 */
export function AnswerSections({
  sections,
}: {
  sections: AnswerSection[]
}) {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    () =>
      Object.fromEntries(
        sections.map((s) => [s.groupLabel, !s.skipped && !s.startClosed])
      )
  )

  if (sections.length <= 1) {
    return (
      <SectionCard title={sections[0]?.title ?? ANSWERS_SECTION_TITLE}>
        <SectionAnswers rows={sections[0]?.rows ?? []} />
      </SectionCard>
    )
  }

  return (
    <SectionCards>
      {sections.map((section) => (
        <FoldingCard
          key={section.groupLabel}
          page="/clients/[client_id]/results/[result_id]"
          title={section.title}
          letter={
            section.letter != null
              ? { letter: section.letter, status: "not_started" }
              : undefined
          }
          notAsked={section.skipped}
          open={openSections[section.groupLabel] ?? false}
          onOpenChange={(open) =>
            setOpenSections((prev) => ({
              ...prev,
              [section.groupLabel]: open,
            }))
          }
        >
          <SectionAnswers rows={section.rows} />
        </FoldingCard>
      ))}
    </SectionCards>
  )
}
