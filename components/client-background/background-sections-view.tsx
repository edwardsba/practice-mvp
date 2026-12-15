"use client"

import { useMemo, useState, type ReactNode } from "react"
import { ChevronDown, PlusCircle } from "lucide-react"

import {
  DisabilityPanel,
  EducationPanel,
  GenderSexualityPanel,
  LivingSituationPanel,
  OccupationFinancePanel,
} from "@/components/client-background/demographics-section-panels"
import { HistoryTreeSection } from "@/components/client-background/history-tree-section"
import {
  InterviewEmergencyContactsEditor,
  InterviewFundingEditor,
  InterviewMedicalContactsEditor,
  InterviewMedicareEditor,
} from "@/components/client-background/interview-item-editors"
import { InterviewNumberedSection } from "@/components/client-background/interview-numbered-section"
import {
  EmptyListAddRow,
  InterviewSectionRowView,
  StillToAskButton,
} from "@/components/client-background/interview-section-row"
import {
  MedicalSupervisionPanel,
  MedicationSupervisionRow,
} from "@/components/client-background/medical-supervision-panel"
import { CaregiversSection } from "@/components/client-background/caregivers-section"
import { IntakeLinkLines } from "@/components/client-background/intake-link-lines"
import {
  CurrentStressorsSection,
  type LatestStressorsSummary,
} from "@/components/client-background/current-stressors-section"
import { PersonalDetailsPanel } from "@/components/client-background/personal-details-panel"
import { RelationshipTreeSection } from "@/components/client-background/relationship-tree-section"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import type { MedicalContactListItem } from "@/components/medical-contacts/medical-contacts-section"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { StressorsCategoryKey } from "@/lib/assessments/definitions/stressors"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"
import {
  foldedSectionSummary,
  type BackgroundViewMode,
} from "@/lib/client-background/background-page-model"
import {
  findSectionStatus,
  INTERVIEW_PARTS,
  INTERVIEW_SECTIONS,
  type InterviewSectionDef,
} from "@/lib/client-background/interview-answers"
import type { ClientFieldKey } from "@/lib/client-background/interview-client-fields"
import type { HeldYesNoFieldKey } from "@/lib/client-background/interview-held-taps"
import type { HistoryQuestionKey, ScreeningAnswers } from "@/lib/client-background/interview-history"
import {
  INTERVIEW_STRESSORS_SECTION_NUMBER,
  isStressorsCategoryKey,
  type InterviewStressorsSectionModel,
} from "@/lib/client-background/interview-stressors"
import {
  emergencyContactFactLines,
  isGpProfession,
  medicalContactFactLines,
  pickMedicareClaim,
  type InterviewClaimFactInput,
} from "@/lib/client-background/interview-section-1-4-facts"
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
import type { ReferralFundingCardFormOptions } from "@/lib/funding/referral-funding-card-props"
import type { SectionStatus } from "@/lib/section-status"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"
import { cn } from "@/lib/utils"

/** Side-panel section forms and list editors for sections 1–10. */
export type BackgroundEditorKey =
  | "personal_contact"
  | "personal_ethnicity"
  | "medicare"
  | "funding"
  | "emergency"
  | "medical"
  | "medication"
  | "gender_sexuality"
  | "disability"
  | "education"
  | "occupation"
  | "living"

export type BackgroundMedicalContactLine = {
  id: string
  name: string
  professionName: string | null
  organisationName: string | null
  phone: string | null
  isMain: boolean
}

const TREE_SECTIONS = new Set([11, 12, 13, 14])

