"use client"

import { useRef, useState, type ReactNode } from "react"

import {
  saveDemographicsAction,
  saveLivingSituationAction,
  updateBlockMemberAction,
} from "@/app/clients/[client_id]/background/actions"
import { AddButton, ClientAnswer, PartialDatePicker, ReadOnlyField, SaveRow, SelectField, TextField, YesNoDetail } from "@/components/client-background/fields"
import { PersonalDetailsPanel } from "@/components/client-background/personal-details-panel"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  dependantTickFromDependency,
  dependencyAfterDependantTick,
  emptyOtherInHome,
  householdPeopleFromRelationships,
  livingChoiceFromSituation,
  livingSituationFromChoice,
  type HouseholdLivingChoice,
} from "@/lib/client-background/household"
import { formatLivingWhoFactLines } from "@/lib/client-background/interview-facts"
import {
  ABORIGINAL_TORRES_STRAIT_LABELS,
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYED_WORK_STATUSES,
  HOUSING_STABILITY_OPTIONS,
  HOUSING_TYPE_OPTIONS,
  HOUSEHOLD_LABELS,
  HOUSEHOLD_OPTIONS,
  SEX_OPTIONS,
  SEXUAL_ORIENTATION_LABELS,
  SEXUAL_ORIENTATIONS,
  WORK_STATUS_LABELS,
  WORK_STATUSES,
  type Demographics,
  type EducationFields,
  type Household,
  type IdentityFields,
  type LivingSituationFields,
  type OccupationFields,
  type PreviousJob,
  type RelationshipRecord,
  type WorkStatus,
} from "@/lib/client-background/types"
import { formatPartialDateLabel } from "@/lib/client-background/age"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"
import { cn } from "@/lib/utils"

export function DemographicsSection({
  clientId,
  demographics,
  contactClient,
}: {
  clientId: string
  demographics: Demographics
  contactClient?: ContactDetailsClient
}) {
  const [savedOverride, setSavedOverride] = useState<{
    basis: Demographics
    value: Demographics
  } | null>(null)
  const saved = savedOverride?.basis === demographics ? savedOverride.value : demographics
  const [draft, setDraft] = useState(demographics)
  const [contactOverride, setContactOverride] = useState<{
    basis: ContactDetailsClient | undefined
    value: ContactDetailsClient
  } | null>(null)
  const contact =
    contactOverride && contactOverride.basis === contactClient
      ? contactOverride.value
      : contactClient
  const [editing, setEditing] = useState(false)
  const [personalDetailsOpen, setPersonalDetailsOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ethnicityButtonRef = useRef<HTMLButtonElement>(null)
  const { highlightClass, triggerHighlight } = useSectionHighlight()

  function updateIdentity(identity: IdentityFields) {
    setDraft({ ...draft, identity })
  }
  function updateEducation(education: EducationFields) {
    setDraft({ ...draft, education })
  }
  function updateOccupation(occupation: OccupationFields) {
    setDraft({ ...draft, occupation })
  }

  async function save() {
    setPending(true)
    setError(null)
    const demographicsResult = await saveDemographicsAction(clientId, draft)
    if (demographicsResult.error || !("demographics" in demographicsResult) || !demographicsResult.demographics) {
      setPending(false)
      setError(demographicsResult.error ?? "Could not save demographics.")
      return
    }
    setSavedOverride({ basis: demographics, value: demographicsResult.demographics })
    setDraft(demographicsResult.demographics)
    setPending(false)
    setEditing(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {editing ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              setDraft(saved)
              setError(null)
              setEditing(false)
            }}
          >
            Cancel
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setDraft(saved)
              setError(null)
              setEditing(true)
            }}
          >
            Edit
          </Button>
        )}
      </div>
      {editing ? (
        <form
          className="max-w-xl min-w-0 space-y-6"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <Subsection title="Identity" id="check-identity">
            <IdentityFieldsEditor value={draft.identity} onChange={updateIdentity} />
          </Subsection>
          <Subsection title="Education" divided>
            <EducationFieldsEditor value={draft.education} onChange={updateEducation} />
          </Subsection>
          <Subsection title="Occupation and financial" divided id="check-occupation">
            <OccupationFieldsEditor value={draft.occupation} onChange={updateOccupation} />
          </Subsection>
          <SaveRow pending={pending} error={error} onSave={() => void save()} />
        </form>
      ) : (
        <DemographicsReadOnly
          value={saved}
          onEditEthnicity={contact ? () => setPersonalDetailsOpen(true) : undefined}
          ethnicityButtonRef={ethnicityButtonRef}
          ethnicityHighlightClass={highlightClass("ethnicity")}
        />
      )}
      {personalDetailsOpen && contact ? (
        <PersonalDetailsPanel
          clientId={clientId}
          contact={contact}
          identity={saved.identity}
          initialSection="ethnicity"
          returnFocusRef={ethnicityButtonRef}
          onSaved={(updated) => {
            const nextDemographics = { ...saved, identity: updated.identity }
            setContactOverride({ basis: contactClient, value: updated.contact })
            setSavedOverride({ basis: demographics, value: nextDemographics })
            setDraft(nextDemographics)
            triggerHighlight("ethnicity")
          }}
          onClose={() => setPersonalDetailsOpen(false)}
        />
      ) : null}
    </div>
  )
}

