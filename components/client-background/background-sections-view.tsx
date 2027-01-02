"use client"

import { useState, type ReactNode } from "react"
import { HistoryTreeSection } from "@/components/client-background/history-tree-section"
import {
  StillToAskButton,
} from "@/components/client-background/interview-section-row"
import { InterviewSectionRowsList } from "@/components/client-background/interview-section-rows-list"
import { MedicationSupervisionRow } from "@/components/client-background/medical-supervision-panel"
import { CaregiversSection } from "@/components/client-background/caregivers-section"
import { IntakeLinkLines } from "@/components/client-background/intake-link-lines"
import { DetailStack } from "@/components/shared/details"
import { EmergencyContactsSection } from "@/components/emergency-contacts/emergency-contacts-section"
import { TreatingProfessionalsSection } from "@/components/medical-contacts/treating-professionals-section"
import { BackgroundEditors, type BackgroundEditorKey } from "@/components/client-background/background-editors"
import { intakeLinkWaitingCount } from "@/lib/client-background/intake-link-items"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import type { TreatingProfessional } from "@/lib/medical-contacts/treating-professionals"
import { FoldingCard, SectionCards } from "@/components/shared/section-card"
import type { StressorsCategoryKey } from "@/lib/assessments/definitions/stressors"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"
import {
  findSectionStatus,
  INTERVIEW_PARTS,
  INTERVIEW_SECTIONS,
  type InterviewSectionDef,
} from "@/lib/client-background/interview-answers"
import type { ClientFieldKey } from "@/lib/client-background/interview-client-fields"
import type { HeldYesNoFieldKey } from "@/lib/client-background/interview-held-taps"
import type {
  HistoryQuestionKey,
  ScreeningAnswers,
} from "@/lib/client-background/interview-history"
import {
  INTERVIEW_STRESSORS_SECTION_NUMBER,
  isStressorsCategoryKey,
  type InterviewStressorsSectionModel,
} from "@/lib/client-background/interview-stressors"
import type { InterviewClaimFactInput } from "@/lib/client-background/interview-section-1-4-facts"
import type { PartitionedSectionRows } from "@/lib/client-background/interview-section-rows"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import type {
  ClientRelationshipStatusValue,
  Demographics,
  EventRecord,
  HistoryIssue,
  MedicationSupervisionRecord,
  RelationshipBlock,
  RelationshipBlockAnswers,
  RelationshipRecord,
} from "@/lib/client-background/types"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import type { SectionStatus } from "@/lib/section-status"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"
import { GroupHeading } from "@/components/shared/section-card/headings"

/** Where each form's answers sit in the interview. */
const SECTION_OF_EDITOR: Record<BackgroundEditorKey, string> = {
  contact: "section-1",
  medicare: "section-2",
  funding: "section-2",
  medication: "section-4-medication",
  gender_sexuality: "section-5",
  ethnicity: "section-6",
  disability: "section-7",
  education: "section-8",
  occupation: "section-9",
  living: "section-10",
}

const TREE_SECTIONS = new Set([11, 12, 13, 14])

function editorForSection(sectionNumber: number): BackgroundEditorKey | null {
  switch (sectionNumber) {
    case 1:
      return "contact"
    case 2:
      return "funding"
    case 5:
      return "gender_sexuality"
    case 6:
      return "ethnicity"
    case 7:
      return "disability"
    case 8:
      return "education"
    case 9:
      return "occupation"
    case 10:
      return "living"
    default:
      return null
  }
}

/**
 * The Background interview: its 15 sections in their own order, with the client's own answers
 * beside the record (IV-1, IV-2). The Background page is `BackgroundRecordView` (IV-10).
 */
