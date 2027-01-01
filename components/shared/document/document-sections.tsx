import type { ReactNode } from "react"

import { EmergencyContacts } from "@/components/emergency-contacts/emergency-contacts"
import {
  AnswerList,
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  ValueLink,
} from "@/components/shared/details"
import { EmptyLine } from "@/components/shared/messages"
import { ScoreTable } from "@/components/shared/score-table"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import type { DocumentBlock, DocumentListItem, DocumentSection } from "@/lib/documents/sections"
import { titleWords } from "@/lib/ui/title-words"

/**
 * A document's page (DP-13): its first card, then its sections, the twin of
 * drawSections in its PDF.
 */
export function DocumentSections({
  first,
  sections,
}: {
  first: ReactNode
  sections: readonly DocumentSection[]
}) {
  return (
    <SectionCards>
      {first}
      {sections.map((section) => (
        <SectionCard key={section.title} title={section.title}>
          {groupLines(section.blocks).map((group, index) =>
            isLine(group[0]!) ? (
              <DetailList key={index}>
                {group.map((block, line) => (
                  <Block key={line} block={block} />
                ))}
              </DetailList>
            ) : (
              <Block key={index} block={group[0]!} />
            )
          )}
        </SectionCard>
      ))}
    </SectionCards>
  )
}

/** Words beside or under a label. Neighbours share one list, with a rule between them. */
const isLine = (block: DocumentBlock) =>
  block.kind === "detail" || block.kind === "text" || (block.kind === "list" && Boolean(block.label))

function groupLines(blocks: readonly DocumentBlock[]): DocumentBlock[][] {
  const groups: DocumentBlock[][] = []
  for (const block of blocks) {
    const last = groups.at(-1)
    if (last && isLine(block) && isLine(last[0]!)) last.push(block)
    else groups.push([block])
  }
  return groups
}

function Items({ items, empty }: { items: readonly DocumentListItem[]; empty?: string }) {
  if (items.length === 0) return <Nothing words={empty} list />
  return (
    <AnswerList
      items={items.map((item): ReactNode =>
        typeof item === "string" ? (
          item
        ) : (
          <>
            {item.text}
            <div className="mt-1 text-muted-foreground">
              <AnswerList items={item.under} />
            </div>
          </>
        )
      )}
    />
  )
}

/** "Not recorded", or this document's own words for having nothing here. */
function Nothing({ words, list = false }: { words?: string; list?: boolean }) {
  return words ? <EmptyLine>{words}</EmptyLine> : <EmptyValue list={list} />
}

function Block({ block }: { block: DocumentBlock }) {
  switch (block.kind) {
    case "detail": {
      const value = block.value?.trim()
      return (
        <DetailLine
          label={block.label}
          value={
            !value ? (
              <Nothing words={block.empty} />
            ) : block.href ? (
              <ValueLink href={block.href}>{value}</ValueLink>
            ) : (
              value
            )
          }
        />
      )
    }
    case "text":
      return <LongTextValue label={block.label}>{block.value}</LongTextValue>
    case "list": {
      const items = <Items items={block.items} empty={block.empty} />
      return block.label ? <DetailLine label={block.label} value={items} /> : items
    }
    case "pair":
      return block.lists.map((list) => (
        <div key={list.title}>
          <h3 className="mb-2 text-sm font-semibold">{titleWords(list.title)}</h3>
          <Items items={list.items} />
        </div>
      ))
    case "contacts":
      return block.contacts.length === 0 ? (
        <Nothing words={block.empty} />
      ) : (
        <EmergencyContacts contacts={block.contacts} />
      )
    case "table":
      return <ScoreTable table={block.table} />
  }
}