export function LivingSituationSection({
  clientId,
  livingSituation,
  relationships: initialRelationships,
}: {
  clientId: string
  livingSituation: LivingSituationFields
  relationships: RelationshipRecord[]
}) {
  const [saved, setSaved] = useState(livingSituation)
  const [draft, setDraft] = useState(livingSituation)
  const [relationships, setRelationships] = useState(initialRelationships)
  const [editing, setEditing] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setPending(true)
    setError(null)
    const result = await saveLivingSituationAction(clientId, draft)
    if (result.error || !("livingSituation" in result) || !result.livingSituation) {
      setPending(false)
      setError(result.error ?? "Could not save living situation.")
      return
    }
    setSaved(result.livingSituation)
    setDraft(result.livingSituation)
    setPending(false)
    setEditing(false)
  }

  return (
    <div className="space-y-4" id="check-living">
      <div className="flex justify-end">
        {editing ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              setDraft(saved)
              setError(null)
              setEditing(false)
            }}
          >
            Cancel
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setDraft(saved)
              setError(null)
              setEditing(true)
            }}
          >
            Edit
          </Button>
        )}
      </div>
      {editing ? (
        <form
          className="max-w-xl min-w-0 space-y-6"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <LivingFieldsEditor
            value={draft}
            relationships={relationships}
            onChange={setDraft}
            onPersonChange={async (person) => {
              setRelationships((current) =>
                current.map((row) =>
                  row.relationshipRecordId === person.relationshipRecordId ? person : row
                )
              )
              await updateBlockMemberAction(clientId, person)
            }}
          />
          <SaveRow pending={pending} error={error} onSave={() => void save()} />
        </form>
      ) : (
        <div className="space-y-3">
          <ReadOnlyField label="Housing type" value={saved.housingType} />
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Who lives in the home</p>
            {formatLivingWhoFactLines(saved, relationships).length === 0 ? (
              <p className="text-sm">Not recorded</p>
            ) : (
              formatLivingWhoFactLines(saved, relationships).map((line) => (
                <p key={line} className="text-sm whitespace-pre-line">
                  {line}
                </p>
              ))
            )}
          </div>
          <ReadOnlyField label="Housing stability" value={saved.housingStability} />
        </div>
      )}
    </div>
  )
}

