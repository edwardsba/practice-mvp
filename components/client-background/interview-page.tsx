"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { PlusCircle } from "lucide-react"

import {
  acceptInterviewClientChangesAction,
  completeBackgroundInterviewAction,
  confirmInterviewSectionAction,
  decideHistoryEntryAction,
  deleteInterviewUnplacedPersonAction,
  placeInterviewUnplacedPersonAction,
  saveInterviewAnswersBulkAction,
  saveInterviewRelationshipStatusAction,
  tickHistoryEntryAction,
  undoTickedHistoryEntryAction,
} from "@/app/clients/[client_id]/background/actions"
import {
  DisabilityPanel,
  EducationPanel,
  GenderSexualityPanel,
  LivingSituationPanel,
  OccupationFinancePanel,
} from "@/components/client-background/demographics-section-panels"
import { HistoryTreeSection } from "@/components/client-background/history-tree-section"
import { InterviewClientEntryRow } from "@/components/client-background/interview-client-entry-row"
import { InterviewConfirmSection } from "@/components/client-background/interview-confirm-section"
import {
  headingAnswerHasContent,
  InterviewHeadingAnswer,
} from "@/components/client-background/interview-heading-answer"
import { InterviewIntimateSection } from "@/components/client-background/interview-intimate-section"
import {
  InterviewEmergencyContactsEditor,
  InterviewFundingEditor,
  InterviewMedicalContactsEditor,
  InterviewMedicareEditor,
} from "@/components/client-background/interview-item-editors"
import { InterviewNumberedSection } from "@/components/client-background/interview-numbered-section"
import {
  readSectionOpenState,
  writeSectionOpenState,
} from "@/components/client-background/interview-section-card"
import {
  EmptyListAddRow,
  InterviewSectionRowView,
  StillToAskButton,
} from "@/components/client-background/interview-section-row"
import { InterviewYnLine } from "@/components/client-background/interview-yn-line"
import {
  MedicalSupervisionPanel,
  MedicationSupervisionRow,
} from "@/components/client-background/medical-supervision-panel"
import { PersonalDetailsPanel } from "@/components/client-background/personal-details-panel"
import { RelationshipBlocksSection } from "@/components/client-background/relationship-blocks-section"
import { scrollToBackgroundCheck, WorthCheckingLinks } from "@/components/client-background/worth-checking"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import type { MedicalContactListItem } from "@/components/medical-contacts/medical-contacts-section"
import { SectionProgressChips } from "@/components/shared/section-progress-chips"
import { BackButton } from "@/components/ui/back-button"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { backgroundSelfReportToClientBackground } from "@/lib/background-questionnaire/to-client-background"
import type { BackgroundSelfReport } from "@/lib/background-questionnaire/types"
import { assessAge, displayedAge } from "@/lib/client-background/age"
import {
  backgroundChecks,
  type BackgroundCheck,
} from "@/lib/client-background/checks"
import { personLivesWithClient } from "@/lib/client-background/household"
import {
  applyNothingToRecord,
  blockAnswersFromInterview,
  dropMissingPerRecordAnswers,
  formatSectionList,
  INTERVIEW_PARTS,
  INTERVIEW_SECTIONS,
  interviewItemDef,
  interviewSectionStatus,
  isSectionConfirmed,
  section4ExtraItems,
  sectionsNotConfirmed,
  unansweredQuestionCount,
  type BlockAnswerMirrorKey,
  type InterviewAnswerValue,
  type InterviewAnswersJson,
  type InterviewSectionDef,
} from "@/lib/client-background/interview-answers"
import type { ClientFieldKey } from "@/lib/client-background/interview-client-fields"
import {
  householdAloneContradiction,
  interviewContradictionNotes,
} from "@/lib/client-background/interview-contradictions"
import { sectionByNumber } from "@/lib/client-background/interview-detail-presence"
import {
  formatBiologicalParentsFacts,
  formatCaregiverFacts,
  formatHistoryCategoryFacts,
  formatParentOtherFacts,
  formatSiblingFacts,
} from "@/lib/client-background/interview-facts"
import {
  applyHeldTapsToAnswers,
  applyHeldTapsToDemographics,
  clearHeldTapsForSection,
  emptyHeldTaps,
  hasAnyHeldTaps,
  heldTapsForSection,
  holdClientChoice,
  holdItemAnswer,
  holdYesNoField,
  type HeldYesNoFieldKey,
  type InterviewHeldTaps,
} from "@/lib/client-background/interview-held-taps"
import type { HistoryQuestionKey, ScreeningAnswers } from "@/lib/client-background/interview-history"
import { issueHasExtraPractitionerDetail } from "@/lib/client-background/interview-history-entries"
import {
  emergencyContactFactLines,
  isGpProfession,
  medicalContactFactLines,
  pickMedicareClaim,
  type InterviewClaimFactInput,
} from "@/lib/client-background/interview-section-1-4-facts"
import { section5ConfirmCounts } from "@/lib/client-background/interview-section-5"
import {
  section8ConfirmCounts,
  section8WaitingFieldKeys,
  section9ConfirmCounts,
  section9WaitingFieldKeys,
} from "@/lib/client-background/interview-section-8"
import { buildInterviewSections1To10 } from "@/lib/client-background/interview-section-rows"
import {
  headingAddNeedsYes,
  interviewItemKeyForTreeHeading,
  interviewYesItemForTreeHeading,
  type RelationshipTreeHeading,
  type TreeHeadingRef,
} from "@/lib/client-background/interview-tree-headings"
import { interviewSectionWarnings } from "@/lib/client-background/interview-warnings"
import type { ReasonSupport } from "@/lib/client-background/load"
import { parsePartialDate } from "@/lib/client-background/partial-date"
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
import { formatClientDisplayName } from "@/lib/clients/display-name"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import { todayDateString } from "@/lib/dates/practice-time"
import { isInsurerClaim, isNdisClaim } from "@/lib/funding/format"
import type { ReferralFundingCardFormOptions } from "@/lib/funding/referral-funding-card-props"
import type { SectionStatus } from "@/lib/section-status"
import { useScrollCurrentSection } from "@/lib/ui/use-scroll-current-section"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/** Side-panel section forms and list editors for sections 1–10. */
type EditorKey =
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

/** Sections 11–14 are the shared trees (unchanged inside). */
const TREE_SECTIONS = new Set([11, 12, 13, 14])

const DISCARD_HELD_DESCRIPTION =
  "Your unconfirmed choices in this interview won't be saved."

