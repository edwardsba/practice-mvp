"use client"

import {
  SaveRow,
  SelectField,
  SingleChoiceField,
  TextAreaField,
  TextField,
} from "@/components/client-background/fields"
import { FlexibleDateField } from "@/components/shared/date-fields"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
} from "@/components/shared/details"
import { Button } from "@/components/ui/button"
import { CardGroup } from "@/components/shared/section-card"
import { resolvedAbout } from "@/lib/client-background/interview-history"
import {
  describeClientAge,
  formatPartialWhen,
  lifeStageAtStart,
} from "@/lib/client-background/age"
import { displayedAge } from "@/lib/dates/age"
import {
  formatPartialDate,
  parsePartialDate,
  precisionForPartialDate,
} from "@/lib/dates/partial-date"
import {
  entryDetailGap,
  isTreatmentEvent,
  treatmentNeedsLink,
} from "@/lib/client-background/history-links"
import { PrescriberField } from "@/components/medical-contacts/prescriber-field"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import { personName } from "@/lib/client-background/tree"
import {
  ADMISSION_TYPES,
  ADMISSION_TYPE_LABELS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  RESOLVED_OR_ONGOING,
  SELF_HARM_TYPES,
  SELF_HARM_TYPE_LABELS,
  SUBSTANCE_STATUSES,
  SUBSTANCE_STATUS_LABELS,
  type EventRecord,
  type EventType,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

export function HistoryPanel({
  draft,
  editing,
  pending,
  error,
  dateOfBirth,
  relationships,
  events = [],
  clientId,
  medicalContacts = [],
  professionals = [],
  onEdit,
  onCancel,
  onBack,
  backLabel,
  hideBack = false,
  isNew = false,
  onChange,
  onSave,
  onRemove,
}: {
  draft: EventRecord | null
  editing: boolean
  pending: boolean
  error: string | null
  dateOfBirth: string | null
  relationships: RelationshipRecord[]
  events?: EventRecord[]
  clientId: string
  medicalContacts?: ProfessionalOption[]
  professionals?: ProfessionalOption[]
  onEdit: () => void
  onCancel: () => void
  onBack: () => void
  backLabel: string
  hideBack?: boolean
  isNew?: boolean
  onChange: (event: EventRecord) => void
  onSave: () => void
  onRemove: () => void
}) {
  if (!draft) {
    return (
      <CardGroup>
        <p className="text-center text-sm text-muted-foreground">
          Select an entry from the list, or add a new one
        </p>
      </CardGroup>
    )
  }

  return (
    <div className="min-w-0 space-y-4">
      {hideBack ? null : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 lg:hidden"
          onClick={onBack}
        >
          {backLabel}
        </Button>
      )}
      <CardGroup>
        <div className="flex items-start justify-between gap-3">
          <p className="font-medium">{entryListLabel(draft)}</p>
          {editing ? null : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={onEdit}
            >
              Edit
            </Button>
          )}
        </div>
        {editing ? (
          <>
            <EventEditor
              draft={draft}
              dateOfBirth={dateOfBirth}
              relationships={relationships}
              events={events}
              clientId={clientId}
              medicalContacts={medicalContacts}
              professionals={professionals}
              onChange={onChange}
            />
            <SaveRow
              pending={pending}
              error={error}
              onSave={onSave}
              extra={
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    disabled={pending}
                    onClick={onCancel}
                  >
                    Cancel
                  </Button>
                  {isNew ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-11"
                      disabled={pending}
                      onClick={onRemove}
                    >
                      Remove
                    </Button>
                  )}
                </>
              }
            />
          </>
        ) : (
          <EventReadOnly
            draft={draft}
            dateOfBirth={dateOfBirth}
            relationships={relationships}
          />
        )}
      </CardGroup>
    </div>
  )
}

export function HistoryTags({ entry }: { entry: EventRecord }) {
  const gap = entryDetailGap(entry)
  return (
    <>
      {gap ? (
        <span className={cn("shrink-0", statusColours.attention.pill)}>
          Needs detail
        </span>
      ) : null}
      {treatmentNeedsLink(entry) ? (
        <span className={cn("shrink-0", statusColours.attention.pill)}>
          Not linked
        </span>
      ) : null}
    </>
  )
}