function Subsection({
  title,
  divided,
  children,
  id,
}: {
  title: string
  divided?: boolean
  children: ReactNode
  id?: string
}) {
  return (
    <section id={id} className={cn("scroll-mt-24 space-y-4", divided && "border-t pt-6")}>
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function DemographicsReadOnly({
  value,
  onEditEthnicity,
  ethnicityButtonRef,
  ethnicityHighlightClass = "",
}: {
  value: Demographics
  onEditEthnicity?: () => void
  ethnicityButtonRef?: React.RefObject<HTMLButtonElement | null>
  ethnicityHighlightClass?: string
}) {
  const pronouns = value.identity.pronouns
  const financial =
    value.occupation.financialConcerns === true
      ? "Yes"
      : value.occupation.financialConcerns === false
        ? "No"
        : ""
  const bornText =
    value.identity.bornInAustralia === true
      ? "Yes"
      : value.identity.bornInAustralia === false
        ? "No"
        : ""
  const atsiText = value.identity.aboriginalTorresStrait
    ? ABORIGINAL_TORRES_STRAIT_LABELS[value.identity.aboriginalTorresStrait]
    : ""
  const culturalText = value.identity.raceEthnicity.trim()
    ? value.identity.raceEthnicity.trim()
    : yesNoText(value.identity.culturalBackgroundYesNo, "")
  const languageText = value.identity.primaryLanguage.trim()
    ? value.identity.primaryLanguage.trim()
    : yesNoText(value.identity.languageOtherThanEnglish, "")
  const religionText = value.identity.religion.trim()
    ? value.identity.religion.trim()
    : yesNoText(value.identity.religionYesNo, "")

  return (
    <div className="max-w-xl space-y-6">
      <Subsection title="Identity" id="check-identity">
        <ReadOnlyField label="Sex" value={value.identity.sex} />
        <ReadOnlyField label="Gender identity" value={value.identity.genderIdentity} />
        <ReadOnlyField label="Pronouns" value={pronouns} />
        <ReadOnlyField label="Sexual orientation" value={orientationText(value.identity)} />
        <ReadOnlyField
          label="Disability"
          value={yesNoText(value.identity.disability, value.identity.disabilityDetail)}
        />
        <ReadOnlyField label="Accessibility needs" value={value.identity.accessibilityNeeds} />

        <div
          className={cn(
            "space-y-3 border-t pt-4 transition-colors duration-300",
            ethnicityHighlightClass && cn("p-3", ethnicityHighlightClass)
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ethnicity and religion
            </h4>
            {onEditEthnicity ? (
              <Button
                ref={ethnicityButtonRef}
                type="button"
                variant="outline"
                size="sm"
                onClick={onEditEthnicity}
              >
                Edit
              </Button>
            ) : null}
          </div>
          <ReadOnlyField label="Born in Australia?" value={bornText} />
          {value.identity.bornInAustralia === false ? (
            <>
              <ReadOnlyField label="Country of birth" value={value.identity.countryOfBirth} />
              <ReadOnlyField
                label="Age on arrival in Australia"
                value={value.identity.ageOnArrival != null ? String(value.identity.ageOnArrival) : ""}
              />
            </>
          ) : null}
          <ReadOnlyField label="Aboriginal or Torres Strait Islander?" value={atsiText} />
          <ReadOnlyField label="Cultural or ethnic background" value={culturalText} />
          <ReadOnlyField label="Language other than English at home" value={languageText} />
          <ReadOnlyField label="Religion or spiritual practice" value={religionText} />
        </div>
      </Subsection>
      <Subsection title="Education" divided>
        <ReadOnlyField label="Level of education" value={value.education.level} />
        <ReadOnlyField label="Field of study" value={value.education.fieldOfStudy} />
        <ReadOnlyField
          label="Currently studying"
          value={yesNoText(value.education.currentlyStudying, value.education.currentlyStudyingDetail)}
        />
        <ReadOnlyField
          label="Disruption to education"
          value={yesNoText(value.education.disruption, value.education.disruptionDetail)}
        />
      </Subsection>
      <Subsection title="Occupation and financial" divided id="check-occupation">
        <ReadOnlyField label="Work status" value={workStatusText(value.occupation)} />
        {value.occupation.role.trim() ? <ReadOnlyField label="Role" value={value.occupation.role} /> : null}
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Previous jobs</p>
          {value.occupation.previousJobs.length === 0 ? (
            <p className="text-sm">Not recorded</p>
          ) : (
            value.occupation.previousJobs.map((job) => (
              <p key={job.id} className="text-sm">
                {[job.role, jobDateRange(job)].filter(Boolean).join(" · ") || "Not recorded"}
              </p>
            ))
          )}
        </div>
        <ReadOnlyField label="Financial hardship" value={financial} />
      </Subsection>
    </div>
  )
}

function jobDateRange(job: PreviousJob) {
  const start = formatPartialDateLabel(job.started)
  const end = formatPartialDateLabel(job.ended)
  if (start && end) return `${start} – ${end}`
  return start || end
}

function orientationText(identity: IdentityFields): string {
  if (!identity.sexualOrientation) return ""
  if (identity.sexualOrientation === "another") return identity.sexualOrientationOther.trim() || "Another term"
  return SEXUAL_ORIENTATION_LABELS[identity.sexualOrientation]
}

function yesNoText(value: boolean | null, detail: string) {
  if (value == null) return ""
  if (!value) return "No"
  return detail.trim() ? `Yes — ${detail.trim()}` : "Yes"
}

function workStatusText(occupation: OccupationFields) {
  if (!occupation.workStatus) return ""
  if (occupation.workStatus === "other") {
    const other = occupation.workStatusOther.trim()
    return other ? `Other — ${other}` : "Other"
  }
  return WORK_STATUS_LABELS[occupation.workStatus]
}

function employedWorkStatus(status: WorkStatus | "") {
  return status !== "" && (EMPLOYED_WORK_STATUSES as readonly string[]).includes(status)
}

function withWorkStatus(value: OccupationFields, workStatus: WorkStatus | ""): OccupationFields {
  const employed = employedWorkStatus(workStatus)
  return {
    ...value,
    workStatus,
    role: employed ? value.role : "",
    employer: "",
    workStatusOther: workStatus === "other" ? value.workStatusOther : "",
  }
}

export function GenderSexualityFieldsEditor({
  value,
  onChange,
  onCommit,
  client,
}: {
  value: IdentityFields
  onChange: (value: IdentityFields) => void
  onCommit?: () => void
  client?: ClientBackgroundSuggestions["identity"]
}) {
  function apply(next: IdentityFields) {
    onChange(next)
    onCommit?.()
  }
  return (
    <>
      <SelectField
        id="sex"
        label="Sex"
        value={value.sex}
        client={
          client?.sex ? (
            <ClientAnswer
              label={client.sex.label}
              matches={value.sex === client.sex.apply}
              onUse={() => apply({ ...value, sex: client.sex!.apply })}
            />
          ) : undefined
        }
        onChange={(sex) => onChange({ ...value, sex })}
      >
        <option value="">Not recorded</option>
        {SEX_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </SelectField>
      <TextField
        id="gender_identity"
        label="Gender identity"
        value={value.genderIdentity}
        placeholder="if relevant"
        client={
          client?.genderIdentity ? (
            <ClientAnswer
              label={client.genderIdentity.label}
              matches={value.genderIdentity === client.genderIdentity.apply}
              onUse={() => apply({ ...value, genderIdentity: client.genderIdentity!.apply })}
            />
          ) : undefined
        }
        onChange={(genderIdentity) => onChange({ ...value, genderIdentity })}
      />
      <TextField
        id="pronouns"
        label="Pronouns"
        value={value.pronouns}
        client={
          client?.pronouns ? (
            <ClientAnswer
              label={client.pronouns.label}
              matches={value.pronouns === client.pronouns.apply}
              onUse={() => apply({ ...value, pronouns: client.pronouns!.apply })}
            />
          ) : undefined
        }
        onChange={(pronouns) => onChange({ ...value, pronouns })}
      />
      <SelectField
        id="sexual_orientation"
        label="Sexual orientation"
        value={value.sexualOrientation}
        client={
          client?.sexualOrientation ? (
            <ClientAnswer
              label={client.sexualOrientation.label}
              matches={
                value.sexualOrientation === client.sexualOrientation.apply.sexualOrientation &&
                value.sexualOrientationOther === client.sexualOrientation.apply.sexualOrientationOther
              }
              onUse={() =>
                apply({
                  ...value,
                  sexualOrientation: client.sexualOrientation!.apply.sexualOrientation as IdentityFields["sexualOrientation"],
                  sexualOrientationOther: client.sexualOrientation!.apply.sexualOrientationOther,
                })
              }
            />
          ) : undefined
        }
        onChange={(sexualOrientation) =>
          onChange({
            ...value,
            sexualOrientation: sexualOrientation as IdentityFields["sexualOrientation"],
            sexualOrientationOther: sexualOrientation === "another" ? value.sexualOrientationOther : "",
          })
        }
      >
        <option value="">Not recorded</option>
        {SEXUAL_ORIENTATIONS.map((option) => (
          <option key={option} value={option}>
            {SEXUAL_ORIENTATION_LABELS[option]}
          </option>
        ))}
      </SelectField>
      {value.sexualOrientation === "another" ? (
        <TextField
          id="sexual_orientation_other"
          label="Another term"
          value={value.sexualOrientationOther}
          onChange={(sexualOrientationOther) => onChange({ ...value, sexualOrientationOther })}
        />
      ) : null}
    </>
  )
}

export function DisabilityFieldsEditor({
  value,
  onChange,
  onCommit,
  client,
}: {
  value: IdentityFields
  onChange: (value: IdentityFields) => void
  onCommit?: () => void
  client?: ClientBackgroundSuggestions["identity"]
}) {
  function apply(next: IdentityFields) {
    onChange(next)
    onCommit?.()
  }
  const disability = client?.disability
  return (
    <>
      <YesNoDetail
        id="disability"
        label="Disability"
        value={value.disability}
        detail={value.disabilityDetail}
        client={
          disability ? (
            <ClientAnswer
              label={disability.label}
              matches={
                value.disability === disability.apply.value &&
                (disability.apply.value === false || value.disabilityDetail === disability.apply.detail)
              }
              onUse={() =>
                apply({
                  ...value,
                  disability: disability.apply.value,
                  disabilityDetail: disability.apply.detail,
                })
              }
            />
          ) : undefined
        }
        onChange={(disabilityValue) => onChange({ ...value, disability: disabilityValue })}
        onDetail={(disabilityDetail) => onChange({ ...value, disabilityDetail })}
      />
      <TextField
        id="accessibility"
        label="Accessibility needs"
        value={value.accessibilityNeeds}
        client={
          client?.accessibilityNeeds ? (
            <ClientAnswer
              label={client.accessibilityNeeds.label}
              matches={value.accessibilityNeeds === client.accessibilityNeeds.apply}
              onUse={() =>
                apply({ ...value, accessibilityNeeds: client.accessibilityNeeds!.apply })
              }
            />
          ) : undefined
        }
        onChange={(accessibilityNeeds) => onChange({ ...value, accessibilityNeeds })}
      />
    </>
  )
}

export function IdentityFieldsEditor({
  value,
  onChange,
  onCommit,
  client,
}: {
  value: IdentityFields
  onChange: (value: IdentityFields) => void
  onCommit?: () => void
  client?: ClientBackgroundSuggestions["identity"]
}) {
  return (
    <>
      <GenderSexualityFieldsEditor
        value={value}
        onChange={onChange}
        onCommit={onCommit}
        client={client}
      />
      <DisabilityFieldsEditor
        value={value}
        onChange={onChange}
        onCommit={onCommit}
        client={client}
      />
    </>
  )
}

export function LivingFieldsEditor({
  value,
  relationships,
  onChange,
  onCommit,
  onPersonChange,
  client,
}: {
  value: LivingSituationFields
  relationships: RelationshipRecord[]
  onChange: (value: LivingSituationFields) => void
  onCommit?: () => void
  onPersonChange?: (person: RelationshipRecord) => void | Promise<void>
  client?: ClientBackgroundSuggestions["living"]
}) {
  function apply(next: LivingSituationFields) {
    onChange(next)
    onCommit?.()
  }
  const housingType = client?.housingType
  const whoLivesWithLabel = client?.whoLivesWithLabel
  const housingStability = client?.housingStability
  const householdPeople = householdPeopleFromRelationships(relationships)
  const showPeople = value.household === "with_others"

  function setHousehold(household: Household | "") {
    apply({ ...value, household })
  }

  function patchPerson(
    person: RelationshipRecord,
    patch: Partial<Pick<RelationshipRecord, "livingSituation" | "dependency">>
  ) {
    void onPersonChange?.({ ...person, ...patch })
  }

  function setLivingChoice(person: RelationshipRecord, choice: HouseholdLivingChoice | "") {
    if (!choice) {
      patchPerson(person, { livingSituation: "" })
      return
    }
    patchPerson(person, { livingSituation: livingSituationFromChoice(choice) })
  }

  function setDependant(person: RelationshipRecord, ticked: boolean) {
    patchPerson(person, {
      dependency: dependencyAfterDependantTick(person.dependency, ticked),
    })
  }

  return (
    <>
      <SelectField
        id="household"
        label="Who lives in the home"
        value={value.household}
        client={
          whoLivesWithLabel ? (
            <ClientAnswer label={whoLivesWithLabel} matches={false} />
          ) : undefined
        }
        onChange={(next) => setHousehold(next as Household | "")}
      >
        <option value="">Not recorded</option>
        {HOUSEHOLD_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {HOUSEHOLD_LABELS[option]}
          </option>
        ))}
      </SelectField>

      {showPeople ? (
        <div className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground">People from relationships</p>
          {householdPeople.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No partners, children, parents, caregivers or siblings recorded.
            </p>
          ) : (
            householdPeople.map((person) => {
              const choice = livingChoiceFromSituation(person.livingSituation)
              const name = person.givenName.trim() || "Unnamed"
              const role =
                person.blockRole === "partner"
                  ? "partner"
                  : person.blockRole === "child"
                    ? person.blockRoleType === "step_child"
                      ? "step-child"
                      : "child"
                    : person.blockRole || "person"
              return (
                <div
                  key={person.relationshipRecordId}
                  className="space-y-2 rounded-md border px-3 py-3"
                >
                  <p className="text-sm font-medium">
                    {name}, {role}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["full_time", "Full-time"],
                        ["part_time", "Part-time"],
                        ["no", "No"],
                      ] as const
                    ).map(([valueKey, label]) => (
                      <button
                        key={valueKey}
                        type="button"
                        className={cn(
                          "min-h-10 rounded-md border px-3 text-sm",
                          choice === valueKey ? "border-foreground bg-muted" : "border-border"
                        )}
                        aria-pressed={choice === valueKey}
                        onClick={() => setLivingChoice(person, valueKey)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="flex min-h-10 items-center gap-2 text-sm">
                    <Checkbox
                      checked={dependantTickFromDependency(person.dependency)}
                      onCheckedChange={(checked) => setDependant(person, checked === true)}
                    />
                    Dependant
                  </label>
                </div>
              )
            })
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Others in the home</p>
            {(value.othersInHome ?? []).map((row, index) => (
              <div key={row.id} className="space-y-2 rounded-md border px-3 py-3">
                <TextField
                  id={`other_in_home_${row.id}`}
                  label="Who"
                  value={row.who}
                  onChange={(who) => {
                    const othersInHome = [...(value.othersInHome ?? [])]
                    othersInHome[index] = { ...row, who }
                    onChange({ ...value, othersInHome })
                  }}
                />
                <label className="flex min-h-10 items-center gap-2 text-sm">
                  <Checkbox
                    checked={row.dependant}
                    onCheckedChange={(checked) => {
                      const othersInHome = [...(value.othersInHome ?? [])]
                      othersInHome[index] = { ...row, dependant: checked === true }
                      onChange({ ...value, othersInHome })
                    }}
                  />
                  Dependant
                </label>
                <button
                  type="button"
                  className="min-h-10 text-sm text-destructive underline"
                  onClick={() => {
                    const othersInHome = (value.othersInHome ?? []).filter(
                      (item) => item.id !== row.id
                    )
                    apply({ ...value, othersInHome })
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
            <AddButton
              label="Add someone"
              onClick={() =>
                apply({
                  ...value,
                  othersInHome: [...(value.othersInHome ?? []), emptyOtherInHome()],
                })
              }
            />
          </div>
        </div>
      ) : null}

      <SelectField
        id="housing_type"
        label="Housing type"
        value={value.housingType}
        client={
          housingType ? (
            <ClientAnswer
              label={housingType.label}
              matches={value.housingType === housingType.apply}
              onUse={() => apply({ ...value, housingType: housingType.apply })}
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, housingType: next })}
      >
        <option value="">Not recorded</option>
        {HOUSING_TYPE_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="housing_stability"
        label="Housing stability"
        value={value.housingStability}
        client={
          housingStability ? (
            <ClientAnswer
              label={housingStability.label}
              matches={value.housingStability === housingStability.apply}
              onUse={() => apply({ ...value, housingStability: housingStability.apply })}
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, housingStability: next })}
      >
        <option value="">Not recorded</option>
        {HOUSING_STABILITY_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </SelectField>
    </>
  )
}

export function EducationFieldsEditor({
  value,
  onChange,
  onCommit,
  client,
}: {
  value: EducationFields
  onChange: (value: EducationFields) => void
  onCommit?: () => void
  client?: ClientBackgroundSuggestions["education"]
}) {
  function apply(next: EducationFields) {
    onChange(next)
    onCommit?.()
  }
  const level = client?.level
  const fieldOfStudy = client?.fieldOfStudy
  const currentlyStudying = client?.currentlyStudying
  const disruption = client?.disruption
  return (
    <>
      <SelectField
        id="education_level"
        label="Level of education"
        value={value.level}
        client={
          level ? (
            <ClientAnswer
              label={level.label}
              matches={value.level === level.apply}
              onUse={() => apply({ ...value, level: level.apply })}
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, level: next })}
      >
        <option value="">Not recorded</option>
        {EDUCATION_LEVEL_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </SelectField>
      <TextField
        id="field_of_study"
        label="Field of study"
        value={value.fieldOfStudy}
        client={
          fieldOfStudy ? (
            <ClientAnswer
              label={fieldOfStudy.label}
              matches={value.fieldOfStudy === fieldOfStudy.apply}
              onUse={() => apply({ ...value, fieldOfStudy: fieldOfStudy.apply })}
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, fieldOfStudy: next })}
      />
      <YesNoDetail
        id="currently_studying"
        label="Currently studying"
        value={value.currentlyStudying}
        detail={value.currentlyStudyingDetail}
        client={
          currentlyStudying ? (
            <ClientAnswer
              label={currentlyStudying.label}
              matches={
                value.currentlyStudying === currentlyStudying.apply.value &&
                (currentlyStudying.apply.value === false ||
                  value.currentlyStudyingDetail === currentlyStudying.apply.detail)
              }
              onUse={() =>
                apply({
                  ...value,
                  currentlyStudying: currentlyStudying.apply.value,
                  currentlyStudyingDetail: currentlyStudying.apply.detail,
                })
              }
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, currentlyStudying: next })}
        onDetail={(currentlyStudyingDetail) => onChange({ ...value, currentlyStudyingDetail })}
      />
      <YesNoDetail
        id="disruption"
        label="Disruption to education"
        value={value.disruption}
        detail={value.disruptionDetail}
        client={
          disruption ? (
            <ClientAnswer
              label={disruption.label}
              matches={
                value.disruption === disruption.apply.value &&
                (disruption.apply.value === false || value.disruptionDetail === disruption.apply.detail)
              }
              onUse={() =>
                apply({
                  ...value,
                  disruption: disruption.apply.value,
                  disruptionDetail: disruption.apply.detail,
                })
              }
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, disruption: next })}
        onDetail={(disruptionDetail) => onChange({ ...value, disruptionDetail })}
      />
    </>
  )
}

export function OccupationFieldsEditor({
  value,
  onChange,
  onCommit,
  client,
}: {
  value: OccupationFields
  onChange: (value: OccupationFields) => void
  onCommit?: () => void
  client?: ClientBackgroundSuggestions["occupation"]
}) {
  function updateJob(id: string, patch: Partial<PreviousJob>) {
    onChange({
      ...value,
      previousJobs: value.previousJobs.map((job) => (job.id === id ? { ...job, ...patch } : job)),
    })
  }

  function apply(next: OccupationFields) {
    onChange(next)
    onCommit?.()
  }

  const workStatus = client?.workStatus
  const role = client?.role
  const previousJob = client?.previousJob
  const previousJobMatches =
    previousJob != null &&
    value.previousJobs.some((job) => job.role === previousJob.apply.role)

  return (
    <>
      <SelectField
        id="work_status"
        label="Work status"
        value={value.workStatus}
        client={
          workStatus ? (
            <ClientAnswer
              label={workStatus.label}
              matches={
                value.workStatus === workStatus.apply.workStatus &&
                value.workStatusOther === workStatus.apply.workStatusOther
              }
              onUse={() =>
                apply({
                  ...withWorkStatus(value, workStatus.apply.workStatus),
                  workStatusOther: workStatus.apply.workStatusOther,
                })
              }
            />
          ) : undefined
        }
        onChange={(next) => onChange(withWorkStatus(value, next as WorkStatus | ""))}
      >
        <option value="">Not recorded</option>
        {WORK_STATUSES.map((option) => (
          <option key={option} value={option}>
            {WORK_STATUS_LABELS[option]}
          </option>
        ))}
      </SelectField>
      {employedWorkStatus(value.workStatus) ? (
        <TextField
          id="work_role"
          label="Role"
          value={value.role}
          client={
            role ? (
              <ClientAnswer
                label={role.label}
                matches={value.role === role.apply}
                onUse={() => apply({ ...value, role: role.apply })}
              />
            ) : undefined
          }
          onChange={(next) => onChange({ ...value, role: next })}
        />
      ) : null}
      {value.workStatus === "other" ? (
        <TextField
          id="work_status_other"
          label="Other work status"
          value={value.workStatusOther}
          onChange={(workStatusOther) => onChange({ ...value, workStatusOther })}
        />
      ) : null}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Previous jobs</p>
          {previousJob ? (
            <ClientAnswer
              label={previousJob.label}
              matches={previousJobMatches}
              onUse={
                previousJobMatches
                  ? undefined
                  : () =>
                      apply({
                        ...value,
                        previousJobs: [
                          ...value.previousJobs,
                          {
                            id: crypto.randomUUID(),
                            role: previousJob.apply.role,
                            employer: "",
                            started: "",
                            ended: "",
                          },
                        ],
                      })
              }
            />
          ) : null}
        </div>
        {value.previousJobs.map((job, index) => (
          <div key={job.id} className="space-y-4 rounded-md border p-4">
            <TextField id={`job_role_${job.id}`} label="Role" value={job.role} onChange={(role) => updateJob(job.id, { role })} />
            <PartialDatePicker
              id={`job_start_${job.id}`}
              dateLabel="Start"
              mode="date-only"
              value={job.started}
              onChange={(started) => updateJob(job.id, { started })}
            />
            <PartialDatePicker
              id={`job_end_${job.id}`}
              dateLabel="End"
              mode="date-only"
              value={job.ended}
              onChange={(ended) => updateJob(job.id, { ended })}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange({ ...value, previousJobs: value.previousJobs.filter((item) => item.id !== job.id) })
                onCommit?.()
              }}
            >
              Remove job {index + 1}
            </Button>
          </div>
        ))}
        <AddButton
          label="+ Add job"
          onClick={() => {
            onChange({
              ...value,
              previousJobs: [...value.previousJobs, { id: crypto.randomUUID(), role: "", employer: "", started: "", ended: "" }],
            })
            onCommit?.()
          }}
        />
      </div>
      <SelectField
        id="financial_concerns"
        label="Does the client have trouble affording everyday things, like food, medicine, transport or bills?"
        value={value.financialConcerns === true ? "yes" : value.financialConcerns === false ? "no" : ""}
        onChange={(next) =>
          onChange({
            ...value,
            financialConcerns: next === "yes" ? true : next === "no" ? false : null,
            financialConcernsDetail: "",
          })
        }
      >
        <option value="">Not recorded</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </SelectField>
    </>
  )
}