function clientAge(dateOfBirth: string | null) {
  if (!dateOfBirth) return ""
  return displayedAge(
    assessAge(parsePartialDate(dateOfBirth), parsePartialDate(todayDateString()), "person")
  )
}

export type InterviewMedicalContactLine = {
  id: string
  name: string
  professionName: string | null
  organisationName: string | null
  phone: string | null
  isMain: boolean
}

export function InterviewPage({
  clientId,
  practiceId,
  clientName,
  data,
  screening: initialScreening,
  answers: initialAnswers,
  selfReport,
  reasonSupport,
  medicalContacts = [],
  medicalContactLines = [],
  medicalContactItems = [],
  emergencyContactRows = [],
  contactClient,
  interviewClaims = [],
  referralFormOptions,
  referralRecorded = false,
  lrampStartHref = null,
}: {
  clientId: string
  practiceId: string
  clientName: string
  data: ClientBackgroundData
  screening: ScreeningAnswers
  answers: InterviewAnswersJson
  selfReport: BackgroundSelfReport | null
  reasonSupport: ReasonSupport
  medicalContacts?: import("@/lib/client-background/professionals").ProfessionalOption[]
  medicalContactItems?: MedicalContactListItem[]
  medicalContactLines?: InterviewMedicalContactLine[]
  emergencyContactRows?: EmergencyContactRow[]
  contactClient: ContactDetailsClient
  interviewClaims?: InterviewClaimFactInput[]
  referralFormOptions: ReferralFundingCardFormOptions
  referralRecorded?: boolean
  lrampStartHref?: string | null
}) {
  const router = useRouter()
  const identityRef = useRef(data.demographics.identity)
  const educationRef = useRef(data.demographics.education)
  const occupationRef = useRef(data.demographics.occupation)
  const livingRef = useRef(data.demographics.livingSituation)
  const relationshipsRef = useRef(data.relationships)
  const statusRef = useRef(data.relationshipStatus)
  const pendingCheck = useRef<BackgroundCheck | null>(null)

  const [relationships, setRelationships] = useState(data.relationships)
  const professionals = reasonSupport.professionals
  const blocksRef = useRef(data.relationshipBlocks ?? [])
  const [blocks, setBlocks] = useState<RelationshipBlock[]>(data.relationshipBlocks ?? [])
  const answersRef = useRef(data.blockAnswers ?? emptyBlockAnswers())
  const [blockAnswers, setBlockAnswers] = useState<RelationshipBlockAnswers>(
    data.blockAnswers ?? emptyBlockAnswers()
  )
  const [relationshipStatus, setRelationshipStatus] = useState(data.relationshipStatus)
  const [demographics, setDemographics] = useState<Demographics>(data.demographics)
  const [contactOverride, setContactOverride] = useState<{
    basis: ContactDetailsClient
    value: ContactDetailsClient
  } | null>(null)
  const contact =
    contactOverride?.basis === contactClient ? contactOverride.value : contactClient
  const initialMedication = data.medication ?? emptyMedicationSupervision()
  const [medicationOverride, setMedicationOverride] = useState<{
    basis: MedicationSupervisionRecord | undefined
    value: MedicationSupervisionRecord
  } | null>(null)
  const medication =
    medicationOverride && medicationOverride.basis === data.medication
      ? medicationOverride.value
      : initialMedication

  const [scrollNonce, setScrollNonce] = useState(0)
  const [sectionOpen, setSectionOpen] = useState<Record<string, boolean>>({})
  const [openEditor, setOpenEditor] = useState<EditorKey | null>(null)
  const [heldTaps, setHeldTaps] = useState<InterviewHeldTaps>(emptyHeldTaps)
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)
  const historyGuardPushed = useRef(false)
  const { highlightClass, isHighlighted, triggerHighlight } = useSectionHighlight()

  const livingContactIds = useMemo(
    () => ({
      emergencyContactIds: emergencyContactRows.map((row) => row.contactId),
      medicalContactIds: medicalContactItems.map((row) => row.medicalContactId),
    }),
    [emergencyContactRows, medicalContactItems]
  )
  const [interviewAnswersRaw, setInterviewAnswers] = useState(initialAnswers)
  const savedAnswers = useMemo(
    () => dropMissingPerRecordAnswers(interviewAnswersRaw, livingContactIds),
    [interviewAnswersRaw, livingContactIds]
  )
  const [screening, setScreening] = useState(initialScreening)
  const [events, setEvents] = useState(data.events)
  const [issues, setIssues] = useState<HistoryIssue[]>(data.issues ?? [])
  const [confirmingSection, setConfirmingSection] = useState<number | null>(null)
  const [confirmErrors, setConfirmErrors] = useState<Record<number, string>>({})
  const [notFinishedOpen, setNotFinishedOpen] = useState(false)
  const [notFinishedSections, setNotFinishedSections] = useState<number[]>([])
  const [worthCheckingOpen, setWorthCheckingOpen] = useState(false)
  const [worthChecks, setWorthChecks] = useState<BackgroundCheck[]>([])
  const [completing, setCompleting] = useState(false)
  const [completeError, setCompleteError] = useState<string | null>(null)
  const [historyEntryBusy, setHistoryEntryBusy] = useState(false)
  const [undoEntryConfirm, setUndoEntryConfirm] = useState<{
    fieldKey: string
    issueId: string | null
    what: string
  } | null>(null)

  const age = clientAge(contact.dateOfBirth ?? data.dateOfBirth)
  const liveClientName =
    formatClientDisplayName(contact.firstName, contact.preferredName, contact.lastName) ||
    clientName
  const suggestions = useMemo(
    () => (selfReport ? backgroundSelfReportToClientBackground(selfReport.report) : null),
    [selfReport]
  )
  const received = selfReport ? formatReceived(selfReport.assessmentDate) : ""
  const clientFirstName = liveClientName.split(/\s+/)[0] || liveClientName

  // Effective on-screen state with held taps previewed (nothing saved until Confirm, FM-8).
  const hasHeldTaps = useMemo(() => hasAnyHeldTaps(heldTaps), [heldTaps])
  const effectiveDemographics = useMemo(
    () => applyHeldTapsToDemographics(demographics, heldTaps, suggestions),
    [demographics, heldTaps, suggestions]
  )
  const effectiveAnswers = useMemo(
    () => applyHeldTapsToAnswers(savedAnswers, heldTaps),
    [savedAnswers, heldTaps]
  )

  // Leaving with held taps: beforeunload + browser back confirmation (FM-8, PN-5).
  useEffect(() => {
    if (!hasHeldTaps) {
      historyGuardPushed.current = false
      return
    }
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }
    if (!historyGuardPushed.current) {
      window.history.pushState({ interviewHeldGuard: true }, "")
      historyGuardPushed.current = true
    }
    function onPopState() {
      setLeaveConfirmOpen(true)
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    window.addEventListener("popstate", onPopState)
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload)
      window.removeEventListener("popstate", onPopState)
    }
  }, [hasHeldTaps])

  const headerRef = useRef<HTMLElement | null>(null)
  const sectionIdAt = useCallback((index: number) => {
    const section = INTERVIEW_SECTIONS[index]
    return section ? `interview-section-${section.number}` : ""
  }, [])
  const { currentIndex, pinCurrent, remeasure } = useScrollCurrentSection({
    sectionCount: INTERVIEW_SECTIONS.length,
    sectionIdAt,
    headerRef,
  })

  useEffect(() => {
    // sessionStorage is browser-only; hydrate open state after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional hydrate from sessionStorage
    setSectionOpen(readSectionOpenState(clientId, "interview"))
    requestAnimationFrame(() => remeasure())
  }, [clientId, remeasure])

  function setSection(id: string, open: boolean) {
    setSectionOpen((current) => {
      const next = { ...current, [id]: open }
      writeSectionOpenState(clientId, "interview", next)
      return next
    })
    requestAnimationFrame(() => remeasure())
  }

  function toggleSection(id: string) {
    setSection(id, !(sectionOpen[id] ?? Number(id) <= 2))
  }

  const onRelationships = useCallback((next: RelationshipRecord[]) => {
    relationshipsRef.current = next
    setRelationships(next)
  }, [])

  const onRelationshipStatus = useCallback(
    (next: ClientBackgroundData["relationshipStatus"]) => {
      statusRef.current = next
      setRelationshipStatus(next)
    },
    []
  )

  const onBlocks = useCallback((next: RelationshipBlock[]) => {
    blocksRef.current = next
    setBlocks(next)
  }, [])

  const onBlockAnswers = useCallback((next: RelationshipBlockAnswers) => {
    answersRef.current = next
    setBlockAnswers(next)
  }, [])

  const getChecks = useCallback(
    (current: { screening: ScreeningAnswers; events: EventRecord[] }) =>
      backgroundChecks({
        data: {
          ...data,
          relationshipStatus: statusRef.current,
          relationships: relationshipsRef.current,
          relationshipBlocks: blocksRef.current,
          blockAnswers: answersRef.current,
          demographics: {
            identity: identityRef.current,
            education: educationRef.current,
            livingSituation: livingRef.current,
            occupation: occupationRef.current,
          },
          events: current.events,
        },
        numberOfChildren: selfReport?.answers.familyHome.numberOfChildren ?? null,
        screening: current.screening,
        referralRecorded,
      }),
    [data, referralRecorded, selfReport]
  )

  useEffect(() => {
    const check = pendingCheck.current
    if (!check) return
    pendingCheck.current = null
    scrollToBackgroundCheck(check)
  }, [scrollNonce])

  function closeEditor() {
    setOpenEditor(null)
  }

  function scrollToSection(sectionNumber: number) {
    requestAnimationFrame(() => {
      document
        .getElementById(`interview-section-${sectionNumber}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  function openSections(numbers: number[]) {
    for (const number of numbers) {
      setSection(String(number), true)
    }
    const first = numbers[0]
    if (first) scrollToSection(first)
  }

  function jumpToCheck(check: BackgroundCheck) {
    if (check.id.startsWith("contradiction-")) {
      const itemKey = check.id.slice("contradiction-".length)
      const owner = INTERVIEW_SECTIONS.find((s) =>
        s.items.some((item) => item.key === itemKey)
      )
      if (owner) setSection(String(owner.number), true)
      pendingCheck.current = check
      setScrollNonce((count) => count + 1)
      return
    }
    const map: Record<string, string> = {
      reason: "2",
      identity: "5",
      occupation: "9",
      living: "10",
      "relationships-intimate": "11",
      relationships: "11",
      "relationships-caregivers": "12",
      history: "13",
    }
    const sectionId = map[check.target] ?? null
    if (sectionId) setSection(sectionId, true)
    if (check.target === "history") setSection("14", true)
    pendingCheck.current = check
    setScrollNonce((count) => count + 1)
  }

  function applyLocalMirrors(nextAnswers: InterviewAnswersJson, nextScreening?: ScreeningAnswers) {
    setInterviewAnswers(nextAnswers)
    if (nextScreening) setScreening(nextScreening)
    const mirrors = blockAnswersFromInterview(nextAnswers)
    const current = answersRef.current
    const changed = (Object.keys(mirrors) as BlockAnswerMirrorKey[]).filter(
      (key) => mirrors[key] !== current[key]
    )
    if (changed.length === 0) return
    const merged: RelationshipBlockAnswers = { ...current }
    for (const key of changed) merged[key] = mirrors[key] ?? current[key]
    onBlockAnswers(merged)
  }

  function applyDemographics(changed: Partial<Demographics> | undefined) {
    if (!changed) return
    if (changed.identity) identityRef.current = changed.identity
    if (changed.education) educationRef.current = changed.education
    if (changed.occupation) occupationRef.current = changed.occupation
    if (changed.livingSituation) livingRef.current = changed.livingSituation
    setDemographics((current) => ({ ...current, ...changed }))
  }

  /** Hold a Yes / No / heading answer on the page until Confirm (FM-8). */
  function selectAnswer(itemKey: string, value: InterviewAnswerValue) {
    setHeldTaps((current) => holdItemAnswer(current, itemKey, value))
  }

  /** Hold a client line choice (Use / Use client's / Keep) until Confirm (FM-8). */
  function handleClientChoice(fieldKey: ClientFieldKey, choice: "used" | "kept") {
    setHeldTaps((current) => holdClientChoice(current, fieldKey, choice))
  }

  /** Hold a Yes / No button tap on sections 7–9 until Confirm (FM-8). */
  function handleYesNoSelect(
    fieldKey: HeldYesNoFieldKey,
    value: boolean,
    clientYesNo: boolean | null
  ) {
    setHeldTaps((current) => holdYesNoField(current, fieldKey, value, clientYesNo))
  }

  /** Section 12 only (unchanged inside until BR.3). */
  async function nothingToRecord(sectionNumber: number) {
    const next = applyNothingToRecord(effectiveAnswers, sectionNumber)
    const result = await saveInterviewAnswersBulkAction(clientId, next)
    if (result.error || !result.answers) {
      setConfirmErrors((current) => ({
        ...current,
        [sectionNumber]: result.error ?? "Could not update this section.",
      }))
      return
    }
    applyLocalMirrors(result.answers, result.screening)
    setHeldTaps((current) => clearHeldTapsForSection(current, sectionNumber))
  }

  // Sections 1–10 two-rule row models, Still to ask, and counts.
  const sections1To10 = useMemo(
    () =>
      buildInterviewSections1To10({
        contact,
        clientDisplayName: liveClientName,
        ageLabel: age,
        claims: interviewClaims,
        emergencyContactCount: emergencyContactRows.length,
        medicalContactCount: medicalContactLines.length,
        medication,
        professionals,
        demographics: effectiveDemographics,
        relationships,
        selfReport: selfReport?.report ?? null,
        suggestions,
        decisions: effectiveAnswers.clientDecisions,
      }),
    [
      contact,
      liveClientName,
      age,
      interviewClaims,
      emergencyContactRows.length,
      medicalContactLines.length,
      medication,
      professionals,
      effectiveDemographics,
      relationships,
      selfReport,
      suggestions,
      effectiveAnswers.clientDecisions,
    ]
  )

  const historyHasEntries = useMemo(() => {
    const map: Record<string, boolean> = {}
    for (const section of INTERVIEW_SECTIONS) {
      if (section.number !== 13 && section.number !== 14) continue
      const about = section.number === 13 ? "self" : "significant_other"
      for (const item of section.items) {
        const key = item.key.slice(3) as HistoryQuestionKey
        const has = Boolean(formatHistoryCategoryFacts(key, issues, events, about).length)
        if (!has) continue
        map[key] = true
        map[item.key] = true
      }
    }
    return map
  }, [issues, events])

  const section11Counts = useMemo(
    () =>
      section5ConfirmCounts({
        answers: effectiveAnswers,
        suggestions,
        recordedStatus: relationshipStatus,
        blocks,
        people: relationships,
      }),
    [effectiveAnswers, suggestions, relationshipStatus, blocks, relationships]
  )
  const section13Counts = useMemo(
    () => section8ConfirmCounts(effectiveAnswers, suggestions, issues, historyHasEntries),
    [effectiveAnswers, suggestions, issues, historyHasEntries]
  )
  const section14Counts = useMemo(
    () => section9ConfirmCounts(effectiveAnswers, suggestions, historyHasEntries),
    [effectiveAnswers, suggestions, historyHasEntries]
  )

  function waitingFieldKeysFor(sectionNumber: number): string[] {
    if (sectionNumber <= 10) {
      return sections1To10[sectionNumber]?.purpleFieldKeys ?? []
    }
    if (sectionNumber === 11) {
      return section11Counts.waitingFieldKeys
    }
    if (sectionNumber === 13) {
      return section8WaitingFieldKeys(
        effectiveAnswers,
        suggestions,
        issues,
        historyHasEntries
      )
    }
    if (sectionNumber === 14) {
      return section9WaitingFieldKeys(effectiveAnswers, suggestions, historyHasEntries)
    }
    return []
  }

  function warningsForSection(sectionNumber: number, includePurpleStatus = false): string[] {
    if (sectionNumber <= 10) {
      return sections1To10[sectionNumber]?.warnings ?? []
    }
    return interviewSectionWarnings({
      sectionNumber,
      answers: effectiveAnswers,
      suggestions,
      demographics: effectiveDemographics,
      recordedStatus: relationshipStatus,
      blocks,
      people: relationships,
      issues,
      historyHasEntries,
      includePurpleStatus,
    })
  }

  async function confirmSection(sectionNumber: number) {
    const section = sectionByNumber(sectionNumber)
    if (!section || confirmingSection != null) return
    setConfirmingSection(sectionNumber)
    setConfirmErrors((current) => {
      const next = { ...current }
      delete next[sectionNumber]
      return next
    })

    const sectionHeld = heldTapsForSection(heldTaps, sectionNumber)
    const waiting = waitingFieldKeysFor(sectionNumber)
    let changed: Partial<Demographics> | undefined
    let result: {
      error?: string
      answers?: InterviewAnswersJson
      screening?: ScreeningAnswers
      demographics?: Partial<Demographics>
      issues?: HistoryIssue[]
      events?: EventRecord[]
      relationshipStatus?: ClientBackgroundData["relationshipStatus"]
    }

    if ((sectionNumber === 11 || sectionNumber === 13 || sectionNumber === 14) && waiting.length > 0 && selfReport) {
      const accepted = (await acceptInterviewClientChangesAction(
        clientId,
        sectionNumber,
        waiting,
        selfReport.resultId,
        sectionHeld
      )) as typeof result
      changed = accepted.demographics
      result = accepted
      if (accepted.issues) setIssues(accepted.issues)
      if (sectionNumber === 11 && accepted.relationshipStatus) {
        onRelationshipStatus(accepted.relationshipStatus)
      }
      if (accepted.events?.length) {
        const newEvents = accepted.events
        setEvents((current) => {
          const ids = new Set(newEvents.map((event) => event.eventRecordId))
          return [...current.filter((event) => !ids.has(event.eventRecordId)), ...newEvents]
        })
      }
    } else {
      const confirmed = await confirmInterviewSectionAction(clientId, sectionNumber, {
        heldTaps: sectionHeld,
        acceptFieldKeys: sectionNumber <= 10 ? waiting : [],
        selfReportId: selfReport?.resultId ?? null,
      })
      changed = confirmed.demographics
      result = confirmed
    }

    setConfirmingSection(null)
    if (result.error || !result.answers) {
      setConfirmErrors((current) => ({
        ...current,
        [sectionNumber]: result.error ?? "Could not confirm this section.",
      }))
      return
    }

    applyDemographics(changed)
    applyLocalMirrors(result.answers, result.screening)
    setHeldTaps((current) => clearHeldTapsForSection(current, sectionNumber))
    setSection(String(sectionNumber), false)
    scrollToSection(sectionNumber)
  }

  function beginComplete() {
    const unconfirmed = sectionsNotConfirmed(savedAnswers)
    if (unconfirmed.length > 0) {
      setNotFinishedSections(unconfirmed)
      setNotFinishedOpen(true)
      return
    }
    openWorthChecking()
  }

  const gpContacts = useMemo(
    () => medicalContactLines.filter((line) => isGpProfession(line.professionName)),
    [medicalContactLines]
  )
  const otherMedicalContacts = useMemo(
    () => medicalContactLines.filter((line) => !isGpProfession(line.professionName)),
    [medicalContactLines]
  )

  const section4Extras = useMemo(
    () =>
      section4ExtraItems({
        answers: effectiveAnswers,
        emergencyContacts: emergencyContactRows.map((row) => ({
          id: row.contactId,
          label: row.name.trim() || "Unnamed",
        })),
        gpContacts: gpContacts.map((line) => ({ id: line.id, label: line.name })),
        otherMedicalContacts: otherMedicalContacts.map((line) => ({
          id: line.id,
          label: line.name,
        })),
      }),
    [effectiveAnswers, emergencyContactRows, gpContacts, otherMedicalContacts]
  )

  function factsIfAny(lines: string[]): string[] | null {
    return lines.length > 0 ? lines : null
  }

  /** Facts under tree headings (sections 12, 13, 14). */
  function treeFactLines(itemKey: string): string[] | null {
    if (itemKey === "s6_biological_parents") {
      return factsIfAny(formatBiologicalParentsFacts(blocks, relationships))
    }
    if (itemKey === "s6_mother_other") {
      return factsIfAny(formatParentOtherFacts("mother", blocks, relationships))
    }
    if (itemKey === "s6_father_other") {
      return factsIfAny(formatParentOtherFacts("father", blocks, relationships))
    }
    if (itemKey === "s6_caregiver") {
      return factsIfAny(formatCaregiverFacts(blocks, relationships))
    }
    if (itemKey === "s6_siblings") {
      return factsIfAny(formatSiblingFacts(blocks, relationships))
    }
    if (itemKey.startsWith("s8_")) {
      const key = itemKey.slice(3) as HistoryQuestionKey
      return factsIfAny(formatHistoryCategoryFacts(key, issues, events, "self"))
    }
    if (itemKey.startsWith("s9_")) {
      const key = itemKey.slice(3) as HistoryQuestionKey
      return factsIfAny(formatHistoryCategoryFacts(key, issues, events, "significant_other"))
    }
    return null
  }

  const medicareClaim = pickMedicareClaim(interviewClaims)
  const relationshipHasEntries: Record<string, boolean> = {
    s6_mother_other: Boolean(treeFactLines("s6_mother_other")?.length),
    s6_father_other: Boolean(treeFactLines("s6_father_other")?.length),
    s6_caregiver: Boolean(treeFactLines("s6_caregiver")?.length),
    s6_siblings: Boolean(treeFactLines("s6_siblings")?.length),
  }
  const contradictionNotes = interviewContradictionNotes({
    answers: effectiveAnswers.items,
    medicareClaimExists: medicareClaim != null,
    ndisClaimCount: interviewClaims.filter((c) => isNdisClaim(c.claimTypeCode)).length,
    insurerClaimCount: interviewClaims.filter((c) => isInsurerClaim(c.claimTypeCode)).length,
    emergencyContactCount: emergencyContactRows.length,
    gpCount: gpContacts.length,
    otherProfessionalCount: otherMedicalContacts.length,
    historyHasEntries,
    relationshipHasEntries,
    householdAloneWithSomeoneLiving: householdAloneContradiction({
      household: effectiveDemographics.livingSituation.household,
      someoneLivesWithClient: relationships.some(personLivesWithClient),
      othersInHomeCount: (effectiveDemographics.livingSituation.othersInHome ?? []).filter((row) =>
        row.who.trim()
      ).length,
    }),
  })
  const contradictionByKey: Record<string, string> = {}
  for (const note of contradictionNotes) contradictionByKey[note.itemKey] = note.message

  function openWorthChecking() {
    const base = getChecks({ screening, events })
    const contradictionChecks = contradictionNotes.map((note) => {
      const target: BackgroundCheck["target"] =
        note.target === "history"
          ? "history"
          : note.target === "relationships"
            ? "relationships"
            : note.target === "funding"
              ? "reason"
              : "relationships"
      return {
        id: `contradiction-${note.itemKey}`,
        message: note.message,
        target,
      } satisfies BackgroundCheck
    })
    setWorthChecks([...base, ...contradictionChecks])
    setCompleteError(null)
    setWorthCheckingOpen(true)
  }

  async function finishComplete() {
    setCompleting(true)
    setCompleteError(null)
    const result = await completeBackgroundInterviewAction(clientId, selfReport?.resultId ?? null)
    if (result.error) {
      setCompleting(false)
      setCompleteError(result.error)
      return
    }
    router.push(`/clients/${clientId}/background`)
  }

  const sectionStatuses: SectionStatus[] = INTERVIEW_SECTIONS.map((section, index) => {
    if (section.number <= 10) {
      const model = sections1To10[section.number]!
      const extras =
        section.number === 3
          ? section4Extras.filter((e) => e.key.startsWith("s4_ec:"))
          : section.number === 4
            ? section4Extras.filter((e) => e.key.startsWith("s4_mc:"))
            : []
      const base = interviewSectionStatus(section, effectiveAnswers, extras, {
        twoRuleCounts: { toAnswer: model.toAnswer, toCheck: model.toCheck },
        warningCount: model.warnings.length,
      })
      return { ...base, isCurrent: index === currentIndex }
    }

    const warnings = warningsForSection(
      section.number,
      Boolean(effectiveAnswers.sections[String(section.number)]?.confirmed)
    )
    const waitingCount =
      section.number === 11
        ? section11Counts.clientChanges
        : section.number === 13
          ? section13Counts.clientChanges
          : section.number === 14
            ? section14Counts.clientChanges
            : 0
    const base = interviewSectionStatus(section, effectiveAnswers, [], {
      waitingClientChanges: waitingCount,
      unansweredCount: warnings.length,
      warningCount: warnings.length,
    })
    return { ...base, isCurrent: index === currentIndex }
  })

  const confirmedCount = useMemo(
    () =>
      INTERVIEW_SECTIONS.filter((section) =>
        isSectionConfirmed(savedAnswers, section.number)
      ).length,
    [savedAnswers]
  )

  function editorForSection(sectionNumber: number): EditorKey | null {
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

  /** Sections 1–10: read-only rows, two rules, Still to ask, and list rows with ⊕ Add. */
  function renderInfoSection(section: InterviewSectionDef) {
    const model = sections1To10[section.number]!
    const defaultEditor = editorForSection(section.number)
    const openDefault = defaultEditor ? () => setOpenEditor(defaultEditor) : undefined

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
          <MedicationSupervisionRow
            medication={medication}
            professionals={professionals}
            highlighted={isHighlighted("section-4-medication")}
            onOpen={() => setOpenEditor("medication")}
          />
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
              disabled={confirmingSection != null}
              onOpenSection={row.href ? undefined : openRow}
              onClientChoice={handleClientChoice}
              onYesNoSelect={handleYesNoSelect}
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

  async function onHistoryEntryTick(fieldKey: string) {
    if (!selfReport || historyEntryBusy) return
    setHistoryEntryBusy(true)
    const result = await tickHistoryEntryAction(clientId, fieldKey, selfReport.resultId)
    setHistoryEntryBusy(false)
    if (result.error || !result.answers) return
    applyLocalMirrors(result.answers)
    if (result.issue) setIssues((current) => [...current, result.issue!])
    if (result.event) setEvents((current) => [...current, result.event!])
  }

  async function onHistoryEntryCross(fieldKey: string) {
    if (!selfReport || historyEntryBusy) return
    setHistoryEntryBusy(true)
    const result = await decideHistoryEntryAction(clientId, fieldKey, "kept", selfReport.resultId)
    setHistoryEntryBusy(false)
    if (result.error || !result.answers) return
    applyLocalMirrors(result.answers)
  }

  async function onHistoryEntryUndo(row: (typeof section13Counts.entryRows)[number]) {
    if (!selfReport || historyEntryBusy) return
    if (row.status === "crossed") {
      setHistoryEntryBusy(true)
      const result = await decideHistoryEntryAction(clientId, row.fieldKey, "clear", selfReport.resultId)
      setHistoryEntryBusy(false)
      if (result.error || !result.answers) return
      applyLocalMirrors(result.answers)
      return
    }
    if (row.status !== "ticked") return
    const issueId = row.recordId
    const issue = issueId ? issues.find((item) => item.issueId === issueId) : null
    const linkedEventCount = issueId
      ? events.filter((event) => event.conditionGroupId === issueId).length
      : 0
    if (
      issue &&
      issueHasExtraPractitionerDetail({
        issue,
        linkedEventCount,
        originalWhat: row.what,
      })
    ) {
      setUndoEntryConfirm({ fieldKey: row.fieldKey, issueId, what: row.what || row.label })
      return
    }
    setHistoryEntryBusy(true)
    const result = await undoTickedHistoryEntryAction(
      clientId,
      row.fieldKey,
      issueId,
      selfReport.resultId
    )
    setHistoryEntryBusy(false)
    if (result.error || !result.answers) return
    applyLocalMirrors(result.answers)
    if (result.deletedIssueId) {
      setIssues((current) => current.filter((item) => item.issueId !== result.deletedIssueId))
      setEvents((current) =>
        current.filter((event) => event.conditionGroupId !== result.deletedIssueId)
      )
    }
  }

  function headingAnswer(ref: TreeHeadingRef): ReactNode {
    const key = interviewItemKeyForTreeHeading(ref)
    const item = key ? interviewItemDef(key) : undefined
    if (!key || !item) return null

    // Sections 13–14: FM-9 Yes / No line (+ section 13 FM-10 entry rows), taps held until Confirm.
    if (ref.tree === "history" && item.kind === "yn" && (key.startsWith("s8_") || key.startsWith("s9_"))) {
      const sectionNumber = key.startsWith("s8_") ? 13 : 14
      const counts = sectionNumber === 13 ? section13Counts : section14Counts
      const ynRow = counts.ynRows.find((row) => row.itemKey === key)
      if (!ynRow) return null
      const entryRows =
        sectionNumber === 13
          ? section13Counts.entryRows.filter((row) => row.screeningKey === ynRow.screeningKey)
          : []
      return (
        <div id={`check-contradiction-${item.key}`} className="scroll-mt-36 space-y-1.5">
          <InterviewYnLine
            model={ynRow.model}
            name={item.label}
            busy={confirmingSection === sectionNumber}
            onSelect={(value) => selectAnswer(key, value)}
          />
          {entryRows.map((row) => (
            <InterviewClientEntryRow
              key={row.fieldKey}
              model={row}
              busy={historyEntryBusy}
              onTick={() => void onHistoryEntryTick(row.fieldKey)}
              onCross={() => void onHistoryEntryCross(row.fieldKey)}
              onUndo={() => void onHistoryEntryUndo(row)}
            />
          ))}
        </div>
      )
    }

    const answer = effectiveAnswers.items[key]
    const note = contradictionByKey[key] ?? null
    if (!headingAnswerHasContent(item, answer, note)) return null
    return (
      <InterviewHeadingAnswer
        item={item}
        answer={answer}
        contradictionNote={note}
        onSelect={(value) => selectAnswer(key, value)}
      />
    )
  }

  /** ⊕ under a heading means the answer to its question is Yes (held until Confirm). */
  function headingAddYes(ref: TreeHeadingRef) {
    const key = interviewYesItemForTreeHeading(ref)
    if (!key || !headingAddNeedsYes(effectiveAnswers.items[key])) return
    selectAnswer(key, "yes")
  }

  const relationshipTreeProps = {
    clientId,
    relationships,
    blocks,
    blockAnswers,
    relationshipStatus,
    onRelationships,
    onBlocks,
    onBlockAnswers,
    onRelationshipStatus,
    embedWithoutChrome: true,
    hideTopLevelAnswers: true,
    renderHeadingAnswer: (heading: RelationshipTreeHeading) =>
      headingAnswer({ tree: "relationships", heading }),
    onHeadingAdd: (heading: RelationshipTreeHeading) =>
      headingAddYes({ tree: "relationships", heading }),
  }

  const historyTreeProps = {
    clientId,
    clientName: clientFirstName,
    dateOfBirth: contact.dateOfBirth ?? data.dateOfBirth,
    events,
    relationships,
    screening,
    medicalContacts,
    professionals,
    issues,
    presentation: "interview" as const,
    hideScreeningControls: true,
    onEventsChange: setEvents,
    onIssuesChange: setIssues,
    historyClient: undefined,
    renderHeadingAnswer: (screeningKey: HistoryQuestionKey) =>
      headingAnswer({ tree: "history", screeningKey }),
    onHeadingAdd: (screeningKey: HistoryQuestionKey) =>
      headingAddYes({ tree: "history", screeningKey }),
  }

  /** Sections 11–14: shared trees (unchanged inside). */
  function renderTreeSection(sectionNumber: number) {
    if (sectionNumber === 11) {
      return (
        <InterviewIntimateSection
          clientId={clientId}
          relationships={relationships}
          blocks={blocks}
          blockAnswers={blockAnswers}
          relationshipStatus={relationshipStatus}
          dateOfBirth={contact.dateOfBirth ?? data.dateOfBirth}
          events={events}
          suggestions={suggestions}
          interviewAnswers={effectiveAnswers}
          confirming={confirmingSection === 11}
          onRelationships={onRelationships}
          onBlocks={onBlocks}
          onBlockAnswers={onBlockAnswers}
          onRelationshipStatus={onRelationshipStatus}
          onInterviewAnswers={setInterviewAnswers}
          onSaveStatus={async (status) => {
            const result = await saveInterviewRelationshipStatusAction(clientId, status)
            if (result && "error" in result && result.error) return { error: String(result.error) }
            if (result && "relationships" in result && result.relationships) {
              onRelationships(result.relationships)
            }
            if (result && "blocks" in result && result.blocks) onBlocks(result.blocks)
            if (result && "blockAnswers" in result && result.blockAnswers) {
              onBlockAnswers(result.blockAnswers)
            }
            if (result && "relationshipStatus" in result && result.relationshipStatus) {
              onRelationshipStatus({
                relationshipStatus: (result.relationshipStatus.relationshipStatus ||
                  status.relationshipStatus) as typeof status.relationshipStatus,
                relationshipStatusOther:
                  result.relationshipStatus.relationshipStatusOther ??
                  status.relationshipStatusOther,
              })
            } else {
              onRelationshipStatus(status)
            }
            return {
              answers: result && "answers" in result ? result.answers : undefined,
            }
          }}
          onPlacePerson={async ({ row, draft, placementId }) => {
            const result = await placeInterviewUnplacedPersonAction(
              clientId,
              row.fieldKey,
              placementId,
              {
                givenName: draft.givenName,
                sex: draft.sex,
                dateOfBirth: draft.dateOfBirth,
                blockRole: row.kind === "child" ? "child" : "partner",
                blockRoleType: draft.blockRoleType,
                livingSituation: draft.livingSituation,
                healthStatus: draft.healthStatus,
                deceased: draft.deceased,
                dateOfDeath: draft.dateOfDeath,
                supportive: draft.supportive,
                conflict: draft.conflict,
                qualityOfRelationship: draft.qualityOfRelationship,
                dependency: draft.dependency,
                notKnown: draft.notKnown,
              },
              selfReport?.resultId ?? null
            )
            if (result.error) return { error: result.error }
            if (result.relationships) onRelationships(result.relationships)
            if (result.blocks) onBlocks(result.blocks)
            if (result.blockAnswers) onBlockAnswers(result.blockAnswers)
            return { answers: result.answers }
          }}
          onDeleteUnplaced={async (row) => {
            const result = await deleteInterviewUnplacedPersonAction(
              clientId,
              row.fieldKey,
              selfReport?.resultId ?? null
            )
            if (result.error) return { error: result.error }
            return { answers: result.answers }
          }}
        />
      )
    }
    if (sectionNumber === 12) {
      return (
        <RelationshipBlocksSection
          {...relationshipTreeProps}
          visibleSections={["caregivers"]}
        />
      )
    }
    if (sectionNumber === 13) {
      return (
        <HistoryTreeSection
          {...historyTreeProps}
          groupFilter="client"
          medicationClient={undefined}
        />
      )
    }
    return <HistoryTreeSection {...historyTreeProps} groupFilter="significant_other" />
  }

  return (
    <div className="mx-auto min-w-0 max-w-2xl pb-28">
      <header ref={headerRef} className="sticky top-0 z-30 -mx-4 border-b bg-background px-4 pt-1">
        <div className="flex items-center">
          <BackButton
            page="/clients/[client_id]/background/interview"
            data={{ clientId, clientName: liveClientName }}
            isDirty={hasHeldTaps}
            discardDescription={DISCARD_HELD_DESCRIPTION}
            className="-ml-2 min-h-11 px-2"
          />
        </div>
        <div className="flex items-start justify-between gap-3 pb-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Background interview</p>
            <p className="truncate text-xs text-muted-foreground">
              {liveClientName}
              {age ? `, ${age}` : ""}
            </p>
          </div>
          {lrampStartHref ? (
            <Link
              href={lrampStartHref}
              className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-primary underline"
            >
              Start LRAMP
            </Link>
          ) : null}
        </div>
        <div className="pb-2">
          <SectionProgressChips
            sections={sectionStatuses}
            compactScrollable
            partBreakAfter={[4, 12]}
            onSelect={(section) => {
              const index = INTERVIEW_SECTIONS.findIndex(
                (item) => String(item.number) === section.letter
              )
              if (index >= 0) pinCurrent(index)
              setSection(section.letter, true)
              scrollToSection(Number(section.letter))
            }}
          />
        </div>
      </header>

      <p className="mt-3 text-xs text-muted-foreground">
        {selfReport
          ? `Self-report received ${received}.`
          : "No self-report received. Everything here comes from the interview."}
      </p>

      <div className="space-y-6 py-4">
        {INTERVIEW_PARTS.map((part) => {
          const partSections = INTERVIEW_SECTIONS.filter((section) => section.part === part.id)
          return (
            <div key={part.id} className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {part.label}
              </h2>
              <div className="space-y-4">
                {partSections.map((section) => {
                  const status = sectionStatuses[section.number - 1]!
                  const open = Boolean(sectionOpen[String(section.number)] ?? section.number <= 2)
                  const waitingCount =
                    section.number === 11
                      ? section11Counts.clientChanges
                      : section.number === 13
                        ? section13Counts.clientChanges
                        : section.number === 14
                          ? section14Counts.clientChanges
                          : waitingFieldKeysFor(section.number).length
                  return (
                    <InterviewNumberedSection
                      key={section.id}
                      section={status}
                      open={open}
                      onToggle={() => toggleSection(String(section.number))}
                      className={highlightClass(`section-${section.number}`)}
                    >
                      {TREE_SECTIONS.has(section.number)
                        ? renderTreeSection(section.number)
                        : renderInfoSection(section)}
                      <InterviewConfirmSection
                        warnings={warningsForSection(section.number)}
                        hasUnansweredQuestions={
                          section.number === 12
                            ? unansweredQuestionCount(section, effectiveAnswers) > 0
                            : false
                        }
                        waitingClientChanges={waitingCount}
                        showNothingToRecord={section.nothingToRecord}
                        confirming={confirmingSection === section.number}
                        error={confirmErrors[section.number] ?? null}
                        onNothingToRecord={() => void nothingToRecord(section.number)}
                        onConfirm={() => void confirmSection(section.number)}
                      />
                    </InterviewNumberedSection>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Shared section forms (FM-12, FM-13) */}
      {openEditor === "personal_contact" || openEditor === "personal_ethnicity" ? (
        <PersonalDetailsPanel
          clientId={clientId}
          contact={contact}
          identity={demographics.identity}
          initialSection={openEditor === "personal_ethnicity" ? "ethnicity" : "contact"}
          selfReport={selfReport?.report ?? null}
          onSaved={(updated) => {
            setContactOverride({ basis: contactClient, value: updated.contact })
            identityRef.current = updated.identity
            setDemographics((current) => ({ ...current, identity: updated.identity }))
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
            setMedicationOverride({ basis: data.medication, value: updated })
            triggerHighlight("section-4-medication")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "gender_sexuality" ? (
        <GenderSexualityPanel
          clientId={clientId}
          identity={demographics.identity}
          client={suggestions?.identity}
          onSaved={(identity) => {
            identityRef.current = identity
            setDemographics((current) => ({ ...current, identity }))
            triggerHighlight("section-5")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "disability" ? (
        <DisabilityPanel
          clientId={clientId}
          identity={demographics.identity}
          client={suggestions?.identity}
          onSaved={(identity) => {
            identityRef.current = identity
            setDemographics((current) => ({ ...current, identity }))
            triggerHighlight("section-7")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "education" ? (
        <EducationPanel
          clientId={clientId}
          education={demographics.education}
          client={suggestions?.education}
          onSaved={(education) => {
            educationRef.current = education
            setDemographics((current) => ({ ...current, education }))
            triggerHighlight("section-8")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {openEditor === "occupation" ? (
        <OccupationFinancePanel
          clientId={clientId}
          occupation={demographics.occupation}
          client={suggestions?.occupation}
          onSaved={(occupation) => {
            occupationRef.current = occupation
            setDemographics((current) => ({ ...current, occupation }))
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
          client={suggestions?.living}
          onSaved={(updated) => {
            livingRef.current = updated.livingSituation
            onRelationships(updated.relationships)
            setDemographics((current) => ({
              ...current,
              livingSituation: updated.livingSituation,
            }))
            triggerHighlight("section-10")
          }}
          onClose={closeEditor}
        />
      ) : null}

      {/* Browser back with held taps confirmation (FM-8, PN-5) */}
      <ConfirmDialog
        open={leaveConfirmOpen}
        onOpenChange={(next) => {
          setLeaveConfirmOpen(next)
          if (!next && hasHeldTaps) {
            window.history.pushState({ interviewHeldGuard: true }, "")
          }
        }}
        title="Discard changes?"
        description={DISCARD_HELD_DESCRIPTION}
        cancelLabel="Cancel"
        confirmLabel="Discard"
        tone="destructive"
        onConfirm={() => {
          setHeldTaps(emptyHeldTaps())
          setLeaveConfirmOpen(false)
          router.push(`/clients/${clientId}/background`)
        }}
      />

      <ConfirmDialog
        open={undoEntryConfirm != null}
        onOpenChange={(next) => {
          if (!next) setUndoEntryConfirm(null)
        }}
        title={
          undoEntryConfirm
            ? `Remove ${undoEntryConfirm.what.trim() || "this issue"}?`
            : "Remove this issue?"
        }
        description="You've added more to this issue since it was created from the client's answer. Removing it deletes that record. This can't be undone."
        confirmLabel="Remove"
        onConfirm={async () => {
          if (!undoEntryConfirm || !selfReport) return
          const pending = undoEntryConfirm
          setUndoEntryConfirm(null)
          setHistoryEntryBusy(true)
          const result = await undoTickedHistoryEntryAction(
            clientId,
            pending.fieldKey,
            pending.issueId,
            selfReport.resultId
          )
          setHistoryEntryBusy(false)
          if (result.error || !result.answers) return
          applyLocalMirrors(result.answers)
          if (result.deletedIssueId) {
            setIssues((current) => current.filter((item) => item.issueId !== result.deletedIssueId))
            setEvents((current) =>
              current.filter((event) => event.conditionGroupId !== result.deletedIssueId)
            )
          }
        }}
      />

      <Dialog
        open={notFinishedOpen}
        onOpenChange={(next) => {
          if (!next) setNotFinishedOpen(false)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Not finished</DialogTitle>
            <DialogDescription>
              {formatSectionList(notFinishedSections)}{" "}
              {notFinishedSections.length === 1 ? "isn't" : "aren't"} confirmed yet. Answer any
              questions left, press Confirm section, then press Complete again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md border px-3 text-sm"
              onClick={() => {
                setNotFinishedOpen(false)
                openSections(notFinishedSections)
              }}
            >
              Go back
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {confirmedCount} of {INTERVIEW_SECTIONS.length} sections confirmed
          </p>
          <Button type="button" className="min-h-11" onClick={beginComplete}>
            Complete
          </Button>
        </div>
      </div>

      <Dialog
        open={worthCheckingOpen}
        onOpenChange={(next) => !completing && setWorthCheckingOpen(next)}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Complete background interview</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Complete this background interview?</p>
          {worthChecks.length > 0 ? (
            <div className={cn("px-3 py-2 text-sm", statusColours.attention.soft)}>
              <p className="font-medium">Worth checking ({worthChecks.length})</p>
              <div className="mt-2">
                <WorthCheckingLinks
                  checks={worthChecks}
                  onJump={(check) => {
                    setWorthCheckingOpen(false)
                    jumpToCheck(check)
                  }}
                />
              </div>
            </div>
          ) : null}
          {completeError ? <p className="text-sm text-destructive">{completeError}</p> : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={completing}
              onClick={() => setWorthCheckingOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={completing}
              onClick={() => void finishComplete()}
            >
              {completing ? "Completing…" : "Complete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function formatReceived(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Australia/Sydney",
  })
}