function keptGroupId(episodes: EventRecord[], current: string | null): string {
  const stored = episodes.find(
    (episode) =>
      episode.conditionGroupId &&
      !episode.conditionGroupId.startsWith("title:"),
  )?.conditionGroupId
  if (stored) return stored
  if (current && !current.startsWith("title:")) return current
  return crypto.randomUUID()
}

function entryListLabel(entry: Pick<EventRecord, "title" | "eventType">) {
  return entry.title.trim() || EVENT_TYPE_LABELS[entry.eventType]
}

export function historyEntryLines(
  entry: EventRecord,
  dateOfBirth: string | null,
  relationships: RelationshipRecord[],
) {
  return {
    title: entryListLabel(entry),
    meta: `${rowWhen(entry, dateOfBirth)} · ${attributionLabel(entry, relationships)}`,
  }
}

function ageText(
  dateOfBirth: string | null,
  precision: EventRecord["startPrecision"],
  value: string,
) {
  return displayedAge(describeClientAge(dateOfBirth, precision, value))
}

function storedPartial(value: string) {
  const parsed = parsePartialDate(value)
  return {
    precision: precisionForPartialDate(parsed),
    value: formatPartialDate(parsed),
  }
}

function rowWhen(entry: EventRecord, dateOfBirth: string | null) {
  const formatted = formatPartialWhen(entry.startPrecision, entry.startValue)
  const described = describeClientAge(
    dateOfBirth,
    entry.startPrecision,
    entry.startValue,
  )
  const ageLabel = displayedAge(described)
  if (!formatted && described.kind === "none") return "Date not recorded"
  if (entry.startPrecision === "age") return formatted || "Date not recorded"
  if (described.kind === "before_birth") {
    return formatted
      ? `Before client was born · ${formatted}`
      : "Before client was born"
  }
  if (described.kind === "exact" && formatted)
    return `Age ${described.years} · ${formatted}`
  if (described.kind === "approximate" && formatted)
    return `Age ~${described.years} · ${formatted}`
  if (ageLabel && formatted) return `${ageLabel} · ${formatted}`
  if (ageLabel) return ageLabel
  return formatted
}

function attributionLabel(
  entry: EventRecord,
  relationships: RelationshipRecord[],
) {
  if (resolvedAbout(entry) === "self") return "Self"
  const person = relationships.find(
    (item) => item.relationshipRecordId === entry.relationshipRecordId,
  )
  if (person) return personName(person)
  return entry.aboutOther.trim() || "Significant other"
}

function yesNoLabel(value: boolean | null) {
  if (value == null) return ""
  return value ? "Yes" : "No"
}

