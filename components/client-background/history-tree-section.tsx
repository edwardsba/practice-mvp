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
import { PersonHistoryProvider } from "@/components/client-background/person-history"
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
import { CardGroup } from "@/components/shared/section-card"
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
  FAMILY_ORDER,
  gatherHistory,
  HEALTH_ORDER,
  historyByPerson,
  historyVisualLayer,
  type HistoryCategory,
  type HistoryTreeNode,
  type PeopleHistory,
} from "@/lib/client-background/history-tree"
import { historyTreeAddChoices } from "@/lib/client-background/tree-add"
import { isConditionEvent } from "@/lib/client-background/history-links"
import type { ScreeningAnswers } from "@/lib/client-background/interview-history"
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
  onEventsChange,
  onIssuesChange,
  about,
  place,
  /** Interview: the category's question answer, shown under its heading. */
  renderHeadingAnswer,
  /** Interview: ⊕ under a category heading was used (answers that question Yes). */
  onHeadingAdd,
  relatives,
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
  onEventsChange?: (events: EventRecord[]) => void
  onIssuesChange?: (issues: HistoryIssue[]) => void
  /** Whose history this is. */
  about: "self" | "significant_other"
  /**
   * `interview`: every category under its own heading, with its answer. `record`: Background,
   * where empty categories are two short lines and a relative's history is under that person.
   */
  place: "interview" | "record"
  renderHeadingAnswer?: (key: HistoryQuestionKey) => ReactNode
  onHeadingAdd?: (key: HistoryQuestionKey) => void
  /** Background only: the two trees the relatives are drawn in, and who has a line in them. */
  relatives?: { drawn: ReadonlySet<string>; trees: ReactNode }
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
  const treeInput = {
    events: shown,
    relationships: people,
    dateOfBirth,
    screening,
    professionals,
    issues,
  }
  const tree = buildHistoryTree(treeInput)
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
    personId: string | null = null,
  ) {
    setSelection({ kind: "new_issue", about, category })
    setIssueDraft({ ...blankIssueDraft(category, about), relationshipRecordId: personId })
    setDraft({ ...blankEpisodeForIssue(category, about), relationshipRecordId: personId })
    setMode("edit")
    setIsNew(true)
    setError(null)
  }

  function startNewEvent(options: {
    about: "self" | "significant_other"
    issueId?: string
    parentEventId?: string
    category?: EventType
    /** A relative's ⊕ already says who it is about. */
    personId?: string | null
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
        issue?.relationshipRecordId ??
        parent?.relationshipRecordId ??
        options.personId ??
        null,
      aboutOther: issue?.aboutOther ?? parent?.aboutOther ?? "",
      conditionGroupId: options.issueId ?? parent?.conditionGroupId ?? null,
      parentEventId: options.parentEventId ?? null,
    })
    setIssueDraft(null)
    setMode("edit")
    setIsNew(true)
    setError(null)
  }

  /** A new entry in one category, and about one relative when their own ⊕ was used. */
  function startCategory(key: HistoryQuestionKey, personId: string | null = null) {
    const { eventType, about: whose } = HISTORY_QUESTIONS[key]
    if (!eventType) return
    if ((CONDITION_EVENT_TYPES as readonly string[]).includes(eventType)) {
      startNewIssue(whose, eventType as ConditionEventType, personId)
    } else {
      startNewEvent({ about: whose, category: eventType, personId })
    }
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
      : (key: HistoryQuestionKey) => startCategory(key),
    renderHeadingAnswer: place === "interview" ? renderHeadingAnswer : undefined,
    onHeadingAdd: place === "interview" ? onHeadingAdd : undefined,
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

  const nodes = about === "self" ? tree.client.children : tree.family.children
  const body =
    place === "interview" ? (
      <SectionBody nodes={nodes} about={about} {...treeProps} />
    ) : about === "self" ? (
      <RecordBody nodes={nodes} about={about} {...treeProps} />
    ) : (
      <FamilyBody
        nodes={nodes}
        about={about}
        history={historyByPerson(treeInput, relatives?.drawn ?? new Set())}
        trees={relatives?.trees}
        onAddFor={readOnly ? undefined : startCategory}
        {...treeProps}
      />
    )

  return (
    <div className="space-y-4">
      {body}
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
  onAddCategory?: (key: HistoryQuestionKey) => void
  renderHeadingAnswer?: (key: HistoryQuestionKey) => ReactNode
  onHeadingAdd?: (key: HistoryQuestionKey) => void
  selectedId: string | null
  readOnly?: boolean
}

function SectionBody({ nodes, ...rest }: SectionBodyProps) {
  return (
    <div className="space-y-6">
      {nodes.map((node) =>
        node.kind === "section" ? (
          <CategoryBlock key={node.title} node={node} {...rest} />
        ) : null,
      )}
    </div>
  )
}

/** Background, the client's own history: what there is, then two short lines (IV-10). */
function RecordBody({ nodes, ...rest }: SectionBodyProps) {
  const { shown, none, toAsk } = gatherHistory(nodes, HEALTH_ORDER)
  return (
    <div className="space-y-4">
      {shown.length > 0 ? <SectionBody nodes={shown} {...rest} /> : null}
      <GatheredLines none={none} toAsk={toAsk} onAdd={rest.onAddCategory} />
    </div>
  )
}

const FAMILY_CHOICES = FAMILY_ORDER.map((key) => ({ id: key, label: titleWords(HISTORY_QUESTIONS[key].label) }))

/** Background, the family: each relative's history under that person in the trees (IV-10). */
function FamilyBody({
  nodes,
  history,
  trees,
  onAddFor,
  ...rest
}: SectionBodyProps & {
  history: PeopleHistory
  trees: ReactNode
  onAddFor?: (key: HistoryQuestionKey, personId?: string) => void
}) {
  const { none, toAsk } = gatherHistory(nodes, FAMILY_ORDER)
  const list = (items: HistoryTreeNode[], underPerson: boolean) => (
    <ConnectedList
      nodes={items}
      about={rest.about}
      itemLayer={2}
      underPerson={underPerson}
      onOpen={rest.onOpen}
      onAddEvent={rest.onAddEvent}
      onAddNestedEvent={rest.onAddNestedEvent}
      selectedId={rest.selectedId}
      readOnly={rest.readOnly}
    />
  )
  return (
    <PersonHistoryProvider
      value={{
        linesOf: (personId) => {
          const items = history.byPerson.get(personId)
          return items ? list(items, true) : null
        },
        choices: onAddFor ? FAMILY_CHOICES : null,
        add: (personId, choiceId) => onAddFor?.(choiceId as HistoryQuestionKey, personId),
      }}
    >
      {trees}
      <CardGroup>
        <div className="flex items-center gap-2">
          <h3 className={cn(treeLayer1ClassName, "min-w-0 flex-1")}>{titleWords("History of other relatives")}</h3>
          {onAddFor ? (
            <TreeAddControl
              choices={FAMILY_CHOICES}
              aria-label="Add history of another relative"
              onSelect={(choiceId) => onAddFor(choiceId as HistoryQuestionKey)}
            />
          ) : null}
        </div>
        {history.others.length > 0 ? list(history.others, false) : null}
        <GatheredLines none={none} toAsk={toAsk} />
      </CardGroup>
    </PersonHistoryProvider>
  )
}

/** "None" and "Still to ask", each on one line, so a gap never looks like a "no" (IV-10). */
function GatheredLines({
  none,
  toAsk,
  onAdd,
}: {
  none: HistoryCategory[]
  toAsk: HistoryCategory[]
  onAdd?: (key: HistoryQuestionKey) => void
}) {
  const lines = [
    { label: "None", items: none },
    { label: "Still to ask", items: toAsk },
  ].filter((line) => line.items.length > 0)
  if (lines.length === 0) return null
  return (
    <div className="space-y-1">
      {lines.map(({ label, items }) => (
        <div key={label} className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">
            <strong className="font-medium text-foreground">{label}:</strong>{" "}
            {items.map((item) => item.title).join(", ")}
          </p>
          {onAdd ? (
            <TreeAddControl
              choices={items.map((item) => ({ id: item.key, label: titleWords(item.title) }))}
              aria-label={`Add, from ${label}`}
              onSelect={(choiceId) => onAdd(choiceId as HistoryQuestionKey)}
            />
          ) : null}
        </div>
      ))}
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
  renderHeadingAnswer,
  onHeadingAdd,
  selectedId,
  readOnly,
}: {
  node: Extract<HistoryTreeNode, { kind: "section" }>
} & Omit<SectionBodyProps, "nodes">) {
  const key = node.screeningKey as HistoryQuestionKey | undefined
  const question = key ? HISTORY_QUESTIONS[key] : undefined
  const headingAnswer =
    key && renderHeadingAnswer ? renderHeadingAnswer(key) : null
  // With the answer under the heading, "None" / "Not asked" notes would repeat it.
  const treeChildren = headingAnswer
    ? node.children.filter((child) => child.kind !== "note")
    : node.children
  const headingAdd =
    !readOnly && onAddCategory && question?.eventType
      ? historyTreeAddChoices({ type: "heading", mode: question.mode })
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
        {headingAdd && key ? (
          <TreeAddControl
            choices={headingAdd}
            aria-label={`Add under ${node.title}`}
            onSelect={() => {
              onAddCategory!(key)
              onHeadingAdd?.(key)
            }}
          />
        ) : null}
      </div>
      {headingAnswer}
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
  underPerson = false,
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
  /** Under a relative in a tree: the small type of the deepest level, one step further in. */
  underPerson?: boolean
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
    <ul className={cn("space-y-0.5", underPerson && "ml-5")}>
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
                layer={underPerson ? 4 : 2}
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
                    underPerson ? treeLayer4TitleClassName : treeLayer2TitleClassName,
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
                  itemLayer={underPerson ? 4 : 3}
                  underPerson={underPerson}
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
          const visualLayer: 2 | 3 | 4 = isStep || underPerson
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
                  underPerson={underPerson}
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
