"use client"

import { useState, type ReactNode } from "react"
import { ChevronRight, X } from "lucide-react"

import {
  ChoiceButtons,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/client-background/fields"
import { FlexibleDateField } from "@/components/shared/date-fields"
import { SidePanel } from "@/components/shared/side-panel"
import {
  childTypesForBlock,
  rolesForBlock,
  siblingTypesForBlock,
  statusesForBlock,
} from "@/lib/client-background/relationship-blocks"
import { personCardSubtitle } from "@/lib/client-background/relationship-panel-display"
import { moveTargets } from "@/lib/client-background/relationship-tree"
import { todayDateString } from "@/lib/dates/practice-time"
import {
  ARRANGEMENT_TYPE_LABELS,
  ARRANGEMENT_TYPES,
  CAREGIVER_RELATIONSHIP_LABELS,
  CAREGIVER_RELATIONSHIPS,
  CHILD_TYPE_LABELS,
  CURRENT_BLOCK_STATUS_LABELS,
  DEPENDENCY_LABELS,
  DEPENDENCY_VALUES,
  HEALTH_STATUS_LABELS,
  HEALTH_STATUSES,
  NEVER_IN_A_RELATIONSHIP,
  PREVIOUS_BLOCK_STATUS_LABELS,
  RELATIONSHIP_LIVING_SITUATION_LABELS,
  RELATIONSHIP_LIVING_SITUATIONS,
  RELATIONSHIP_RATING_LABELS,
  RELATIONSHIP_RATING_VALUES,
  SEX_OPTIONS,
  SIBLING_BLOCK_TYPE_LABELS,
  type ArrangementType,
  type BlockKind,
  type BlockRole,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { cn } from "@/lib/utils"

export type PersonDraft = {
  givenName: string
  sex: string
  dateOfBirth: string
  blockRoleType: string
  healthStatus: RelationshipRecord["healthStatus"] | ""
  dateOfDeath: string
  supportive: RelationshipRecord["supportive"] | ""
  conflict: RelationshipRecord["conflict"] | ""
  qualityOfRelationship: string
  dependency: RelationshipRecord["dependency"] | ""
  livingSituation: RelationshipRecord["livingSituation"] | ""
  notKnown: boolean
  deceased: boolean
}

export const ROLE_LABELS: Record<BlockRole, string> = {
  partner: "Partner",
  child: "Child",
  parent: "Parent",
  sibling: "Sibling",
  caregiver: "Caregiver",
}

export const emptyPersonDraft: PersonDraft = {
  givenName: "",
  sex: "",
  dateOfBirth: "",
  blockRoleType: "",
  healthStatus: "",
  dateOfDeath: "",
  supportive: "",
  conflict: "",
  qualityOfRelationship: "",
  dependency: "",
  livingSituation: "",
  notKnown: false,
  deceased: false,
}

export function draftFromPerson(person: RelationshipRecord): PersonDraft {
  return {
    givenName: person.givenName,
    sex: person.sex,
    dateOfBirth: person.dateOfBirth,
    blockRoleType: person.blockRoleType ?? "",
    healthStatus: person.healthStatus,
    dateOfDeath: person.dateOfDeath,
    supportive: person.supportive,
    conflict: person.conflict,
    qualityOfRelationship: person.qualityOfRelationship,
    dependency: person.dependency,
    livingSituation: person.livingSituation,
    notKnown: person.notKnown,
    deceased: person.deceased,
  }
}

export function personFromDraft(person: RelationshipRecord, draft: PersonDraft): RelationshipRecord {
  const deceased = draft.healthStatus === "deceased" || (draft.deceased && draft.healthStatus === "")
  return {
    ...person,
    givenName: draft.givenName,
    sex: draft.sex as RelationshipRecord["sex"],
    dateOfBirth: draft.dateOfBirth,
    blockRoleType: draft.blockRoleType,
    healthStatus: draft.healthStatus,
    dateOfDeath: deceased ? draft.dateOfDeath : "",
    supportive: draft.supportive,
    conflict: draft.conflict,
    qualityOfRelationship: draft.qualityOfRelationship,
    dependency: draft.dependency,
    livingSituation: draft.livingSituation,
    notKnown: draft.notKnown,
    deceased,
  }
}

export function statusLabel(status: string): string {
  if (status === NEVER_IN_A_RELATIONSHIP) return "Never in a relationship"
  if (status in CURRENT_BLOCK_STATUS_LABELS) {
    return CURRENT_BLOCK_STATUS_LABELS[status as keyof typeof CURRENT_BLOCK_STATUS_LABELS]
  }
  if (status in PREVIOUS_BLOCK_STATUS_LABELS) {
    return PREVIOUS_BLOCK_STATUS_LABELS[status as keyof typeof PREVIOUS_BLOCK_STATUS_LABELS]
  }
  return status
}

export function typeOptionLabel(role: BlockRole | "" | undefined, value: string): string {
  if (!value) return ""
  if (role === "child" && value in CHILD_TYPE_LABELS) return CHILD_TYPE_LABELS[value as keyof typeof CHILD_TYPE_LABELS]
  if (role === "sibling" && value in SIBLING_BLOCK_TYPE_LABELS) {
    return SIBLING_BLOCK_TYPE_LABELS[value as keyof typeof SIBLING_BLOCK_TYPE_LABELS]
  }
  if (role === "parent") return value === "father" ? "Father" : "Mother"
  if (role === "caregiver" && value in CAREGIVER_RELATIONSHIP_LABELS) {
    return CAREGIVER_RELATIONSHIP_LABELS[value as keyof typeof CAREGIVER_RELATIONSHIP_LABELS]
  }
  return value
}

export function typesForRole(kind: BlockKind | null, role: BlockRole, arrangement: string): string[] {
  if (!kind) return []
  if (role === "child") return [...childTypesForBlock(kind)]
  if (role === "sibling") return [...siblingTypesForBlock(kind)]
  if (role === "parent") return ["mother", "father"]
  if (role === "caregiver" && arrangement !== "adoption") return [...CAREGIVER_RELATIONSHIPS]
  return []
}

/** Avatar circle for person info headers (passed as SidePanel `leading`). */
export function PersonAvatar({
  initial,
  deceased,
  size = "md",
}: {
  initial: string
  deceased: boolean
  size?: "md" | "sm"
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-sm font-medium",
        size === "md" ? "size-10" : "size-8 text-xs",
        deceased ? "border-2 border-dashed border-[#a1a1aa]" : "bg-muted"
      )}
      aria-hidden
    >
      {initial}
    </span>
  )
}

