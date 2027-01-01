"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

import { couldNot, emptyList } from "@/lib/ui/message-words"
import {
  createEventAction,
  createHistoryIssueAction,
  createUnplacedPersonAction,
  deleteEventAction,
  updateEventAction,
} from "@/app/clients/[client_id]/background/actions"
import { FlexibleDateField } from "@/components/shared/date-fields"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { ContextStrip } from "@/components/client-background/context-strip"
import { isSectionFormDirty } from "@/lib/ui/section-form-panel"
import {
  LongTextField,
  SingleChoiceField,
  TextField,
} from "@/components/shared/fields"
import {
  ClientAnswerLine,
  FieldClientAnswer,
} from "@/components/client-background/client-answer-line"
import { clientAnswerText } from "@/lib/client-background/client-answer-colour"
import { NewPersonDraftForm } from "@/components/client-background/new-person-draft-form"
import {
  RelationshipPanelShell,
  type PersonDraft,
} from "@/components/client-background/relationship-panel-shared"
import { EventEditor } from "@/components/client-background/history-section"
import {
  NewEventForm,
  NewIssueForm,
  blankEpisodeForIssue,
  blankIssueDraft,
  eventTypeForSmartKind,
} from "@/components/client-background/smart-history-forms"
import {
  TreeAddControl,
  TreeLineRow,
} from "@/components/client-background/tree-add-control"
import {
  TreeBranch,
  TreeInlineSelect,
  treeEventTagClassName,
  treeLayer1ClassName,
  treeLayer2MetaClassName,
  treeLayer2TitleClassName,
  treeLayer3MetaClassName,
  treeLayer3TitleClassName,
  treeLayer4MetaClassName,
  treeLayer4TitleClassName,
  treeSelectedTitleClassName,
} from "@/components/client-background/tree-levels"
import {
  PanelConnectedGroup,
  PanelInfoFields,
  SidePanelInfoFooter,
} from "@/components/client-background/panel-info-view"
import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
import { CardGroup, SectionCard, SectionCards } from "@/components/shared/section-card"
import {
  eventInfoGroups,
  issueInfoGroups,
} from "@/lib/client-background/panel-info"
import {
  clientAgeAtStart,
  formatPartialWhen,
} from "@/lib/client-background/age"
import { storedPartial } from "@/lib/dates/partial-date"
import { resolveFormContext } from "@/lib/client-background/form-context"
import { resolveHistoryIssues } from "@/lib/client-background/history-issues"
import {
  buildHistoryTree,
  historyVisualLayer,
  type HistoryTreeNode,
} from "@/lib/client-background/history-tree"
import { historyTreeAddChoices } from "@/lib/client-background/tree-add"
import { isConditionEvent } from "@/lib/client-background/history-links"
import type {
  ScreeningAnswer,
  ScreeningAnswers,
} from "@/lib/client-background/interview-history"
import {
  HISTORY_QUESTIONS,
  type HistoryQuestionKey,
} from "@/lib/client-background/interview-history"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import {
  CONDITION_CATEGORY_LABELS,
  CONDITION_EVENT_TYPES,
  emptyEvent,
  EVENT_TYPE_LABELS,
  type ConditionEventType,
  type EventRecord,
  type EventType,
  type HistoryIssue,
  type RelationshipRecord,
  type SmartEventKind,
  type StartPrecision,
  type TreatmentTypeChoice,
} from "@/lib/client-background/types"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import { titleWords, asTyped } from "@/lib/ui/title-words"

type Selection =
  | { kind: "entry"; id: string }
  | { kind: "issue"; id: string }
  | {
      kind: "new_issue"
      about: "self" | "significant_other"
      category: ConditionEventType
    }
  | {
      kind: "new_event"
      about: "self" | "significant_other"
      issueId?: string
      parentEventId?: string
      category?: EventType
    }
  | { kind: "step"; parentId: string }

type Presentation = "cards" | "interview"