function EventReadOnly({
  draft,
  dateOfBirth,
  relationships,
}: {
  draft: EventRecord
  dateOfBirth: string | null
  relationships: RelationshipRecord[]
}) {
  const stage = lifeStageAtStart(
    dateOfBirth,
    draft.startPrecision,
    draft.startValue,
  )
  const linked = relationships.find(
    (person) => person.relationshipRecordId === draft.relationshipRecordId,
  )

  return (
    <div>
      <DetailList>
        <DetailLine
          label="About"
          value={resolvedAbout(draft) === "self" ? "Self" : "Significant other"}
        />
        {resolvedAbout(draft) === "significant_other" ? (
          <DetailLine
            label="Who"
            value={
              (linked ? personName(linked) : draft.aboutOther).trim() || (
                <EmptyValue />
              )
            }
          />
        ) : null}
        <DetailLine
          label="Event type"
          value={EVENT_TYPE_LABELS[draft.eventType]}
        />
        {draft.eventType === "self_harm" ? (
          <DetailLine
            label="Type of self-harm behaviour"
            value={
              draft.selfHarmType ? (
                SELF_HARM_TYPE_LABELS[draft.selfHarmType]
              ) : (
                <EmptyValue />
              )
            }
          />
        ) : null}
        <DetailLine
          label="Title"
          value={draft.title.trim() ? draft.title : <EmptyValue />}
        />
        <LongTextValue label="Description">{draft.description}</LongTextValue>
        <DetailLine
          label="Start"
          value={
            formatPartialWhen(
              draft.startPrecision,
              draft.startValue,
            ).trim() || <EmptyValue />
          }
        />
        <DetailLine
          label="Client age at start"
          value={
            ageText(
              dateOfBirth,
              draft.startPrecision,
              draft.startValue,
            ).trim() || <EmptyValue />
          }
        />
        <DetailLine
          label="End"
          value={
            draft.resolvedOrOngoing === "ongoing"
              ? "Left blank — ongoing"
              : formatPartialWhen(
                  draft.endPrecision,
                  draft.endValue,
                ).trim() || <EmptyValue />
          }
        />
        {draft.resolvedOrOngoing === "ongoing" ? null : (
          <DetailLine
            label="Client age at end"
            value={
              ageText(
                dateOfBirth,
                draft.endPrecision,
                draft.endValue,
              ).trim() || <EmptyValue />
            }
          />
        )}
        {stage ? (
          <DetailLine
            label="Category"
            value={stage === "childhood" ? "Childhood" : "Adulthood"}
          />
        ) : null}
        <DetailLine
          label="Resolved / Ongoing"
          value={
            draft.resolvedOrOngoing === "ongoing" ? (
              "Ongoing"
            ) : draft.resolvedOrOngoing === "resolved" ? (
              "Resolved"
            ) : (
              <EmptyValue />
            )
          }
        />
        {draft.eventType === "substance_use" ? (
          <>
            <DetailLine
              label="Status"
              value={
                draft.substanceStatus ? (
                  SUBSTANCE_STATUS_LABELS[draft.substanceStatus]
                ) : (
                  <EmptyValue />
                )
              }
            />
            {draft.substanceStatus === "abstinent" ? (
              <DetailLine
                label="Abstinent since"
                value={
                  formatPartialWhen(
                    draft.abstinentSincePrecision,
                    draft.abstinentSinceValue,
                  ).trim() || <EmptyValue />
                }
              />
            ) : null}
          </>
        ) : null}
      </DetailList>
    </div>
  )
}