/**
 * @deprecated Prefer SidePanel `leading` + `title` + `summary`. Kept for rare
 * standalone headers outside the shared panel shell.
 */
export function PanelHeader({
  initial,
  deceased,
  title,
  subtitle,
  onClose,
  showTitle = true,
}: {
  initial: string
  deceased: boolean
  title: string
  subtitle: string
  onClose?: () => void
  showTitle?: boolean
}) {
  return (
    <header className={cn("flex items-start gap-3", showTitle || onClose ? "border-b px-4 py-4" : "mb-3")}>
      <PersonAvatar initial={initial} deceased={deceased} />
      <div className="min-w-0 flex-1">
        {showTitle ? <h2 className="text-lg font-semibold leading-snug break-words">{title}</h2> : null}
        {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground break-words">{subtitle}</p> : null}
      </div>
      {onClose ? (
        <button
          type="button"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-muted"
          aria-label="Close"
          onClick={onClose}
        >
          <X className="size-4" />
        </button>
      ) : null}
    </header>
  )
}

/**
 * Shared group heading for relationship / person panels.
 * From the second group on, a thin rule runs above the heading.
 */
export function PanelGroup({
  title,
  index = 0,
  children,
  empty,
}: {
  title: string
  /** 0-based group index within the panel — index > 0 draws the divider. */
  index?: number
  children?: ReactNode
  empty?: string
}) {
  return (
    <section className={cn(index > 0 && "border-t border-border pt-3.5 mt-3.5")}>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {children}
      {empty ? <p className="text-sm text-muted-foreground">{empty}</p> : null}
    </section>
  )
}

export function Facts({ rows }: { rows: { label: string; value: string }[] }) {
  if (rows.length === 0) return null
  return (
    <dl className="space-y-2 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[9.5rem_1fr] gap-2">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd>{row.value || "Not recorded"}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Tappable person card inside a relationship view / form. */
export function PersonCard({
  person,
  block,
  onOpen,
}: {
  person: RelationshipRecord
  block: RelationshipBlock | null
  onOpen: () => void
}) {
  const name =
    person.notKnown && person.blockRole === "parent"
      ? person.blockRoleType === "father"
        ? "Father"
        : "Mother"
      : person.givenName.trim() || "Unnamed"
  const subtitle = personCardSubtitle(person, block, todayDateString())
  return (
    <button
      type="button"
      className="flex min-h-11 w-full items-center gap-2 rounded-md border border-border px-3 py-2 text-left hover:bg-muted/50"
      onClick={onOpen}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{name}</span>
        {subtitle ? <span className="block truncate text-sm text-muted-foreground">{subtitle}</span> : null}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}

export function PersonFields({
  idPrefix,
  person,
  block,
  draft,
  onChange,
  /**
   * New relationship first-partner strip: Name, Sex, DOB/age only.
   * Prefer the full four-group form for add/edit person.
   */
  basicsOnly = false,
  /** Child Type option labels (e.g. step-child with partner name). */
  childTypeLabel,
  /** Start group index when nested inside another panel's groups. */
  groupIndexOffset = 0,
}: {
  idPrefix: string
  person: RelationshipRecord
  block: RelationshipBlock | null
  draft: PersonDraft
  onChange: (draft: PersonDraft) => void
  basicsOnly?: boolean
  childTypeLabel?: (type: string) => string
  groupIndexOffset?: number
}) {
  function patch(partial: Partial<PersonDraft>) {
    onChange({ ...draft, ...partial })
  }
  const role = person.blockRole
  const kind = block?.kind
  const childTypes = kind ? childTypesForBlock(kind) : []
  const siblingTypes = kind ? siblingTypesForBlock(kind) : []
  /** Prompt example lists four Sex choices as tap buttons; SEX_OPTIONS is four. */
  const sexOptions = SEX_OPTIONS.map((option) => ({ value: option, label: option }))

  const childTypeOptions = childTypes.map((type) => ({
    value: type,
    label: childTypeLabel ? childTypeLabel(type) : CHILD_TYPE_LABELS[type],
  }))
  const siblingTypeOptions = siblingTypes.map((type) => ({
    value: type,
    label: SIBLING_BLOCK_TYPE_LABELS[type],
  }))
  // Prompt example: Full | Half | Step | Adoptive — when the block offers ≤4 types, use taps.
  const typeField =
    role === "child" && childTypes.length > 0 ? (
      childTypeOptions.length <= 4 ? (
        <ChoiceButtons
          id={`${idPrefix}-child-type`}
          label="Type"
          value={draft.blockRoleType}
          onChange={(blockRoleType) => patch({ blockRoleType })}
          options={[...childTypeOptions, { value: "", label: "Not recorded" }].slice(0, 4)}
        />
      ) : (
        <SelectField
          id={`${idPrefix}-child-type`}
          label="Type"
          value={draft.blockRoleType}
          onChange={(blockRoleType) => patch({ blockRoleType })}
        >
          <option value="">Not recorded</option>
          {childTypes.map((type) => (
            <option key={type} value={type}>
              {childTypeLabel ? childTypeLabel(type) : CHILD_TYPE_LABELS[type]}
            </option>
          ))}
        </SelectField>
      )
    ) : role === "sibling" && siblingTypes.length > 0 ? (
      siblingTypeOptions.length <= 4 ? (
        <ChoiceButtons
          id={`${idPrefix}-sibling-type`}
          label="Type"
          value={draft.blockRoleType}
          onChange={(blockRoleType) => patch({ blockRoleType })}
          options={siblingTypeOptions}
        />
      ) : (
        <SelectField
          id={`${idPrefix}-sibling-type`}
          label="Type"
          value={draft.blockRoleType}
          onChange={(blockRoleType) => patch({ blockRoleType })}
        >
          {siblingTypes.map((type) => (
            <option key={type} value={type}>
              {SIBLING_BLOCK_TYPE_LABELS[type]}
            </option>
          ))}
        </SelectField>
      )
    ) : null

  if (basicsOnly) {
    return (
      <div className="space-y-3">
        <TextField id={`${idPrefix}-name`} label="Name" value={draft.givenName} onChange={(givenName) => patch({ givenName })} />
        <ChoiceButtons
          id={`${idPrefix}-sex`}
          label="Sex"
          value={draft.sex}
          onChange={(sex) => patch({ sex })}
          options={sexOptions}
        />
        <FlexibleDateField
          id={`${idPrefix}-dob`}
          dateLabel="Date of birth or age"
          mode="person"
          value={draft.dateOfBirth}
          onChange={(dateOfBirth) => patch({ dateOfBirth })}
        />
        {role === "caregiver" && block?.arrangementType !== "adoption" ? (
          <SelectField
            id={`${idPrefix}-caregiver`}
            label="Relationship"
            value={draft.blockRoleType}
            onChange={(blockRoleType) => patch({ blockRoleType })}
          >
            <option value="">Not recorded</option>
            {CAREGIVER_RELATIONSHIPS.map((type) => (
              <option key={type} value={type}>
                {CAREGIVER_RELATIONSHIP_LABELS[type]}
              </option>
            ))}
          </SelectField>
        ) : null}
      </div>
    )
  }

  return (
    <div>
      <PanelGroup title="Person's details" index={groupIndexOffset}>
        <div className="space-y-3">
          <TextField id={`${idPrefix}-name`} label="Name" value={draft.givenName} onChange={(givenName) => patch({ givenName })} />
          <ChoiceButtons
            id={`${idPrefix}-sex`}
            label="Sex"
            value={draft.sex}
            onChange={(sex) => patch({ sex })}
            options={sexOptions}
          />
          {typeField}
          {role === "parent" ? (
            <ChoiceButtons
              id={`${idPrefix}-parent`}
              label="Parent"
              value={draft.blockRoleType || "mother"}
              onChange={(blockRoleType) => patch({ blockRoleType })}
              options={[
                { value: "mother", label: "Mother" },
                { value: "father", label: "Father" },
              ]}
            />
          ) : null}
          {role === "caregiver" && block?.arrangementType !== "adoption" ? (
            <SelectField
              id={`${idPrefix}-caregiver`}
              label="Relationship"
              value={draft.blockRoleType}
              onChange={(blockRoleType) => patch({ blockRoleType })}
            >
              <option value="">Not recorded</option>
              {CAREGIVER_RELATIONSHIPS.map((type) => (
                <option key={type} value={type}>
                  {CAREGIVER_RELATIONSHIP_LABELS[type]}
                </option>
              ))}
            </SelectField>
          ) : null}
          {role === "parent" ? (
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.notKnown} onChange={(event) => patch({ notKnown: event.target.checked })} />
              Not known
            </label>
          ) : null}
          <FlexibleDateField
            id={`${idPrefix}-dob`}
            dateLabel="Date of birth or age"
            mode="person"
            value={draft.dateOfBirth}
            onChange={(dateOfBirth) => patch({ dateOfBirth })}
          />
        </div>
      </PanelGroup>

      <PanelGroup title="Health" index={groupIndexOffset + 1}>
        <div className="space-y-3">
          <SelectField
            id={`${idPrefix}-health`}
            label="Health"
            value={draft.healthStatus}
            onChange={(healthStatus) =>
              patch({
                healthStatus: healthStatus as PersonDraft["healthStatus"],
                deceased: healthStatus === "deceased",
              })
            }
          >
            <option value="">Not recorded</option>
            {HEALTH_STATUSES.map((option) => (
              <option key={option} value={option}>
                {HEALTH_STATUS_LABELS[option]}
              </option>
            ))}
          </SelectField>
          {draft.healthStatus === "deceased" || draft.deceased ? (
            <FlexibleDateField
              id={`${idPrefix}-died`}
              dateLabel="Year of death"
              mode="date-only"
              value={draft.dateOfDeath}
              onChange={(dateOfDeath) => patch({ dateOfDeath })}
            />
          ) : null}
        </div>
      </PanelGroup>

      <PanelGroup title="Home" index={groupIndexOffset + 2}>
        <div className="space-y-3">
          <SelectField
            id={`${idPrefix}-living`}
            label="Living situation"
            value={draft.livingSituation}
            onChange={(livingSituation) => patch({ livingSituation: livingSituation as PersonDraft["livingSituation"] })}
          >
            <option value="">Not recorded</option>
            {RELATIONSHIP_LIVING_SITUATIONS.map((option) => (
              <option key={option} value={option}>
                {RELATIONSHIP_LIVING_SITUATION_LABELS[option]}
              </option>
            ))}
          </SelectField>
          <SelectField
            id={`${idPrefix}-dependency`}
            label="Dependency"
            value={draft.dependency}
            onChange={(dependency) => patch({ dependency: dependency as PersonDraft["dependency"] })}
          >
            <option value="">Not recorded</option>
            {DEPENDENCY_VALUES.map((option) => (
              <option key={option} value={option}>
                {DEPENDENCY_LABELS[option]}
              </option>
            ))}
          </SelectField>
        </div>
      </PanelGroup>

      <PanelGroup title="Relationship with client" index={groupIndexOffset + 3}>
        <div className="space-y-3">
          <ChoiceButtons
            id={`${idPrefix}-support`}
            label="Supportive"
            value={draft.supportive}
            onChange={(supportive) => patch({ supportive: supportive as PersonDraft["supportive"] })}
            options={[
              ...RELATIONSHIP_RATING_VALUES.map((option) => ({
                value: option,
                label: RELATIONSHIP_RATING_LABELS[option],
              })),
              { value: "", label: "Not recorded" },
            ]}
          />
          <ChoiceButtons
            id={`${idPrefix}-conflict`}
            label="Conflict or strain"
            value={draft.conflict}
            onChange={(conflict) => patch({ conflict: conflict as PersonDraft["conflict"] })}
            options={[
              ...RELATIONSHIP_RATING_VALUES.map((option) => ({
                value: option,
                label: RELATIONSHIP_RATING_LABELS[option],
              })),
              { value: "", label: "Not recorded" },
            ]}
          />
          <TextAreaField
            id={`${idPrefix}-comment`}
            label="Comment"
            value={draft.qualityOfRelationship}
            onChange={(qualityOfRelationship) => patch({ qualityOfRelationship })}
          />
        </div>
      </PanelGroup>
    </div>
  )
}

export function BlockFields({
  block,
  locked,
  onChange,
  showChildrenQuestion = false,
  hideEndedForCurrent = true,
}: {
  block: RelationshipBlock
  locked: boolean
  onChange: (block: RelationshipBlock) => void
  /** Yes / None / Not asked — same as the interview Children dropdown. */
  showChildrenQuestion?: boolean
  hideEndedForCurrent?: boolean
}) {
  const statuses = statusesForBlock(block.kind)
  const hideEnded =
    hideEndedForCurrent &&
    (block.kind === "client_current" ||
      block.status === "married" ||
      block.status === "de_facto" ||
      block.status === "dating" ||
      block.status === "engaged" ||
      (block.status in CURRENT_BLOCK_STATUS_LABELS && block.kind !== "client_previous"))
  const showDates = block.kind !== "client_other_children"
  const showEnded = showDates && !hideEnded
  return (
    <div className="space-y-3">
      {statuses.length > 0 ? (
        locked ? (
          <div>
            <p className="mb-1.5 text-sm font-medium">Relationship status</p>
            <p className="text-sm">
              {statusLabel(block.status) || "Not recorded"}
              <span className="mt-1 block text-xs text-muted-foreground">Set by the client&apos;s relationship status.</span>
            </p>
          </div>
        ) : (
          <SelectField
            id={`${block.relationshipBlockId}-status`}
            label="Relationship status"
            value={block.status}
            onChange={(status) => onChange({ ...block, status })}
          >
            <option value="">Not recorded</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </SelectField>
        )
      ) : null}
      {block.status === "other" ? (
        <TextField
          id={`${block.relationshipBlockId}-other`}
          label="Other status"
          value={block.statusDetail}
          onChange={(statusDetail) => onChange({ ...block, statusDetail })}
        />
      ) : null}
      {block.kind === "client_other_children" ? (
        <TextField
          id={`${block.relationshipBlockId}-relationship`}
          label="Relationship"
          placeholder="e.g. IVF with a donor, sole adoption"
          value={block.statusDetail}
          onChange={(statusDetail) => onChange({ ...block, statusDetail })}
        />
      ) : null}
      {block.kind === "caregiver_arrangement" ? (
        <SelectField
          id={`${block.relationshipBlockId}-arrangement`}
          label="Arrangement"
          value={block.arrangementType}
          onChange={(arrangementType) => onChange({ ...block, arrangementType: arrangementType as ArrangementType | "" })}
        >
          <option value="">Not recorded</option>
          {ARRANGEMENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {ARRANGEMENT_TYPE_LABELS[type]}
            </option>
          ))}
        </SelectField>
      ) : null}
      {block.arrangementType === "other" ? (
        <TextField
          id={`${block.relationshipBlockId}-arrangement-detail`}
          label="Other arrangement"
          value={block.arrangementDetail}
          onChange={(arrangementDetail) => onChange({ ...block, arrangementDetail })}
        />
      ) : null}
      {showDates ? (
        <div className={cn("grid gap-3", showEnded ? "grid-cols-2" : "grid-cols-1")}>
          <FlexibleDateField
            id={`${block.relationshipBlockId}-start`}
            dateLabel="Started"
            mode="date-only"
            value={block.startedOn}
            onChange={(startedOn) => onChange({ ...block, startedOn })}
          />
          {showEnded ? (
            <FlexibleDateField
              id={`${block.relationshipBlockId}-end`}
              dateLabel="Ended"
              mode="date-only"
              value={block.endedOn}
              onChange={(endedOn) => onChange({ ...block, endedOn })}
            />
          ) : null}
        </div>
      ) : null}
      {showChildrenQuestion && (block.kind === "client_current" || block.kind === "client_previous") ? (
        <SelectField
          id={`${block.relationshipBlockId}-children`}
          label="Children"
          value={block.childrenAnswer || ""}
          onChange={(childrenAnswer) =>
            onChange({
              ...block,
              childrenAnswer: childrenAnswer === "yes" || childrenAnswer === "none" || childrenAnswer === "not_asked" ? childrenAnswer : "",
            })
          }
        >
          <option value="">Select…</option>
          <option value="yes">Yes</option>
          <option value="none">None</option>
          <option value="not_asked">Not asked</option>
        </SelectField>
      ) : null}
    </div>
  )
}

export function MoveStep({
  name,
  person,
  blocks,
  people,
  saving,
  error,
  onCancel,
  onMove,
}: {
  name: string
  person: RelationshipRecord
  blocks: RelationshipBlock[]
  people: RelationshipRecord[]
  saving: boolean
  error: string
  onCancel: () => void
  onMove: (destinationId: string, role: BlockRole, roleType: string) => Promise<void>
}) {
  const targets = moveTargets(blocks, person.relationshipBlockId ?? null, people)
  const [blockId, setBlockId] = useState("")
  const [role, setRole] = useState<BlockRole | "">("")
  const [roleType, setRoleType] = useState("")
  const target = targets.find((item) => item.id === blockId)
  const roles = target ? rolesForBlock(target.kind) : []
  const chosenRole = role && roles.includes(role) ? role : ""
  const arrangement = blocks.find((item) => item.relationshipBlockId === blockId)?.arrangementType ?? ""
  const types = chosenRole ? typesForRole(target?.kind ?? null, chosenRole, arrangement) : []
  const chosenType = types.includes(roleType) ? roleType : ""
  const ready = Boolean(blockId && chosenRole && (types.length === 0 || chosenType))
  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <h3 className="text-sm font-medium">Move {name} to…</h3>
        <fieldset className="space-y-1">
          <legend className="text-sm text-muted-foreground">Relationship</legend>
          {targets.map((item) => (
            <label key={item.id} className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="radio"
                name={`move-block-${person.relationshipRecordId}`}
                checked={blockId === item.id}
                onChange={() => {
                  setBlockId(item.id)
                  setRole("")
                  setRoleType("")
                }}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
        <fieldset className={cn("space-y-1", !blockId && "opacity-60")} disabled={!blockId}>
          <legend className="text-sm text-muted-foreground">Role</legend>
          {blockId ? (
            roles.map((item) => (
              <label key={item} className="flex min-h-10 items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`move-role-${person.relationshipRecordId}`}
                  checked={chosenRole === item}
                  onChange={() => {
                    setRole(item)
                    setRoleType("")
                  }}
                />
                {ROLE_LABELS[item]}
              </label>
            ))
          ) : (
            <p className="flex min-h-10 items-center text-sm text-muted-foreground">Choose a relationship first.</p>
          )}
        </fieldset>
        {chosenRole && types.length > 0 ? (
          <fieldset className="space-y-1">
            <legend className="text-sm text-muted-foreground">Type</legend>
            {types.map((item) => (
              <label key={item} className="flex min-h-10 items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`move-type-${person.relationshipRecordId}`}
                  checked={chosenType === item}
                  onChange={() => setRoleType(item)}
                />
                {typeOptionLabel(chosenRole, item)}
              </label>
            ))}
          </fieldset>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
      <footer className="flex items-center justify-end gap-2 border-t p-4">
        <button type="button" className="inline-flex min-h-10 items-center rounded-md border px-3 text-sm" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="inline-flex min-h-10 items-center rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-60"
          disabled={saving || !ready || chosenRole === ""}
          onClick={() => {
            if (chosenRole === "") return
            void onMove(blockId, chosenRole, chosenType)
          }}
        >
          Move
        </button>
      </footer>
    </>
  )
}

export function RelationshipPanelShell({
  ariaLabel,
  onDismiss,
  title,
  summary,
  leading,
  context,
  footer,
  children,
}: {
  ariaLabel: string
  onDismiss: () => void
  title?: string
  summary?: string
  leading?: ReactNode
  context?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <SidePanel
      title={title ?? ariaLabel}
      summary={summary}
      leading={leading}
      ariaLabel={ariaLabel}
      onDismiss={onDismiss}
      context={context}
      footer={footer}
    >
      {children}
    </SidePanel>
  )
}