export function HistoryTreeSection({
  clientId,
  clientName = "Client",
  dateOfBirth,
  events,
  relationships,
  screening,
  medicalContacts = [],
  professionals,
  issues: storedIssues,
  readOnly = false,
  presentation = "cards",
  onScreeningChange,
  onEventsChange,
  onIssuesChange,
  medicationClient,
  historyClient,
  /** When set, render only that group's tree (no section card chrome). */
  groupFilter,
  /** Hide Yes/No/Not asked radios; item rows own those answers in the interview shell. */
  hideScreeningControls = false,
  /** Interview: the category's question answer, shown under its heading. */
  renderHeadingAnswer,
  /** Interview: ⊕ under a category heading was used (answers that question Yes). */
  onHeadingAdd,
  /** Where the tree is drawn: its own card, inside a folding card, or grouped with another tree. */
  treePlace = "card",
}: {
  clientId: string
  /** First name (or display name) for context strip "About: Tom (client)". */
  clientName?: string
  dateOfBirth: string | null
  events: EventRecord[]
  relationships: RelationshipRecord[]
  screening: ScreeningAnswers
  medicalContacts?: ProfessionalOption[]
  professionals: ProfessionalOption[]
  issues?: HistoryIssue[]
  readOnly?: boolean
  presentation?: Presentation
  sectionOpen?: Record<string, boolean>
  onToggleSection?: (title: string) => void
  sectionNeeds?: Record<string, number>
  onScreeningChange?: (
    key: HistoryQuestionKey,
    answer: ScreeningAnswer | "",
  ) => void
  onEventsChange?: (events: EventRecord[]) => void
  onIssuesChange?: (issues: HistoryIssue[]) => void
  medicationClient?: {
    everAdmitted?: { label: string }
    previousTherapy?: { label: string }
    everMedication?: { label: string }
    currentlyTaking?: { label: string }
  }
  historyClient?: Partial<
    Record<HistoryQuestionKey, { label: string; apply: ScreeningAnswer }>
  >
  groupFilter?: "client" | "significant_other"
  hideScreeningControls?: boolean
  renderHeadingAnswer?: (key: HistoryQuestionKey) => ReactNode
  onHeadingAdd?: (key: HistoryQuestionKey) => void
  treePlace?: "card" | "inside" | "grouped"
}) {
  const [localEvents, setLocalEvents] = useState<EventRecord[] | null>(null)
  // The local copy only stands while the issues prop is the one it was made from: the
  // interview mounts the client and family trees side by side, sharing one issues list.
  const [localIssues, setLocalIssues] = useState<{
    basis: string
    issues: HistoryIssue[]
  } | null>(null)
  const incomingIssues = JSON.stringify(storedIssues ?? [])
  const [localPeople, setLocalPeople] = useState<RelationshipRecord[] | null>(
    null,
  )
  const incoming = JSON.stringify(
    events.map((event) => [
      event.eventRecordId,
      event.title,
      event.conditionGroupId,
      event.parentEventId,
      event.startValue,
      event.endValue,
    ]),
  )
  useEffect(() => {
    setLocalEvents(null)
    setLocalIssues(null)
    setLocalPeople(null)
  }, [incoming])
  const shown = localEvents ?? events
  const people = localPeople ?? relationships
  const issues = resolveHistoryIssues(
    shown,
    localIssues?.basis === incomingIssues ? localIssues.issues : storedIssues,
  )
  const tree = buildHistoryTree({
    events: shown,
    relationships: people,
    dateOfBirth,
    screening,
    professionals,
    issues,
  })
  const [selection, setSelection] = useState<Selection | null>(null)
  const [mode, setMode] = useState<"view" | "edit">("view")
  const [draft, setDraft] = useState<EventRecord | null>(null)
  const [issueDraft, setIssueDraft] = useState<HistoryIssue | null>(null)
  const [smartKind, setSmartKind] = useState<SmartEventKind>("episode")
  const [treatmentType, setTreatmentType] = useState<TreatmentTypeChoice | "">(
    "",
  )
  const [isNew, setIsNew] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [ready, setReady] = useState(false)
  const [unplacedDraftOpen, setUnplacedDraftOpen] = useState(false)
  const [unplacedDraftSaving, setUnplacedDraftSaving] = useState(false)
  const [unplacedDraftError, setUnplacedDraftError] = useState<string | null>(
    null,
  )
  const [unplacedDirty, setUnplacedDirty] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  useEffect(() => setReady(true), [])

  function publishEvents(next: EventRecord[]) {
    setLocalEvents(next)
    onEventsChange?.(next)
  }

  function publishIssues(next: HistoryIssue[]) {
    setLocalIssues({ basis: incomingIssues, issues: next })
    onIssuesChange?.(next)
  }

  function close() {
    setSelection(null)
    setDraft(null)
    setIssueDraft(null)
    setMode("view")
    setIsNew(false)
    setError(null)
    setSmartKind("episode")
    setTreatmentType("")
    setUnplacedDirty(false)
  }

  function requestClose() {
    close()
  }

  function openEntry(id: string) {
    const entry = shown.find((event) => event.eventRecordId === id)
    const issue = issues.find((item) => item.issueId === id)
    if (entry) {
      setSelection({ kind: "entry", id })
      setDraft({ ...entry })
      setIssueDraft(null)
    } else if (issue) {
      setSelection({ kind: "issue", id })
      setIssueDraft({ ...issue })
      const episode = shown.find(
        (event) =>
          event.conditionGroupId === id && isConditionEvent(event.eventType),
      )
      setDraft(episode ? { ...episode } : null)
    }
    setMode("view")
    setIsNew(false)
    setError(null)
  }

  function startNewIssue(
    about: "self" | "significant_other",
    category: ConditionEventType,
  ) {
    setSelection({ kind: "new_issue", about, category })
    setIssueDraft(blankIssueDraft(category, about))
    setDraft(blankEpisodeForIssue(category, about))
    setMode("edit")
    setIsNew(true)
    setError(null)
  }

  function startNewEvent(options: {
    about: "self" | "significant_other"
    issueId?: string
    parentEventId?: string
    category?: EventType
    /** Pre-select from ⊕ Episode / Treatment / Other event. */
    initialKind?: SmartEventKind
  }) {
    const issue = options.issueId
      ? issues.find((item) => item.issueId === options.issueId)
      : undefined
    const parent = options.parentEventId
      ? shown.find((event) => event.eventRecordId === options.parentEventId)
      : undefined
    const category =
      options.category ??
      issue?.category ??
      parent?.eventType ??
      ("emotional_problems" as EventType)
    const about = issue?.about ?? parent?.about ?? options.about
    const kind = options.initialKind ?? "episode"
    const treatment =
      kind === "treatment"
        ? ("hospital_admission" as TreatmentTypeChoice)
        : ("" as TreatmentTypeChoice | "")
    setSelection({
      kind: "new_event",
      about,
      issueId: options.issueId,
      parentEventId: options.parentEventId,
      category,
    })
    setSmartKind(kind)
    setTreatmentType(treatment)
    setDraft({
      ...emptyEvent(
        eventTypeForSmartKind(kind, {
          category,
          treatmentType: treatment,
        }),
        0,
      ),
      eventRecordId: "",
      about,
      relationshipRecordId:
        issue?.relationshipRecordId ?? parent?.relationshipRecordId ?? null,
      aboutOther: issue?.aboutOther ?? parent?.aboutOther ?? "",
      conditionGroupId: options.issueId ?? parent?.conditionGroupId ?? null,
      parentEventId: options.parentEventId ?? null,
    })
    setIssueDraft(null)
    setMode("edit")
    setIsNew(true)
    setError(null)
  }

  function startStep(parent: EventRecord) {
    setSelection({ kind: "step", parentId: parent.eventRecordId })
    setDraft({
      ...emptyEvent(parent.eventType, 0),
      eventRecordId: "",
      about: parent.about,
      relationshipRecordId: parent.relationshipRecordId,
      aboutOther: parent.aboutOther,
      conditionGroupId: parent.conditionGroupId,
      parentEventId: parent.eventRecordId,
    })
    setMode("edit")
    setIsNew(true)
    setError(null)
  }

  async function save() {
    if (selection?.kind === "new_issue" && issueDraft) {
      setPending(true)
      setError(null)
      const first =
        draft &&
        (draft.startValue.trim() ||
          draft.endValue.trim() ||
          draft.resolvedOrOngoing === "ongoing")
          ? {
              startPrecision: draft.startPrecision,
              startValue: draft.startValue,
              endPrecision: draft.endPrecision,
              endValue: draft.endValue,
              endOngoing: draft.endOngoing,
              resolvedOrOngoing: draft.resolvedOrOngoing,
            }
          : null
      const result = await createHistoryIssueAction(clientId, issueDraft, first)
      setPending(false)
      if (result.error || !result.issue) {
        setError(result.error ?? couldNot("save", "this issue"))
        return
      }
      publishIssues([...issues, result.issue])
      if (result.event) publishEvents([...shown, result.event])
      setIssueDraft(result.issue)
      setDraft(result.event ?? null)
      setSelection({ kind: "issue", id: result.issue.issueId })
      setIsNew(false)
      setMode("view")
      return
    }
    if (!draft) return
    setPending(true)
    setError(null)
    const result = isNew
      ? await createEventAction(clientId, draft)
      : await updateEventAction(clientId, draft)
    setPending(false)
    if (result.error || !result.event) {
      setError(result.error ?? couldNot("save", "this entry"))
      return
    }
    publishEvents(
      isNew
        ? [...shown, result.event]
        : shown.map((event) =>
            event.eventRecordId === result.event!.eventRecordId
              ? result.event!
              : event,
          ),
    )
    setDraft(result.event)
    setSelection({ kind: "entry", id: result.event.eventRecordId })
    setIsNew(false)
    setMode("view")
  }

  function cancel() {
    if (isNew) {
      close()
      return
    }
    const saved = shown.find(
      (event) => event.eventRecordId === draft?.eventRecordId,
    )
    if (saved) setDraft({ ...saved })
    setMode("view")
    setError(null)
  }

  /** Browser-only — opens the shared person form; no write until Save. */
  function startUnplacedPersonDraft() {
    setUnplacedDraftOpen(true)
    setUnplacedDraftError(null)
  }

  async function saveUnplacedPersonDraft(fields: PersonDraft) {
    setUnplacedDraftSaving(true)
    setUnplacedDraftError(null)
    try {
      const result = await createUnplacedPersonAction(clientId, {
        givenName: fields.givenName,
        sex: fields.sex,
        dateOfBirth: fields.dateOfBirth,
        healthStatus: fields.healthStatus,
        deceased: fields.deceased,
        dateOfDeath: fields.dateOfDeath,
        supportive: fields.supportive,
        conflict: fields.conflict,
        qualityOfRelationship: fields.qualityOfRelationship,
        dependency: fields.dependency,
        livingSituation: fields.livingSituation,
        notKnown: fields.notKnown,
        blockRoleType: fields.blockRoleType,
      })
      if (!result || ("error" in result && result.error)) {
        setUnplacedDraftError(
          result && "error" in result && result.error
            ? String(result.error)
            : couldNot("add", "the person"),
        )
        return
      }
      if ("relationships" in result && result.relationships) {
        setLocalPeople(result.relationships)
        const createdId =
          "createdMemberId" in result &&
          typeof result.createdMemberId === "string"
            ? result.createdMemberId
            : result.relationships.find(
                (person) =>
                  !people.some(
                    (existing) =>
                      existing.relationshipRecordId ===
                      person.relationshipRecordId,
                  ),
              )?.relationshipRecordId
        if (createdId && issueDraft) {
          setIssueDraft({
            ...issueDraft,
            relationshipRecordId: createdId,
            aboutOther: "",
          })
        }
      }
      setUnplacedDraftOpen(false)
    } finally {
      setUnplacedDraftSaving(false)
    }
  }

  async function remove() {
    if (!draft?.eventRecordId) return
    setConfirmRemove(true)
  }

  async function confirmRemoveEntry() {
    if (!draft?.eventRecordId) return
    setPending(true)
    const result = await deleteEventAction(clientId, draft.eventRecordId)
    setPending(false)
    if (result.error) {
      setError(result.error)
      return
    }
    publishEvents(
      shown.filter(
        (event) =>
          event.eventRecordId !== draft.eventRecordId &&
          event.parentEventId !== draft.eventRecordId,
      ),
    )
    close()
  }

  const selectedIssue =
    selection?.kind === "issue"
      ? (issues.find((item) => item.issueId === selection.id) ?? issueDraft)
      : selection?.kind === "new_event" && selection.issueId
        ? issues.find((item) => item.issueId === selection.issueId)
        : selection?.kind === "new_issue"
          ? issueDraft
          : undefined
  const selectedId =
    selection?.kind === "entry" || selection?.kind === "issue"
      ? selection.id
      : selection?.kind === "new_event"
        ? (selection.issueId ?? selection.parentEventId ?? null)
        : selection?.kind === "step"
          ? selection.parentId
          : null

  const contextForPanel = (() => {
    if (!selection) return null
    const about =
      selection.kind === "new_issue" || selection.kind === "new_event"
        ? selection.about
        : draft?.about === "significant_other"
          ? "significant_other"
          : selectedIssue?.about === "significant_other"
            ? "significant_other"
            : "self"
    const personId =
      selectedIssue?.relationshipRecordId ??
      issueDraft?.relationshipRecordId ??
      draft?.relationshipRecordId ??
      null
    const person = personId
      ? people.find((item) => item.relationshipRecordId === personId)
      : null
    const category =
      selection.kind === "new_issue"
        ? selection.category
        : selection.kind === "new_event"
          ? (selection.category ?? selectedIssue?.category ?? null)
          : (selectedIssue?.category ?? draft?.eventType ?? null)
    const issue =
      selectedIssue ??
      (selection.kind === "new_event" && selection.issueId
        ? issues.find((item) => item.issueId === selection.issueId)
        : null)
    return resolveFormContext(
      {
        clientName,
        about,
        person,
        aboutOther: selectedIssue?.aboutOther ?? draft?.aboutOther ?? "",
        category,
        issue: selection.kind === "new_issue" ? null : issue,
      },
      people,
    )
  })()

  const treeProps = {
    onOpen: openEntry,
    onAddEvent: readOnly
      ? undefined
      : (
          issueId: string,
          about: "self" | "significant_other",
          initialKind?: SmartEventKind,
        ) => {
          const found = issues.find((item) => item.issueId === issueId)
          startNewEvent({
            about,
            issueId,
            category: found?.category,
            initialKind,
          })
        },
    onAddNestedEvent: readOnly
      ? undefined
      : (parentEventId: string, about: "self" | "significant_other") => {
          void about
          const parent = shown.find(
            (event) => event.eventRecordId === parentEventId,
          )
          if (parent) {
            // ⊕ Step under Episode / Treatment / Other (and nested events).
            startStep(parent)
            return
          }
          startNewEvent({ about, parentEventId })
        },
    onAddCategory: readOnly
      ? undefined
      : (about: "self" | "significant_other", eventType: EventType) => {
          if (
            (CONDITION_EVENT_TYPES as readonly string[]).includes(eventType)
          ) {
            startNewIssue(about, eventType as ConditionEventType)
            return
          }
          startNewEvent({ about, category: eventType })
        },
    onScreeningChange:
      presentation === "interview" ? onScreeningChange : undefined,
    hideScreeningControls:
      presentation === "interview" ? hideScreeningControls : false,
    applyScreeningFilter: presentation === "interview",
    screening,
    historyClient: presentation === "interview" ? historyClient : undefined,
    renderHeadingAnswer:
      presentation === "interview" ? renderHeadingAnswer : undefined,
    onHeadingAdd: presentation === "interview" ? onHeadingAdd : undefined,
    selectedId,
    readOnly,
  }

  // While editing, keep a stable header — do not bind to draft.title (each
  // keystroke would rewrite the panel heading on mobile).
  const typedTitle = (words: string | undefined) => (words?.trim() ? asTyped(words.trim()) : null)
  const panelTitle =
    selection?.kind === "new_issue"
      ? "New issue"
      : selection?.kind === "new_event"
        ? "New event"
        : selection?.kind === "step" || draft?.parentEventId
          ? mode === "edit"
            ? "Step"
            : typedTitle(draft?.title) ?? "Step"
          : mode === "edit"
            ? draft
              ? EVENT_TYPE_LABELS[draft.eventType]
              : issueDraft
                ? (CONDITION_CATEGORY_LABELS[
                    issueDraft.category as ConditionEventType
                  ] ?? "Issue")
                : "History"
            : typedTitle(draft?.title) ??
              typedTitle(issueDraft?.title) ??
              (draft ? EVENT_TYPE_LABELS[draft.eventType] : "History")
  const panelSummary =
    mode !== "view"
      ? undefined
      : selection?.kind === "issue" && selectedIssue
        ? [
            CONDITION_CATEGORY_LABELS[
              selectedIssue.category as ConditionEventType
            ] ?? selectedIssue.category,
            draft
              ? [
                  dated(draft.startPrecision, draft.startValue, dateOfBirth),
                  draft.resolvedOrOngoing === "ongoing" || draft.endOngoing
                    ? "ongoing"
                    : dated(draft.endPrecision, draft.endValue, dateOfBirth),
                ]
                  .filter(Boolean)
                  .join("–")
              : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : draft
          ? [
              draft.parentEventId
                ? "Step"
                : (EVENT_TYPE_LABELS[draft.eventType] ?? draft.eventType),
              dated(draft.startPrecision, draft.startValue, dateOfBirth),
            ]
              .filter(Boolean)
              .join(" · ")
          : undefined
  const panelLeading =
    mode === "view" && draft && selection?.kind !== "issue" ? (
      <Tag
        label={
          draft.parentEventId
            ? "Step"
            : isConditionEvent(draft.eventType)
              ? "Episode"
              : draft.eventType === "other_event"
                ? "Other"
                : "Treatment"
        }
      />
    ) : undefined

  const clientBody = (
    <>
      {medicationClient && (!groupFilter || groupFilter === "client") ? (
        <div className="mb-4 space-y-1">
          {medicationClient.everAdmitted ? (
            <ClientAnswerLine
              state="info"
              text={clientAnswerText(
                `Ever admitted: ${medicationClient.everAdmitted.label}`,
              )}
            />
          ) : null}
          {medicationClient.previousTherapy ? (
            <ClientAnswerLine
              state="info"
              text={clientAnswerText(
                `Previous therapy: ${medicationClient.previousTherapy.label}`,
              )}
            />
          ) : null}
          {medicationClient.everMedication ? (
            <ClientAnswerLine
              state="info"
              text={clientAnswerText(
                `Ever taken medication: ${medicationClient.everMedication.label}`,
              )}
            />
          ) : null}
          {medicationClient.currentlyTaking ? (
            <ClientAnswerLine
              state="info"
              text={clientAnswerText(
                `Currently taking: ${medicationClient.currentlyTaking.label}`,
              )}
            />
          ) : null}
        </div>
      ) : null}
      <SectionBody nodes={tree.client.children} about="self" {...treeProps} />
    </>
  )
  const familyBody = (
    <SectionBody
      nodes={tree.family.children}
      about="significant_other"
      {...treeProps}
    />
  )

  return (
    <div className="space-y-4">
      {groupFilter === "client" ? (
        clientBody
      ) : groupFilter === "significant_other" ? (
        familyBody
      ) : treePlace === "grouped" ? (
        <>
          <CardGroup title={tree.client.title}>{clientBody}</CardGroup>
          <CardGroup title={tree.family.title}>{familyBody}</CardGroup>
        </>
      ) : treePlace === "inside" || presentation === "interview" ? (
        <>
          {clientBody}
          {familyBody}
        </>
      ) : (
        <SectionCards>
          <TreeCard title={tree.client.title}>
            <SectionBody
              nodes={tree.client.children}
              about="self"
              {...treeProps}
            />
          </TreeCard>
          <TreeCard title={tree.family.title}>
            <SectionBody
              nodes={tree.family.children}
              about="significant_other"
              {...treeProps}
            />
          </TreeCard>
        </SectionCards>
      )}
      {ready && selection && (draft || issueDraft)
        ? createPortal(
            <SidePanel
              title={panelTitle}
              summary={panelSummary}
              leading={panelLeading}
              onDismiss={requestClose}
              dirty={
                mode === "edit" &&
                (isNew ||
                  Boolean(
                    draft &&
                      selection.kind === "entry" &&
                      isSectionFormDirty(
                        shown.find((event) => event.eventRecordId === selection.id) ?? null,
                        draft,
                      ),
                  ) ||
                  Boolean(
                    issueDraft &&
                      selectedIssue &&
                      isSectionFormDirty(selectedIssue, issueDraft),
                  ))
              }
              saving={pending}
              error={error}
              context={
                isNew && contextForPanel ? (
                  <ContextStrip
                    lines={contextForPanel.lines}
                    readOnly={readOnly}
                    editors={
                      mode === "edit"
                        ? {
                            about: (
                              <SingleChoiceField
                                id="context_about"
                                label="About"
                                value={
                                  draft?.about === "significant_other" ||
                                  issueDraft?.about === "significant_other"
                                    ? "significant_other"
                                    : "self"
                                }
                                required
                                clearable={false}
                                onChange={(about) => {
                                  const next =
                                    about === "significant_other"
                                      ? "significant_other"
                                      : "self"
                                  if (issueDraft)
                                    setIssueDraft({
                                      ...issueDraft,
                                      about: next,
                                    })
                                  if (draft) setDraft({ ...draft, about: next })
                                }}
                                options={[
                                  { value: "self", label: "Self" },
                                  {
                                    value: "significant_other",
                                    label: "Significant other history",
                                  },
                                ]}
                              />
                            ),
                            category:
                              selection.kind === "new_issue" && issueDraft ? (
                                <SingleChoiceField
                                  id="context_category"
                                  label="Category"
                                  value={issueDraft.category}
                                  required
                                  clearable={false}
                                  onChange={(category) => {
                                    if (
                                      (
                                        CONDITION_EVENT_TYPES as readonly string[]
                                      ).includes(category)
                                    ) {
                                      setIssueDraft({
                                        ...issueDraft,
                                        category:
                                          category as ConditionEventType,
                                      })
                                      if (draft) {
                                        setDraft({
                                          ...draft,
                                          eventType:
                                            category as ConditionEventType,
                                        })
                                      }
                                    }
                                  }}
                                  options={CONDITION_EVENT_TYPES.map(
                                    (option) => ({
                                      value: option,
                                      label: CONDITION_CATEGORY_LABELS[option],
                                    }),
                                  )}
                                />
                              ) : undefined,
                          }
                        : undefined
                    }
                  />
                ) : null
              }
              footer={
                mode === "edit" ? (
                  <SidePanelFooter
                    saving={pending}
                    error={error}
                    onCancel={cancel}
                    onSave={() => void save()}
                    saveLabel="Save"
                    onRemove={isNew ? undefined : () => void remove()}
                  />
                ) : (
                  <SidePanelInfoFooter error={error} onEdit={() => setMode("edit")} />
                )
              }
            >
              {mode === "edit" ? (
                <>
                  {selection.kind === "new_issue" && issueDraft && draft ? (
                    <NewIssueForm
                      draft={issueDraft}
                      firstEpisode={draft}
                      dateOfBirth={dateOfBirth}
                      relationships={people}
                      onIssueChange={setIssueDraft}
                      onEpisodeChange={setDraft}
                      onAddPerson={startUnplacedPersonDraft}
                    />
                  ) : selection.kind === "new_event" && draft ? (
                    <NewEventForm
                      draft={draft}
                      kind={smartKind}
                      treatmentType={treatmentType}
                      category={selection.category ?? null}
                      dateOfBirth={dateOfBirth}
                      clientId={clientId}
                      medicalContacts={medicalContacts}
                      onKindChange={setSmartKind}
                      onTreatmentTypeChange={setTreatmentType}
                      onChange={setDraft}
                    />
                  ) : selection.kind === "step" && draft ? (
                    <StepEditor
                      draft={draft}
                      dateOfBirth={dateOfBirth}
                      onChange={setDraft}
                    />
                  ) : draft ? (
                    <EventEditor
                      draft={draft}
                      dateOfBirth={dateOfBirth}
                      relationships={people}
                      events={shown}
                      clientId={clientId}
                      medicalContacts={medicalContacts}
                      onChange={setDraft}
                      lockContext
                    />
                  ) : null}
                </>
              ) : (
                <>
                  {selection.kind === "issue" && selectedIssue ? (
                    <>
                      <PanelInfoFields
                        groups={issueInfoGroups(selectedIssue, draft)}
                      />
                      <PanelConnectedGroup
                        index={2}
                        links={shown
                          .filter(
                            (event) =>
                              event.conditionGroupId ===
                                selectedIssue.issueId && !event.parentEventId,
                          )
                          .map((event) => ({
                            id: event.eventRecordId,
                            label: `${EVENT_TYPE_LABELS[event.eventType] ?? event.eventType} · ${dated(event.startPrecision, event.startValue, dateOfBirth) || "No date"}`,
                            onOpen: () => openEntry(event.eventRecordId),
                          }))}
                        empty={emptyList("events", { yet: false })}
                      />
                    </>
                  ) : draft ? (
                    <PanelInfoFields groups={eventInfoGroups(draft)} />
                  ) : null}
                </>
              )}
            </SidePanel>,
            document.body,
          )
        : null}
      {ready && unplacedDraftOpen
        ? createPortal(
            <RelationshipPanelShell
              title="New person"
              dirty={unplacedDirty}
              saving={unplacedDraftSaving}
              error={unplacedDraftError}
              onDismiss={() => {
                setUnplacedDraftOpen(false)
                setUnplacedDraftError(null)
                setUnplacedDirty(false)
              }}
            >
              <NewPersonDraftForm
                block={null}
                people={people}
                role="unplaced"
                error={unplacedDraftError}
                saving={unplacedDraftSaving}
                title="New person"
                contextLine="Adding an unplaced person for History Who"
                onSave={(fields) => void saveUnplacedPersonDraft(fields)}
                onCancel={() => {
                  setUnplacedDraftOpen(false)
                  setUnplacedDraftError(null)
                }}
                onDirtyChange={setUnplacedDirty}
              />
            </RelationshipPanelShell>,
            document.body,
          )
        : null}
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title="Remove this history entry?"
        description="This removes the entry from the client's history. This can't be undone."
        confirmLabel="Remove"
        onConfirm={() => confirmRemoveEntry()}
      />
    </div>
  )
}

function StepEditor({
  draft,
  dateOfBirth,
  onChange,
}: {
  draft: EventRecord
  dateOfBirth: string | null
  onChange: (next: EventRecord) => void
}) {
  return (
    <div className="space-y-4">
      <TextField
        id="history_step_title"
        label="Title"
        value={draft.title}
        onChange={(title) => onChange({ ...draft, title })}
      />
      <FlexibleDateField
        id="history_step_date"
        dateLabel="Date"
        mode="client-at-event"
        clientDateOfBirth={dateOfBirth}
        value={draft.startPrecision === "age" ? "" : draft.startValue}
        legacyAge={draft.startPrecision === "age" ? draft.startValue : ""}
        onChange={(startValue) => {
          const next = storedPartial(startValue)
          onChange({
            ...draft,
            startPrecision: next.precision,
            startValue: next.value,
          })
        }}
      />
      <LongTextField
        id="history_step_note"
        label="Note"
        value={draft.description}
        onChange={(description) => onChange({ ...draft, description })}
      />
    </div>
  )
}

function dated(
  precision: StartPrecision | "",
  value: string,
  dateOfBirth: string | null,
): string {
  const when = formatPartialWhen(precision, value)
  const age = clientAgeAtStart(dateOfBirth, precision, value)
  return [when, age != null ? `age ${age}` : ""].filter(Boolean).join(" · ")
}

function TreeCard({ title, children }: { title: string; children: ReactNode }) {
  return <SectionCard title={title}>{children}</SectionCard>
}

type SectionBodyProps = {
  nodes: HistoryTreeNode[]
  about: "self" | "significant_other"
  onOpen: (id: string) => void
  onAddEvent?: (
    issueId: string,
    about: "self" | "significant_other",
    initialKind?: SmartEventKind,
  ) => void
  onAddNestedEvent?: (
    parentEventId: string,
    about: "self" | "significant_other",
  ) => void
  onAddCategory?: (
    about: "self" | "significant_other",
    eventType: EventType,
  ) => void
  onScreeningChange?: (
    key: HistoryQuestionKey,
    answer: ScreeningAnswer | "",
  ) => void
  hideScreeningControls?: boolean
  applyScreeningFilter?: boolean
  screening: ScreeningAnswers
  historyClient?: Partial<
    Record<HistoryQuestionKey, { label: string; apply: ScreeningAnswer }>
  >
  renderHeadingAnswer?: (key: HistoryQuestionKey) => ReactNode
  onHeadingAdd?: (key: HistoryQuestionKey) => void
  selectedId: string | null
  readOnly?: boolean
}

function SectionBody({ nodes, about, ...rest }: SectionBodyProps) {
  return (
    <div className="space-y-6">
      {nodes.map((node) =>
        node.kind === "section" ? (
          <CategoryBlock key={node.title} node={node} about={about} {...rest} />
        ) : null,
      )}
    </div>
  )
}

function CategoryBlock({
  node,
  about,
  onOpen,
  onAddEvent,
  onAddNestedEvent,
  onAddCategory,
  onScreeningChange,
  hideScreeningControls = false,
  applyScreeningFilter = false,
  screening,
  historyClient,
  renderHeadingAnswer,
  onHeadingAdd,
  selectedId,
  readOnly,
}: {
  node: Extract<HistoryTreeNode, { kind: "section" }>
  about: "self" | "significant_other"
} & Omit<SectionBodyProps, "nodes" | "about">) {
  const key = node.screeningKey as HistoryQuestionKey | undefined
  const question = key ? HISTORY_QUESTIONS[key] : undefined
  const locked =
    Boolean(key) &&
    node.children.some((child) => child.kind === "band" || child.kind === "row")
  const shown: ScreeningAnswer | "" = locked
    ? "yes"
    : key
      ? (screening[key] ?? "")
      : ""
  const suggestion = key ? historyClient?.[key] : undefined
  const headingAnswer =
    key && renderHeadingAnswer ? renderHeadingAnswer(key) : null
  const filterByScreening = applyScreeningFilter || Boolean(onScreeningChange)
  // With the answer under the heading, "None" / "Not asked" notes would repeat it.
  const treeChildren = headingAnswer
    ? node.children.filter((child) => child.kind !== "note")
    : filterByScreening && shown !== "yes" && shown !== ""
      ? node.children.filter((child) => child.kind === "note")
      : filterByScreening && shown === "yes"
        ? node.children.filter((child) => child.kind !== "note")
        : node.children
  const eventType = question?.eventType
  const showScreeningSelect = Boolean(
    onScreeningChange && key && !hideScreeningControls,
  )
  const categoryMode = question?.mode === "event" ? "event" : "condition"
  const headingAdd =
    !readOnly &&
    onAddCategory &&
    eventType &&
    (shown === "yes" || !onScreeningChange)
      ? historyTreeAddChoices({ type: "heading", mode: categoryMode })
      : null

  return (
    <div
      id={key ? `check-history-${key}` : undefined}
      className="scroll-mt-28 space-y-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className={cn(treeLayer1ClassName, "min-w-0 flex-1")}>
          {titleWords(node.title)}
        </h3>
        {showScreeningSelect ? (
          <TreeInlineSelect
            id={`history_${key}`}
            aria-label={node.title}
            value={shown}
            disabled={locked}
            onChange={(next) => {
              if (locked) return
              void onScreeningChange!(
                key!,
                next === "yes" || next === "no" || next === "not_asked"
                  ? next
                  : "",
              )
            }}
          >
            <option value="">Select…</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
            <option value="not_asked">Not asked</option>
          </TreeInlineSelect>
        ) : null}
        {headingAdd && eventType ? (
          <TreeAddControl
            choices={headingAdd}
            aria-label={`Add under ${node.title}`}
            onSelect={() => {
              onAddCategory!(about, eventType)
              if (key) onHeadingAdd?.(key)
            }}
          />
        ) : null}
      </div>
      {headingAnswer}
      {suggestion && onScreeningChange && !hideScreeningControls ? (
        <FieldClientAnswer
          label={suggestion.label}
          matches={shown === suggestion.apply}
          recordedEmpty={!shown}
          onUse={
            locked
              ? undefined
              : () => void onScreeningChange(key!, suggestion.apply)
          }
        />
      ) : null}
      {treeChildren.length > 0 ? (
        <ConnectedList
          nodes={treeChildren}
          about={about}
          itemLayer={2}
          onOpen={onOpen}
          onAddEvent={onAddEvent}
          onAddNestedEvent={onAddNestedEvent}
          selectedId={selectedId}
          readOnly={readOnly}
        />
      ) : null}
    </div>
  )
}

function ConnectedList({
  nodes,
  about,
  itemLayer,
  onOpen,
  onAddEvent,
  onAddNestedEvent,
  selectedId,
  readOnly,
}: {
  nodes: HistoryTreeNode[]
  about: "self" | "significant_other"
  /** Visual layer for bands/rows in this list (2 under a category, 3 under an item). */
  itemLayer: 2 | 3 | 4
  onOpen: (id: string) => void
  onAddEvent?: (
    issueId: string,
    about: "self" | "significant_other",
    initialKind?: SmartEventKind,
  ) => void
  onAddNestedEvent?: (
    parentEventId: string,
    about: "self" | "significant_other",
  ) => void
  selectedId: string | null
  readOnly?: boolean
}) {
  return (
    <ul className="space-y-0.5">
      {nodes.map((node, index) => {
        const isLast = index === nodes.length - 1
        if (node.kind === "note") {
          return (
            <TreeBranch
              key={nodeKey(node, index)}
              intoLayer={itemLayer === 4 ? 3 : itemLayer}
              isLast={isLast}
            >
              <p className="flex min-h-10 items-center px-1 text-sm text-muted-foreground italic">
                {node.text}
              </p>
            </TreeBranch>
          )
        }
        if (node.kind === "band") {
          const layer = historyVisualLayer("band", { parentLayer: 1 })
          const selected = selectedId === node.id
          const issueAdd =
            !readOnly && onAddEvent
              ? historyTreeAddChoices({ type: "issue" })
              : null
          return (
            <TreeBranch
              key={nodeKey(node, index)}
              intoLayer={layer}
              isLast={isLast}
            >
              <TreeLineRow
                layer={2}
                selected={selected}
                onOpen={() => onOpen(node.id)}
                addChoices={issueAdd}
                addAriaLabel={`Add under ${node.heading}`}
                onAdd={(choiceId) => {
                  const kind =
                    choiceId === "treatment"
                      ? "treatment"
                      : choiceId === "other"
                        ? "other"
                        : "episode"
                  onAddEvent?.(node.id, about, kind)
                }}
              >
                <span
                  className={cn(
                    treeLayer2TitleClassName,
                    treeSelectedTitleClassName(selected),
                  )}
                >
                  {node.heading}
                </span>
                {node.meta ? (
                  <span
                    className={cn(
                      treeLayer2MetaClassName,
                      treeSelectedTitleClassName(selected),
                    )}
                  >
                    {node.meta}
                  </span>
                ) : null}
                {node.needsWho ? (
                  <span
                    className={cn("mt-1 w-fit", statusColours.attention.pill)}
                  >
                    Needs who
                  </span>
                ) : null}
              </TreeLineRow>
              {node.children.length > 0 ? (
                <ConnectedList
                  nodes={node.children}
                  about={about}
                  itemLayer={3}
                  onOpen={onOpen}
                  onAddEvent={onAddEvent}
                  onAddNestedEvent={onAddNestedEvent}
                  selectedId={selectedId}
                  readOnly={readOnly}
                />
              ) : null}
            </TreeBranch>
          )
        }
        if (node.kind === "row") {
          const isStep = node.tag === "Step"
          void historyVisualLayer("row", {
            parentLayer: itemLayer === 2 ? 1 : 2,
            tag: node.tag,
          })
          const visualLayer: 2 | 3 | 4 = isStep
            ? 4
            : itemLayer === 2
              ? 2
              : itemLayer === 3
                ? 3
                : 4
          const selected = selectedId === node.id
          const { title, meta } = splitLine(node.line)
          const rowChildren = node.children.filter(
            (child) => child.kind !== "actions",
          )
          const titleClass =
            visualLayer === 2
              ? treeLayer2TitleClassName
              : visualLayer === 4
                ? treeLayer4TitleClassName
                : treeLayer3TitleClassName
          const metaClass =
            visualLayer === 2
              ? treeLayer2MetaClassName
              : visualLayer === 4
                ? treeLayer4MetaClassName
                : treeLayer3MetaClassName
          const nestable =
            !readOnly &&
            !isStep &&
            onAddNestedEvent &&
            node.tag !== "Episode" &&
            node.tag !== "Treatment" &&
            node.tag !== "Other"
          const stepAdd =
            !readOnly &&
            !isStep &&
            (node.tag === "Episode" ||
              node.tag === "Treatment" ||
              node.tag === "Other")
              ? historyTreeAddChoices({ type: "event_with_steps" })
              : null
          const nestAdd = nestable
            ? historyTreeAddChoices({ type: "nestable_event" })
            : null
          const rowAdd = stepAdd ?? nestAdd
          return (
            <TreeBranch
              key={nodeKey(node, index)}
              intoLayer={visualLayer}
              isLast={isLast}
            >
              <TreeLineRow
                layer={visualLayer}
                selected={selected}
                onOpen={() => onOpen(node.id)}
                addChoices={rowAdd}
                addAriaLabel={`Add under ${title}`}
                onAdd={(choiceId) => {
                  if (stepAdd && (choiceId === "step" || !choiceId)) {
                    onAddNestedEvent?.(node.id, about)
                    return
                  }
                  onAddNestedEvent?.(node.id, about)
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {node.tag ? <Tag label={node.tag} /> : null}
                  <span
                    className={cn(
                      titleClass,
                      treeSelectedTitleClassName(selected),
                      "min-w-0",
                    )}
                  >
                    {title}
                  </span>
                </span>
                {meta ? (
                  <span
                    className={cn(
                      metaClass,
                      treeSelectedTitleClassName(selected),
                      "w-full",
                    )}
                  >
                    {meta}
                  </span>
                ) : null}
              </TreeLineRow>
              {rowChildren.length > 0 ? (
                <ConnectedList
                  nodes={rowChildren}
                  about={about}
                  itemLayer={visualLayer === 2 ? 3 : 4}
                  onOpen={onOpen}
                  onAddEvent={onAddEvent}
                  onAddNestedEvent={onAddNestedEvent}
                  selectedId={selectedId}
                  readOnly={readOnly}
                />
              ) : null}
            </TreeBranch>
          )
        }
        return null
      })}
    </ul>
  )
}

function splitLine(line: string): { title: string; meta: string } {
  const [title, ...rest] = line.split(" · ")
  return { title: title ?? line, meta: rest.join(" · ") }
}

function Tag({ label }: { label: "Episode" | "Treatment" | "Other" | "Step" }) {
  return <span className={treeEventTagClassName}>{label}</span>
}

function nodeKey(node: HistoryTreeNode, index: number): string {
  if (node.kind === "note") return `${node.text}-${index}`
  if (node.kind === "section") return node.title
  if (node.kind === "actions") return `actions-${node.issueId ?? index}`
  return node.id
}
