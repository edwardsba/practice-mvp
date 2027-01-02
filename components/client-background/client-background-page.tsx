"use client"

import { useEffect, useMemo, useState } from "react"

import { BackgroundEditors, type BackgroundEditorKey } from "@/components/client-background/background-editors"
import { CaregiversSection } from "@/components/client-background/caregivers-section"
import { HistoryTreeSection } from "@/components/client-background/history-tree-section"
import { StillToAskButton } from "@/components/client-background/interview-section-row"
import { InterviewSectionRowsList } from "@/components/client-background/interview-section-rows-list"
import { MedicationSupervisionRow } from "@/components/client-background/medical-supervision-panel"
import { RelationshipTreeSection } from "@/components/client-background/relationship-tree-section"
import { Link } from "@/components/shared/page-link"
import { LeadsAway } from "@/components/shared/panel-place"
import { CardGroup, FoldingCard, SectionCards } from "@/components/shared/section-card"
import {
  BACKGROUND_PARTS,
  backgroundPartOfAnchor,
  backgroundPartSummaries,
  LIFE_NOW_GROUPS,
  type BackgroundPart,
} from "@/lib/client-background/background-parts"
import type { ScreeningAnswers } from "@/lib/client-background/interview-history"
import { buildLifeNowRows } from "@/lib/client-background/interview-section-rows"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import { drawnPersonIds, PARTNER_HEADINGS } from "@/lib/client-background/relationship-tree"
import {
  emptyBlockAnswers,
  emptyMedicationSupervision,
  type ClientBackgroundData,
  type Demographics,
  type EventRecord,
  type HistoryIssue,
  type MedicationSupervisionRecord,
  type RelationshipBlock,
  type RelationshipBlockAnswers,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { todayDateString } from "@/lib/dates/practice-time"
import { statusColours } from "@/lib/ui/status-colours"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"
import { cn } from "@/lib/utils"

/** What was saved here stands until the page brings a newer copy. */
function useSaved<T>(loaded: T): [T, (next: T) => void] {
  const [saved, setSaved] = useState<{ basis: T; value: T } | null>(null)
  return [saved?.basis === loaded ? saved.value : loaded, (value) => setSaved({ basis: loaded, value })]
}

const NO_MEDICATION_RECORD = emptyMedicationSupervision()

/**
 * Background (IV-10): one page in three parts that fold, each a line when closed. The side panel
 * over a session note shows the same. The interview keeps its own 15 sections.
 */
export function ClientBackgroundPage({
  clientId,
  clientFirstName,
  data,
  inProgressCounts = null,
  screening = {},
  professionals,
  medicalContacts = [],
}: {
  clientId: string
  clientFirstName: string
  data: ClientBackgroundData
  /** Non-null only when a background interview is currently in progress. */
  inProgressCounts?: { toAnswer: number; toCheck: number } | null
  screening?: ScreeningAnswers
  /** Only those this client's record names. */
  professionals: ProfessionalOption[]
  medicalContacts?: ProfessionalOption[]
}) {
  const [open, setOpen] = useState<Partial<Record<BackgroundPart, boolean>>>({})
  const [editor, setEditor] = useState<BackgroundEditorKey | null>(null)
  const { isHighlighted, triggerHighlight } = useSectionHighlight()

  const [demographics, setDemographics] = useSaved<Demographics>(data.demographics)
  const [medication, setMedication] = useSaved<MedicationSupervisionRecord>(data.medication ?? NO_MEDICATION_RECORD)
  const [relationships, setRelationships] = useState<RelationshipRecord[]>(data.relationships)
  const [blocks, setBlocks] = useState<RelationshipBlock[]>(data.relationshipBlocks ?? [])
  const [blockAnswers, setBlockAnswers] = useState<RelationshipBlockAnswers>(
    data.blockAnswers ?? emptyBlockAnswers()
  )
  const [events, setEvents] = useState<EventRecord[]>(data.events)
  const [issues, setIssues] = useState<HistoryIssue[]>(data.issues ?? [])
  const { relationshipStatus, dateOfBirth } = data

  // A `#check-…` or `#background-…` link opens its part, then goes to the place in it.
  useEffect(() => {
    const part = backgroundPartOfAnchor(window.location.hash)
    if (!part) return
    const id = window.location.hash.slice(1)
    let timer = 0
    const frame = requestAnimationFrame(() => {
      setOpen((current) => ({ ...current, [part]: true }))
      timer = window.setTimeout(() => {
        const place = document.getElementById(id) ?? document.getElementById(`background-${part}`)
        place?.scrollIntoView({ behavior: "smooth", block: "start" })
      }, 50)
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [])

  const summaries = backgroundPartSummaries(
    { ...data, demographics, medication, relationships, relationshipBlocks: blocks, blockAnswers, events, issues },
    screening
  )
  const lifeNow = useMemo(() => buildLifeNowRows({ demographics, relationships }), [demographics, relationships])
  const drawn = useMemo(
    () => drawnPersonIds({ blocks, relationships, blockAnswers, dateOfBirth, asOf: todayDateString(), relationshipStatus }),
    [blocks, relationships, blockAnswers, dateOfBirth, relationshipStatus]
  )

  const people = {
    clientId,
    clientName: clientFirstName,
    relationships,
    blocks,
    blockAnswers,
    relationshipStatus,
    dateOfBirth,
    events,
    onRelationships: setRelationships,
    onBlocks: setBlocks,
    onBlockAnswers: setBlockAnswers,
  }
  const history = {
    clientId,
    clientName: clientFirstName,
    dateOfBirth,
    events,
    relationships,
    screening,
    medicalContacts,
    professionals,
    issues,
    place: "record" as const,
    onEventsChange: setEvents,
    onIssuesChange: setIssues,
  }

  const bodies: Record<BackgroundPart, React.ReactNode> = {
    health: (
      <>
        <CardGroup>
          <HistoryTreeSection {...history} about="self" />
        </CardGroup>
        <CardGroup id="check-medication">
          <MedicationSupervisionRow
            medication={medication}
            professionals={professionals}
            highlighted={isHighlighted("medication")}
            onOpen={() => setEditor("medication")}
          />
        </CardGroup>
      </>
    ),
    family: (
      <HistoryTreeSection
        {...history}
        about="significant_other"
        relatives={{
          drawn,
          trees: (
            <>
              <CardGroup id="check-relationships-intimate" title="Partners and children">
                <RelationshipTreeSection {...people} cards="partners" treePlace="inside" sectionTitleOverrides={PARTNER_HEADINGS} />
              </CardGroup>
              <CardGroup id="check-relationships-caregivers" title="Family of origin">
                <CaregiversSection {...people} />
              </CardGroup>
            </>
          ),
        }}
      />
    ),
    now: LIFE_NOW_GROUPS.map((group) => {
      const rows = lifeNow[group.section]
      const edit = () => setEditor(group.editor)
      return (
        <CardGroup
          key={group.editor}
          id={`check-${group.editor}`}
          title={group.title}
          highlighted={isHighlighted(group.editor)}
        >
          <div>
            <InterviewSectionRowsList rows={rows.visibleRows} openRow={() => edit} />
            <StillToAskButton items={rows.stillToAsk} onOpen={edit} />
          </div>
        </CardGroup>
      )
    }),
  }

  return (
    <div className="min-w-0 max-w-full space-y-4 max-lg:[&_input]:text-base max-lg:[&_select]:text-base max-lg:[&_textarea]:text-base">
      {inProgressCounts ? (
        <p className={cn("text-sm", statusColours.attention.text)}>
          Interview in progress · {inProgressCounts.toAnswer} to answer · {inProgressCounts.toCheck} to check
          <LeadsAway>
            {" · "}
            <Link href={`/clients/${clientId}/background/interview`} className="font-semibold underline">
              Resume
            </Link>
          </LeadsAway>
        </p>
      ) : null}

      <SectionCards>
        {BACKGROUND_PARTS.map((part) => (
          <FoldingCard
            key={part.id}
            page="/clients/[client_id]/background"
            id={`background-${part.id}`}
            title={part.title}
            summary={summaries[part.id]}
            open={Boolean(open[part.id])}
            onOpenChange={(next) => setOpen((current) => ({ ...current, [part.id]: next }))}
          >
            {bodies[part.id]}
          </FoldingCard>
        ))}
      </SectionCards>

      <BackgroundEditors
        editor={editor}
        clientId={clientId}
        demographics={demographics}
        medication={medication}
        medicalContacts={medicalContacts}
        relationships={relationships}
        onDemographicsSaved={(patch) => setDemographics({ ...demographics, ...patch })}
        onMedicationSaved={setMedication}
        onRelationshipsChange={setRelationships}
        onSaved={triggerHighlight}
        onClose={() => setEditor(null)}
      />
    </div>
  )
}