export function EventEditor({
  draft,
  dateOfBirth,
  relationships,
  events,
  clientId,
  medicalContacts,
  professionals,
  onChange,
  /** When set, About / Who / Event type are omitted (shown in the context strip instead). */
  lockContext,
  /** Who stays editable when opening a new family issue before a person is chosen. */
  showWho = false,
}: {
  draft: EventRecord
  dateOfBirth: string | null
  relationships: RelationshipRecord[]
  events: EventRecord[]
  clientId: string
  medicalContacts: ProfessionalOption[]
  professionals: ProfessionalOption[]
  onChange: (event: EventRecord) => void
  lockContext?: boolean
  showWho?: boolean
}) {
  const treatment = isTreatmentEvent(draft.eventType)
  const startLabel =
    draft.eventType === "psychiatric_admission"
      ? "Admitted"
      : draft.eventType === "medication"
        ? "Started"
        : "Start"
  const endLabel =
    draft.eventType === "psychiatric_admission"
      ? "Discharged"
      : draft.eventType === "medication"
        ? "Ended"
        : "End"
  const stage = lifeStageAtStart(
    dateOfBirth,
    draft.startPrecision,
    draft.startValue,
  )
  const whoValue = draft.relationshipRecordId
    ? draft.relationshipRecordId
    : resolvedAbout(draft) === "significant_other"
      ? "other"
      : ""
  void events

  function patch(partial: Partial<EventRecord>) {
    const next = { ...draft, ...partial }
    if (next.about !== "significant_other") {
      next.about = "self"
      next.relationshipRecordId = null
      next.aboutOther = ""
    } else if (next.relationshipRecordId) {
      next.aboutOther = ""
    }
    if (next.eventType !== "self_harm") {
      next.selfHarmType = ""
    }
    if (next.eventType !== "substance_use") {
      next.substanceStatus = ""
      next.abstinentSincePrecision = ""
      next.abstinentSinceValue = ""
    }
    if (next.resolvedOrOngoing === "ongoing") {
      next.endPrecision = ""
      next.endValue = ""
      next.endOngoing = true
    } else {
      next.endOngoing = false
    }
    onChange(next)
  }

  return (
    <div className="min-w-0 space-y-4">
      {!lockContext ? (
        <>
          <SingleChoiceField
            id={`${draft.eventRecordId}_about`}
            label="About"
            value={
              draft.about === "significant_other" ? "significant_other" : "self"
            }
            required
            clearable={false}
            onChange={(about) =>
              patch({
                about:
                  about === "significant_other" ? "significant_other" : "self",
                relationshipRecordId:
                  about === "significant_other"
                    ? draft.relationshipRecordId
                    : null,
                aboutOther:
                  about === "significant_other" ? draft.aboutOther : "",
              })
            }
            options={[
              { value: "self", label: "Self" },
              { value: "significant_other", label: "Significant other" },
            ]}
          />
          {draft.about === "significant_other" ? (
            <>
              <SelectField
                id={`${draft.eventRecordId}_who`}
                label="Who"
                value={whoValue}
                onChange={(value) => {
                  if (value === "other") {
                    patch({
                      about: "significant_other",
                      relationshipRecordId: null,
                      aboutOther: draft.aboutOther,
                    })
                    return
                  }
                  patch({
                    about: "significant_other",
                    relationshipRecordId: value || null,
                    aboutOther: "",
                  })
                }}
              >
                <option value="">Select…</option>
                {relationships.map((person) => (
                  <option
                    key={person.relationshipRecordId}
                    value={person.relationshipRecordId}
                  >
                    {personName(person)}
                  </option>
                ))}
                <option value="other">Other (describe)</option>
              </SelectField>
              {whoValue === "other" ? (
                <TextField
                  id={`${draft.eventRecordId}_who_other`}
                  label="Describe"
                  value={draft.aboutOther}
                  onChange={(aboutOther) =>
                    patch({
                      about: "significant_other",
                      relationshipRecordId: null,
                      aboutOther,
                    })
                  }
                />
              ) : null}
            </>
          ) : null}
          <SingleChoiceField
            id={`${draft.eventRecordId}_type`}
            label="Event type"
            value={draft.eventType}
            required
            clearable={false}
            onChange={(eventType) =>
              patch({ eventType: eventType as EventType })
            }
            options={EVENT_TYPES.filter(
              (eventType) =>
                eventType !== "family_events" || eventType === draft.eventType,
            ).map((eventType) => ({
              value: eventType,
              label: EVENT_TYPE_LABELS[eventType],
            }))}
          />
        </>
      ) : null}
      {lockContext && showWho && draft.about === "significant_other" ? (
        <>
          <SelectField
            id={`${draft.eventRecordId}_who`}
            label="Who"
            value={whoValue}
            onChange={(value) => {
              if (value === "other") {
                patch({
                  about: "significant_other",
                  relationshipRecordId: null,
                  aboutOther: draft.aboutOther,
                })
                return
              }
              patch({
                about: "significant_other",
                relationshipRecordId: value || null,
                aboutOther: "",
              })
            }}
          >
            <option value="">Select…</option>
            {relationships.map((person) => (
              <option
                key={person.relationshipRecordId}
                value={person.relationshipRecordId}
              >
                {personName(person)}
              </option>
            ))}
            <option value="other">Other (describe)</option>
          </SelectField>
          {whoValue === "other" ? (
            <TextField
              id={`${draft.eventRecordId}_who_other`}
              label="Describe"
              value={draft.aboutOther}
              onChange={(aboutOther) =>
                patch({
                  about: "significant_other",
                  relationshipRecordId: null,
                  aboutOther,
                })
              }
            />
          ) : null}
        </>
      ) : null}
      {draft.eventType === "self_harm" ? (
        <SingleChoiceField
          id={`${draft.eventRecordId}_self_harm_type`}
          label="Type of self-harm behaviour"
          value={draft.selfHarmType}
          onChange={(selfHarmType) =>
            patch({ selfHarmType: selfHarmType as EventRecord["selfHarmType"] })
          }
          options={SELF_HARM_TYPES.map((option) => ({
            value: option,
            label: SELF_HARM_TYPE_LABELS[option],
          }))}
        />
      ) : null}
      <TextField
        id={`${draft.eventRecordId}_title`}
        label={
          draft.eventType === "medication"
            ? "Medication name"
            : draft.eventType === "previous_therapy"
              ? "Who provided it"
              : draft.eventType === "other_treatment" ||
                  draft.eventType === "other_event"
                ? "Title"
                : "Title"
        }
        value={draft.title}
        onChange={(title) => patch({ title })}
        placeholder="Optional"
      />
      {draft.eventType === "psychiatric_admission" ? (
        <>
          <SingleChoiceField
            id={`${draft.eventRecordId}_admission_type`}
            label="Hospital admission type"
            value={draft.admissionType}
            onChange={(admissionType) =>
              patch({
                admissionType: admissionType as EventRecord["admissionType"],
              })
            }
            options={ADMISSION_TYPES.map((option) => ({
              value: option,
              label: ADMISSION_TYPE_LABELS[option],
            }))}
          />
          <TextField
            id={`${draft.eventRecordId}_facility`}
            label="Facility (optional)"
            value={draft.facility}
            onChange={(facility) => patch({ facility })}
          />
          <TextField
            id={`${draft.eventRecordId}_length`}
            label="Length"
            value={draft.admissionLength}
            onChange={(admissionLength) => patch({ admissionLength })}
          />
        </>
      ) : null}
      {draft.eventType === "medication" ? (
        <PrescriberField
          clientId={clientId}
          value={draft.prescriberProfessionalId}
          freeTextFallback={draft.prescriberName}
          medicalContacts={medicalContacts}
          professionals={professionals}
          onChange={(prescriberProfessionalId) =>
            patch({
              prescriberProfessionalId,
              prescriberName: "",
            })
          }
        />
      ) : null}
      <TextAreaField
        id={`${draft.eventRecordId}_description`}
        label="Description"
        value={draft.description}
        onChange={(description) => patch({ description })}
      />
      <FlexibleDateField
        id={`${draft.eventRecordId}_start`}
        dateLabel={startLabel}
        mode="client-at-event"
        clientDateOfBirth={dateOfBirth}
        value={draft.startPrecision === "age" ? "" : draft.startValue}
        legacyAge={draft.startPrecision === "age" ? draft.startValue : ""}
        onChange={(startValue) => {
          const next = storedPartial(startValue)
          patch({ startPrecision: next.precision, startValue: next.value })
        }}
      />
      {draft.resolvedOrOngoing === "ongoing" ? (
        <p className="text-xs text-muted-foreground">
          End date stays blank while this is ongoing.
        </p>
      ) : (
        <FlexibleDateField
          id={`${draft.eventRecordId}_end`}
          dateLabel={endLabel}
          mode="client-at-event"
          clientDateOfBirth={dateOfBirth}
          value={draft.endPrecision === "age" ? "" : draft.endValue}
          legacyAge={draft.endPrecision === "age" ? draft.endValue : ""}
          onChange={(endValue) => {
            const next = storedPartial(endValue)
            patch({ endPrecision: next.precision, endValue: next.value })
          }}
        />
      )}
      {stage ? (
        <p className="text-sm text-muted-foreground">
          Category: {stage === "childhood" ? "Childhood" : "Adulthood"}
        </p>
      ) : null}
      <SingleChoiceField
        id={`${draft.eventRecordId}_resolved`}
        label="Resolved / Ongoing"
        value={draft.resolvedOrOngoing}
        onChange={(resolvedOrOngoing) =>
          patch({
            resolvedOrOngoing:
              resolvedOrOngoing as EventRecord["resolvedOrOngoing"],
          })
        }
        options={RESOLVED_OR_ONGOING.map((option) => ({
          value: option,
          label: option === "ongoing" ? "Ongoing" : "Resolved",
        }))}
      />
      {draft.eventType === "substance_use" ? (
        <>
          <SingleChoiceField
            id={`${draft.eventRecordId}_substance_status`}
            label="Status"
            value={draft.substanceStatus}
            onChange={(substanceStatus) =>
              patch({
                substanceStatus:
                  substanceStatus as EventRecord["substanceStatus"],
              })
            }
            options={SUBSTANCE_STATUSES.map((option) => ({
              value: option,
              label: SUBSTANCE_STATUS_LABELS[option],
            }))}
          />
          {draft.substanceStatus === "abstinent" ? (
            <FlexibleDateField
              id={`${draft.eventRecordId}_abstinent`}
              dateLabel="Abstinent since"
              mode="date-only"
              value={
                draft.abstinentSincePrecision === "age"
                  ? ""
                  : draft.abstinentSinceValue
              }
              onChange={(abstinentSinceValue) => {
                const next = storedPartial(abstinentSinceValue)
                patch({
                  abstinentSincePrecision: next.precision,
                  abstinentSinceValue: next.value,
                })
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