export function BackgroundSectionsView({
  clientId,
  practiceId,
  clientFirstName,
  dateOfBirth,
  contact,
  demographics,
  medication,
  relationshipStatus,
  relationships,
  blocks,
  blockAnswers,
  events,
  issues,
  screening,
  medicalContacts,
  treatingProfessionals,
  emergencyContactRows,
  professionals,
  claims,
  sections1To10,
  sectionOpen,
  onToggleSection,
  onContactSaved,
  onDemographicsSaved,
  onMedicationSaved,
  onRelationshipsChange,
  onBlocksChange,
  onBlockAnswersChange,
  onEventsChange,
  onIssuesChange,
  sectionStatuses,
  selfReport = null,
  suggestions = null,
  busy = false,
  onClientChoice,
  onYesNoSelect,
  interviewStressorsModel,
  clientStressorsDateLabel = null,
  onStressorSelect,
  renderInterviewSection11,
  renderInterviewFooter,
  renderHistoryHeadingAnswer,
  onHistoryHeadingAdd,
  intakeLinkItems = [],
}: {
  clientId: string
  practiceId: string
  clientFirstName: string
  dateOfBirth: string | null
  contact: ContactDetailsClient
  demographics: Demographics
  medication: MedicationSupervisionRecord
  relationshipStatus: ClientRelationshipStatusValue
  relationships: RelationshipRecord[]
  blocks: RelationshipBlock[]
  blockAnswers: RelationshipBlockAnswers
  events: EventRecord[]
  issues: HistoryIssue[]
  screening: ScreeningAnswers
  medicalContacts: ProfessionalOption[]
  treatingProfessionals: TreatingProfessional[]
  emergencyContactRows: EmergencyContactRow[]
  professionals: ProfessionalOption[]
  claims: InterviewClaimFactInput[]
  sections1To10: Record<number, PartitionedSectionRows>
  sectionOpen: Readonly<Record<string, boolean>>
  onToggleSection: (sectionNumber: number) => void
  onContactSaved?: (contact: ContactDetailsClient) => void
  onDemographicsSaved?: (patch: Partial<Demographics>) => void
  onMedicationSaved?: (medication: MedicationSupervisionRecord) => void
  onRelationshipsChange?: (next: RelationshipRecord[]) => void
  onBlocksChange?: (next: RelationshipBlock[]) => void
  onBlockAnswersChange?: (next: RelationshipBlockAnswers) => void
  onEventsChange?: (next: EventRecord[]) => void
  onIssuesChange?: (next: HistoryIssue[]) => void
  sectionStatuses?: readonly SectionStatus[]
  selfReport?: BackgroundSelfReportV2 | null
  suggestions?: ClientBackgroundSuggestions | null
  busy?: boolean
  onClientChoice?: (fieldKey: ClientFieldKey, choice: "used" | "kept") => void
  onYesNoSelect?: (
    fieldKey: HeldYesNoFieldKey,
    value: boolean,
    clientYesNo: boolean | null,
  ) => void
  interviewStressorsModel?: InterviewStressorsSectionModel
  clientStressorsDateLabel?: string | null
  onStressorSelect?: (
    categoryKey: StressorsCategoryKey,
    value: "yes" | "no",
  ) => void
  renderInterviewSection11: () => ReactNode
  renderInterviewFooter?: (section: InterviewSectionDef) => ReactNode
  renderHistoryHeadingAnswer?: (screeningKey: HistoryQuestionKey) => ReactNode
  onHistoryHeadingAdd?: (screeningKey: HistoryQuestionKey) => void
  intakeLinkItems?: import("@/lib/client-background/intake-link-items").IntakeLinkItem[]
}) {
  const [openEditor, setOpenEditor] = useState<BackgroundEditorKey | null>(null)
  const [intakeLinkCounts, setIntakeLinkCounts] = useState({
    section2: intakeLinkWaitingCount(intakeLinkItems, 2),
    section4: intakeLinkWaitingCount(intakeLinkItems, 4),
  })
  const { isHighlighted, triggerHighlight } = useSectionHighlight()

  function medicationSaved(updated: MedicationSupervisionRecord) {
    onMedicationSaved?.(updated)
    triggerHighlight(SECTION_OF_EDITOR.medication)
  }

  function renderInfoSection(section: InterviewSectionDef) {
    const model = sections1To10[section.number]!
    const defaultEditor = editorForSection(section.number)
    const openDefault = defaultEditor
      ? () => setOpenEditor(defaultEditor)
      : undefined

    if (section.number === 2) {
      return (
        <DetailStack>
          <IntakeLinkLines
            clientId={clientId}
            practiceId={practiceId}
            section={2}
            initialItems={intakeLinkItems}
            onCounts={setIntakeLinkCounts}
          />
          <InterviewSectionRowsList
            rows={model.visibleRows}
            disabled={busy}
            openRow={(row) =>
              row.href
                ? undefined
                : row.id === "s2_medicare"
                  ? () => setOpenEditor("medicare")
                  : openDefault
            }
            onClientChoice={onClientChoice}
            onYesNoSelect={onYesNoSelect}
          />
          {model.stillToAsk.length > 0 && openDefault ? (
            <StillToAskButton
              items={model.stillToAsk}
              onOpen={() => {
                if (
                  model.stillToAsk.length === 1 &&
                  model.stillToAsk[0]?.id === "s2_medicare"
                ) {
                  setOpenEditor("medicare")
                  return
                }
                openDefault()
              }}
            />
          ) : null}
        </DetailStack>
      )
    }

    if (section.number === 3) {
      return (
        <DetailStack>
          <EmergencyContactsSection clientId={clientId} contacts={emergencyContactRows} />
        </DetailStack>
      )
    }

    if (section.number === 4) {
      return (
        <DetailStack>
          <IntakeLinkLines
            clientId={clientId}
            practiceId={practiceId}
            section={4}
            initialItems={intakeLinkItems}
            onCounts={setIntakeLinkCounts}
          />
          <TreatingProfessionalsSection
            clientId={clientId}
            contacts={treatingProfessionals}
            medication={medication}
            onMedicationSaved={medicationSaved}
          />
          <div id="check-medication" className="scroll-mt-24">
            <MedicationSupervisionRow
              medication={medication}
              professionals={professionals}
              highlighted={isHighlighted("section-4-medication")}
              onOpen={() => setOpenEditor("medication")}
            />
          </div>
        </DetailStack>
      )
    }

    return (
      <div>
        <InterviewSectionRowsList
          rows={model.visibleRows}
          disabled={busy}
          openRow={(row) => (row.href ? undefined : openDefault)}
          onClientChoice={onClientChoice}
          onYesNoSelect={onYesNoSelect}
        />
        {model.stillToAsk.length > 0 && openDefault ? (
          <StillToAskButton items={model.stillToAsk} onOpen={openDefault} />
        ) : null}
      </div>
    )
  }

  function renderTreeSection(sectionNumber: number) {
    if (sectionNumber === 11) return renderInterviewSection11()

    if (sectionNumber === 12) {
      return (
        <CaregiversSection
          clientId={clientId}
          clientName={clientFirstName}
          relationships={relationships}
          blocks={blocks}
          blockAnswers={blockAnswers}
          relationshipStatus={relationshipStatus}
          dateOfBirth={dateOfBirth}
          events={events}
          onRelationships={onRelationshipsChange}
          onBlocks={onBlocksChange}
          onBlockAnswers={onBlockAnswersChange}
        />
      )
    }

    return (
      <HistoryTreeSection
        clientId={clientId}
        clientName={clientFirstName}
        dateOfBirth={dateOfBirth}
        events={events}
        relationships={relationships}
        screening={screening}
        medicalContacts={medicalContacts}
        professionals={professionals}
        issues={issues}
        place="interview"
        onEventsChange={onEventsChange}
        onIssuesChange={onIssuesChange}
        renderHeadingAnswer={renderHistoryHeadingAnswer}
        onHeadingAdd={onHistoryHeadingAdd}
        about={sectionNumber === 13 ? "self" : "significant_other"}
      />
    )
  }

  return (
    <>
      <div className="space-y-6">
        {INTERVIEW_PARTS.map((part) => {
          const partSections = INTERVIEW_SECTIONS.filter(
            (section) => section.part === part.id,
          )
          return (
            <div key={part.id} className="space-y-3">
              <GroupHeading>
                {part.label}
              </GroupHeading>
              <SectionCards>
                {partSections.map((section) => {
                  const open = Boolean(
                    sectionOpen[String(section.number)] ??
                      section.number <= 2,
                  )

                  const body =
                    section.number === INTERVIEW_STRESSORS_SECTION_NUMBER ? (
                      <div className="space-y-3">
                        {clientStressorsDateLabel ? (
                          <p className="text-xs text-muted-foreground">
                            Client answered {clientStressorsDateLabel}.
                          </p>
                        ) : null}
                        <InterviewSectionRowsList
                          rows={interviewStressorsModel?.rows ?? []}
                          disabled={busy}
                          onInlineYesNoSelect={(key, value) => {
                            if (isStressorsCategoryKey(key)) {
                              onStressorSelect?.(key, value ? "yes" : "no")
                            }
                          }}
                        />
                      </div>
                    ) : TREE_SECTIONS.has(section.number) ? (
                      renderTreeSection(section.number)
                    ) : (
                      renderInfoSection(section)
                    )

                  const status = findSectionStatus(
                    sectionStatuses,
                    section.id,
                  )
                  if (!status) return null
                  const toLink =
                    section.number === 2
                      ? intakeLinkCounts.section2
                      : section.number === 4
                        ? intakeLinkCounts.section4
                        : 0
                  const numbered = toLink > 0 ? { ...status, toLink } : status
                  return (
                    <FoldingCard
                      key={section.id}
                      page="/clients/[client_id]/background/interview"
                      id={`interview-section-${section.id}`}
                      title={section.title}
                      letter={numbered}
                      progress={numbered}
                      interviewNumber
                      open={open}
                      onOpenChange={() => onToggleSection(section.number)}
                      highlighted={isHighlighted(`section-${section.number}`)}
                    >
                      {body}
                      {renderInterviewFooter?.(section)}
                    </FoldingCard>
                  )
                })}
              </SectionCards>
            </div>
          )
        })}
      </div>

      <BackgroundEditors
        editor={openEditor}
        clientId={clientId}
        contact={contact}
        demographics={demographics}
        medication={medication}
        medicalContacts={medicalContacts}
        relationships={relationships}
        claims={claims}
        selfReport={selfReport}
        suggestions={suggestions}
        onContactSaved={onContactSaved}
        onDemographicsSaved={onDemographicsSaved}
        onMedicationSaved={onMedicationSaved}
        onRelationshipsChange={onRelationshipsChange}
        onSaved={(editor) => triggerHighlight(SECTION_OF_EDITOR[editor])}
        onClose={() => setOpenEditor(null)}
      />
    </>
  )
}