function editorForSection(sectionNumber: number): BackgroundEditorKey | null {
  switch (sectionNumber) {
    case 1:
      return "personal_contact"
    case 2:
      return "funding"
    case 3:
      return "emergency"
    case 4:
      return "medical"
    case 5:
      return "gender_sexuality"
    case 6:
      return "personal_ethnicity"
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
 * Shared 14-section view in 3 parts used by BOTH the Background interview (`mode="interview"`)
 * and the Client Background page (`mode="record"`) (IV-2, IV-10, FM-12).
 *
 * In "record" mode: no client lines, no counts pill, no Confirm footer; sections are
 * foldable cards closed by default with a short summary when folded.
 */
export function BackgroundSectionsView({
  mode,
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
  medicalContactItems,
  medicalContactLines,
  emergencyContactRows,
  professionals,
  claims,
  referralFormOptions,
  sections1To10,
  sectionOpen,
  onToggleSection,
  latestStressors = null,
  onContactSaved,
  onDemographicsSaved,
  onMedicationSaved,
  onRelationshipsChange,
  onBlocksChange,
  onBlockAnswersChange,
  onEventsChange,
  onIssuesChange,
  // Interview-only props (unused in record mode)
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
  mode: BackgroundViewMode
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
  medicalContactItems: MedicalContactListItem[]
  medicalContactLines: BackgroundMedicalContactLine[]
  emergencyContactRows: EmergencyContactRow[]
  professionals: ProfessionalOption[]
  claims: InterviewClaimFactInput[]
  referralFormOptions: ReferralFundingCardFormOptions
  sections1To10: Record<number, PartitionedSectionRows>
  sectionOpen: Readonly<Record<string, boolean>>
  onToggleSection: (sectionNumber: number) => void
  latestStressors?: LatestStressorsSummary | null
  onContactSaved?: (contact: ContactDetailsClient, identity: Demographics["identity"]) => void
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
    clientYesNo: boolean | null
  ) => void
  interviewStressorsModel?: InterviewStressorsSectionModel
  clientStressorsDateLabel?: string | null
  onStressorSelect?: (categoryKey: StressorsCategoryKey, value: "yes" | "no") => void
  renderInterviewSection11?: () => ReactNode
  renderInterviewFooter?: (section: InterviewSectionDef) => ReactNode
  renderHistoryHeadingAnswer?: (screeningKey: HistoryQuestionKey) => ReactNode
  onHistoryHeadingAdd?: (screeningKey: HistoryQuestionKey) => void
  intakeLinkItems?: import("@/lib/client-background/intake-link-items").IntakeLinkItem[]
}) {
  const [openEditor, setOpenEditor] = useState<BackgroundEditorKey | null>(null)
  const [intakeLinkCounts, setIntakeLinkCounts] = useState({
    section2: intakeLinkItems.filter((item) => item.section === 2 && !item.decided)
      .length,
    section4: intakeLinkItems.filter((item) => item.section === 4 && !item.decided)
      .length,
  })
  const { highlightClass, isHighlighted, triggerHighlight } = useSectionHighlight()

  const medicareClaim = useMemo(() => pickMedicareClaim(claims), [claims])
  const isInterview = mode === "interview"

  function closeEditor() {
    setOpenEditor(null)
  }

  function renderInfoSection(section: InterviewSectionDef) {
    const model = sections1To10[section.number]!
    const defaultEditor = editorForSection(section.number)
    const openDefault = defaultEditor ? () => setOpenEditor(defaultEditor) : undefined

    if (section.number === 2 && isInterview) {
      return (
        <div className="divide-y">
            <IntakeLinkLines
            clientId={clientId}
            practiceId={practiceId}
            section={2}
            initialItems={intakeLinkItems}
            onCounts={setIntakeLinkCounts}
          />
          {model.visibleRows.map((row) => {
            const openRow =
              row.id === "s2_medicare"
                ? () => setOpenEditor("medicare")
                : openDefault
            return (
              <InterviewSectionRowView
                key={row.id}
                row={row}
                disabled={busy}
                onOpenSection={row.href ? undefined : openRow}
                onClientChoice={onClientChoice}
                onYesNoSelect={onYesNoSelect}
              />
            )
          })}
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
        </div>
      )
    }

    if (section.number === 3) {
      return (
        <div className="divide-y">
          {emergencyContactRows.length === 0 ? (
            <EmptyListAddRow
              emptyLabel="No emergency contacts"
              onAdd={() => setOpenEditor("emergency")}
            />
          ) : (
            <>
              {emergencyContactRows.map((row) => (
                <div key={row.contactId} className="space-y-1 py-2.5">
                  <p className="text-xs text-muted-foreground">Emergency contact</p>
                  <button
                    type="button"
                    className="flex min-h-11 w-full flex-col justify-center rounded-sm text-left text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => setOpenEditor("emergency")}
                  >
                    {emergencyContactFactLines({
                      name: row.name,
                      role: row.role,
                      phone: row.phone,
                      email: row.email,
                    }).map((line) => (
                      <span
                        key={line}
                        className="underline decoration-muted-foreground/50 decoration-1 underline-offset-4"
                      >
                        {line}
                      </span>
                    ))}
                  </button>
                </div>
              ))}
              <div className="pt-2.5">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  onClick={() => setOpenEditor("emergency")}
                >
                  <PlusCircle className="size-4" aria-hidden />
                  Add emergency contact
                </button>
              </div>
            </>
          )}
        </div>
      )
    }

    if (section.number === 4) {
      return (
        <div className="divide-y">
          {isInterview ? (
            <IntakeLinkLines
              clientId={clientId}
              practiceId={practiceId}
              section={4}
              initialItems={intakeLinkItems}
              onCounts={setIntakeLinkCounts}
            />
          ) : null}
          {medicalContactLines.length === 0 ? (
            <EmptyListAddRow
              emptyLabel="No treating professionals"
              onAdd={() => setOpenEditor("medical")}
            />
          ) : (
            <>
              {medicalContactLines.map((row) => (
                <div key={row.id} className="space-y-1 py-2.5">
                  <p className="text-xs text-muted-foreground">
                    {isGpProfession(row.professionName) ? "GP" : "Treating professional"}
                  </p>
                  <button
                    type="button"
                    className="flex min-h-11 w-full flex-col justify-center rounded-sm text-left text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => setOpenEditor("medical")}
                  >
                    {medicalContactFactLines({
                      name: row.name,
                      organisationName: row.organisationName,
                      phone: row.phone,
                      isMain: row.isMain,
                    }).map((line) => (
                      <span
                        key={line}
                        className="underline decoration-muted-foreground/50 decoration-1 underline-offset-4"
                      >
                        {line}
                      </span>
                    ))}
                  </button>
                </div>
              ))}
              <div className="py-2">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  onClick={() => setOpenEditor("medical")}
                >
                  <PlusCircle className="size-4" aria-hidden />
                  Add treating professional
                </button>
              </div>
            </>
          )}
          <div id="check-medication" className="scroll-mt-24">
            <MedicationSupervisionRow
              medication={medication}
              professionals={professionals}
              highlighted={isHighlighted("section-4-medication")}
              onOpen={() => setOpenEditor("medication")}
            />
          </div>
        </div>
      )
    }

    return (
      <div className="divide-y">
        {model.visibleRows.map((row) => {
          const openRow =
            section.number === 2 && row.id === "s2_medicare"
              ? () => setOpenEditor("medicare")
              : openDefault
          return (
            <InterviewSectionRowView
              key={row.id}
              row={row}
              disabled={busy}
              onOpenSection={row.href ? undefined : openRow}
              onClientChoice={isInterview ? onClientChoice : undefined}
              onYesNoSelect={isInterview ? onYesNoSelect : undefined}
            />
          )
        })}
        {model.stillToAsk.length > 0 && openDefault ? (
          <StillToAskButton
            items={model.stillToAsk}
            onOpen={() => {
              if (
                section.number === 2 &&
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
      </div>
    )
  }

  function renderTreeSection(sectionNumber: number) {
    if (sectionNumber === 11) {
      if (isInterview && renderInterviewSection11) {
        return renderInterviewSection11()
      }
      return (
        <RelationshipTreeSection
          clientId={clientId}
          clientName={clientFirstName}
          relationships={relationships}
          blocks={blocks}
          blockAnswers={blockAnswers}
          relationshipStatus={relationshipStatus}
          dateOfBirth={dateOfBirth}
          events={events}
          cards="partners"
          hidePartnersCardChrome
          onRelationships={onRelationshipsChange}
          onBlocks={onBlocksChange}
          onBlockAnswers={onBlockAnswersChange}
        />
      )
    }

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

    const groupFilter = sectionNumber === 13 ? "client" : "significant_other"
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
        presentation={isInterview ? "interview" : "cards"}
        hideScreeningControls={isInterview}
        onEventsChange={onEventsChange}
        onIssuesChange={onIssuesChange}
        historyClient={undefined}
        medicationClient={undefined}
        renderHeadingAnswer={isInterview ? renderHistoryHeadingAnswer : undefined}
        onHeadingAdd={isInterview ? onHistoryHeadingAdd : undefined}
        groupFilter={groupFilter}
      />
    )
  }

  return (
    <>
      <div className="space-y-6">
        {INTERVIEW_PARTS.map((part) => {
          const partSections = INTERVIEW_SECTIONS.filter((section) => section.part === part.id)
          return (
            <div key={part.id} className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {part.label}
              </h2>
              <div className="space-y-4">
                {partSections.map((section) => {
                  const open = Boolean(
                    sectionOpen[String(section.number)] ?? (isInterview && section.number <= 2)
                  )

                  if (!isInterview && section.number === INTERVIEW_STRESSORS_SECTION_NUMBER) {
                    return (
                      <CurrentStressorsSection
                        key={section.id}
                        mode="record"
                        clientId={clientId}
                        latestStressors={latestStressors}
                        open={open}
                        onToggle={() => onToggleSection(section.number)}
                      />
                    )
                  }

                  const body =
                    section.number === INTERVIEW_STRESSORS_SECTION_NUMBER ? (
                      <div className="space-y-3">
                        {clientStressorsDateLabel ? (
                          <p className="text-xs text-muted-foreground">
                            Client answered {clientStressorsDateLabel}.
                          </p>
                        ) : null}
                        <div className="divide-y">
                          {(interviewStressorsModel?.rows ?? []).map((row) => (
                            <InterviewSectionRowView
                              key={row.id}
                              row={row}
                              disabled={busy}
                              onInlineYesNoSelect={(key, value) => {
                                if (isStressorsCategoryKey(key)) {
                                  onStressorSelect?.(key, value ? "yes" : "no")
                                }
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    ) : TREE_SECTIONS.has(section.number) ? (
                      renderTreeSection(section.number)
                    ) : (
                      renderInfoSection(section)
                    )

                  if (isInterview) {
                    const status = findSectionStatus(sectionStatuses, section.id)
                    if (!status) return null
                    const toLink =
                      section.number === 2
                        ? intakeLinkCounts.section2
                        : section.number === 4
                          ? intakeLinkCounts.section4
                          : 0
                    return (
                      <InterviewNumberedSection
                        key={section.id}
                        section={toLink > 0 ? { ...status, toLink } : status}
                        open={open}
                        onToggle={() => onToggleSection(section.number)}
                        className={highlightClass(`section-${section.number}`)}
                      >
                        {body}
                        {renderInterviewFooter?.(section)}
                      </InterviewNumberedSection>
                    )
                  }

                  const summary = !open
                    ? foldedSectionSummary(section.number, {
                        rows1To10: sections1To10,
                        claims,
                        emergencyContactCount: emergencyContactRows.length,
                        medicalContactCount: medicalContactLines.length,
                        medication,
                        professionals,
                        demographics,
                        relationshipStatus,
                        blocks,
                        people: relationships,
                      })
                    : null

                  return (
                    <Card
                      key={section.id}
                      id={`background-section-${section.number}`}
                      className={cn(
                        "scroll-mt-24 transition-colors duration-300",
                        highlightClass(`section-${section.number}`)
                      )}
                    >
                      <CardHeader>
                        <button
                          type="button"
                          className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
                          aria-expanded={open}
                          onClick={() => onToggleSection(section.number)}
                        >
                          <CardTitle className="min-w-0 flex-1 text-base">
                            {section.title}
                          </CardTitle>
                          {summary ? (
                            <span className="max-w-[45%] truncate text-xs font-normal text-muted-foreground">
                              {summary}
                            </span>
                          ) : null}
                          <ChevronDown
                            className={cn(
                              "size-4 shrink-0 text-muted-foreground transition-transform",
                              open && "rotate-180"
                            )}
                            aria-hidden
                          />
                        </button>
                      </CardHeader>
                      <CardContent className={cn("min-w-0", !open && "hidden")}>
                        {body}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Shared section forms (FM-12, FM-13) — identical in interview and record mode */}
      {openEditor === "personal_contact" || openEditor === "personal_ethnicity" ? (
        <PersonalDetailsPanel
          clientId={clientId}
          contact={contact}
          identity={demographics.identity}
          initialSection={openEditor === "personal_ethnicity" ? "ethnicity" : "contact"}
          selfReport={isInterview ? selfReport : null}
          onSaved={(updated) => {
            onContactSaved?.(updated.contact, updated.identity)
            triggerHighlight(
              openEditor === "personal_ethnicity" ? "section-6" : "section-1"
            )
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "medicare" ? (
        <InterviewMedicareEditor
          clientId={clientId}
          medicareCardNumber={medicareClaim?.medicareCardNumber}
          medicareIrn={medicareClaim?.medicareIrn}
          medicareExpiry={medicareClaim?.medicareExpiry}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "funding" ? (
        <InterviewFundingEditor
          clientId={clientId}
          practiceId={practiceId}
          formOptions={referralFormOptions}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "emergency" ? (
        <InterviewEmergencyContactsEditor
          clientId={clientId}
          contacts={emergencyContactRows}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "medical" ? (
        <InterviewMedicalContactsEditor
          clientId={clientId}
          contacts={medicalContactItems}
          professionals={professionals}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "medication" ? (
        <MedicalSupervisionPanel
          clientId={clientId}
          medication={medication}
          medicalContacts={medicalContacts}
          professionals={professionals}
          onSaved={(updated) => {
            onMedicationSaved?.(updated)
            triggerHighlight("section-4-medication")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "gender_sexuality" ? (
        <GenderSexualityPanel
          clientId={clientId}
          identity={demographics.identity}
          onSaved={(identity) => {
            onDemographicsSaved?.({ identity })
            triggerHighlight("section-5")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "disability" ? (
        <DisabilityPanel
          clientId={clientId}
          identity={demographics.identity}
          client={isInterview ? suggestions?.identity : undefined}
          onSaved={(identity) => {
            onDemographicsSaved?.({ identity })
            triggerHighlight("section-7")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "education" ? (
        <EducationPanel
          clientId={clientId}
          education={demographics.education}
          client={isInterview ? suggestions?.education : undefined}
          onSaved={(education) => {
            onDemographicsSaved?.({ education })
            triggerHighlight("section-8")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "occupation" ? (
        <OccupationFinancePanel
          clientId={clientId}
          occupation={demographics.occupation}
          client={isInterview ? suggestions?.occupation : undefined}
          onSaved={(occupation) => {
            onDemographicsSaved?.({ occupation })
            triggerHighlight("section-9")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "living" ? (
        <LivingSituationPanel
          clientId={clientId}
          livingSituation={demographics.livingSituation}
          relationships={relationships}
          client={isInterview ? suggestions?.living : undefined}
          onSaved={(updated) => {
            onRelationshipsChange?.(updated.relationships)
            onDemographicsSaved?.({ livingSituation: updated.livingSituation })
            triggerHighlight("section-10")
          }}
          onClose={closeEditor}
        />
      ) : null}
    </>
  )
}
