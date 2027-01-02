"use client"

import { EmptyLine } from "@/components/shared/messages"

import { emptyList } from "@/lib/ui/message-words"
import {
  SingleChoiceField,
  TextField,
  TickField,
  YesNoDetail,
} from "@/components/shared/fields"
import { AddButton, RemoveEntry } from "@/components/shared/buttons"
import {
  ClientAnswerLine,
  FieldClientAnswer,
} from "@/components/client-background/client-answer-line"
import { clientAnswerText } from "@/lib/client-background/client-answer-colour"
import { FlexibleRangeField } from "@/components/shared/date-fields"
import { CardGroup } from "@/components/shared/section-card"
import {
  dependantTickFromDependency,
  dependencyAfterDependantTick,
  emptyOtherInHome,
  householdPeopleFromRelationships,
  livingChoiceFromSituation,
  livingSituationFromChoice,
  type HouseholdLivingChoice,
} from "@/lib/client-background/household"
import {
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
  type EducationFields,
  type Household,
  type IdentityFields,
  type LivingSituationFields,
  type OccupationFields,
  type PreviousJob,
  type RelationshipRecord,
  type WorkStatus,
} from "@/lib/client-background/types"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import { } from "@/lib/dates/format"

function employedWorkStatus(status: WorkStatus | "") {
  return (
    status !== "" &&
    (EMPLOYED_WORK_STATUSES as readonly string[]).includes(status)
  )
}

function withWorkStatus(
  value: OccupationFields,
  workStatus: WorkStatus | "",
): OccupationFields {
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
      <SingleChoiceField
        id="sex"
        label="Sex"
        value={value.sex}
        client={
          client?.sex ? (
            <FieldClientAnswer
              label={client.sex.label}
              matches={value.sex === client.sex.apply}
              recordedEmpty={!value.sex}
              onUse={() => apply({ ...value, sex: client.sex!.apply })}
            />
          ) : undefined
        }
        onChange={(sex) => onChange({ ...value, sex })}
        options={SEX_OPTIONS.map((option) => ({
          value: option,
          label: option,
        }))}
      />
      <TextField
        id="gender_identity"
        label="Gender identity"
        value={value.genderIdentity}
        placeholder="if relevant"
        client={
          client?.genderIdentity ? (
            <FieldClientAnswer
              label={client.genderIdentity.label}
              matches={value.genderIdentity === client.genderIdentity.apply}
              recordedEmpty={!value.genderIdentity.trim()}
              onUse={() =>
                apply({
                  ...value,
                  genderIdentity: client.genderIdentity!.apply,
                })
              }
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
            <FieldClientAnswer
              label={client.pronouns.label}
              matches={value.pronouns === client.pronouns.apply}
              recordedEmpty={!value.pronouns.trim()}
              onUse={() =>
                apply({ ...value, pronouns: client.pronouns!.apply })
              }
            />
          ) : undefined
        }
        onChange={(pronouns) => onChange({ ...value, pronouns })}
      />
      <SingleChoiceField
        id="sexual_orientation"
        label="Sexual orientation"
        value={value.sexualOrientation}
        client={
          client?.sexualOrientation ? (
            <FieldClientAnswer
              label={client.sexualOrientation.label}
              recordedEmpty={!value.sexualOrientation}
              matches={
                value.sexualOrientation ===
                  client.sexualOrientation.apply.sexualOrientation &&
                value.sexualOrientationOther ===
                  client.sexualOrientation.apply.sexualOrientationOther
              }
              onUse={() =>
                apply({
                  ...value,
                  sexualOrientation: client.sexualOrientation!.apply
                    .sexualOrientation as IdentityFields["sexualOrientation"],
                  sexualOrientationOther:
                    client.sexualOrientation!.apply.sexualOrientationOther,
                })
              }
            />
          ) : undefined
        }
        onChange={(sexualOrientation) =>
          onChange({
            ...value,
            sexualOrientation:
              sexualOrientation as IdentityFields["sexualOrientation"],
            sexualOrientationOther:
              sexualOrientation === "another"
                ? value.sexualOrientationOther
                : "",
          })
        }
        options={SEXUAL_ORIENTATIONS.map((option) => ({
          value: option,
          label: SEXUAL_ORIENTATION_LABELS[option],
        }))}
      />
      {value.sexualOrientation === "another" ? (
        <TextField
          id="sexual_orientation_other"
          label="Another term"
          value={value.sexualOrientationOther}
          onChange={(sexualOrientationOther) =>
            onChange({ ...value, sexualOrientationOther })
          }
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
            <FieldClientAnswer
              label={disability.label}
              recordedEmpty={value.disability == null}
              matches={
                value.disability === disability.apply.value &&
                (disability.apply.value === false ||
                  value.disabilityDetail === disability.apply.detail)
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
        onChange={(disabilityValue) =>
          onChange({ ...value, disability: disabilityValue })
        }
        onDetail={(disabilityDetail) =>
          onChange({ ...value, disabilityDetail })
        }
      />
      <TextField
        id="accessibility"
        label="Accessibility needs"
        value={value.accessibilityNeeds}
        client={
          client?.accessibilityNeeds ? (
            <FieldClientAnswer
              label={client.accessibilityNeeds.label}
              recordedEmpty={!value.accessibilityNeeds.trim()}
              matches={
                value.accessibilityNeeds === client.accessibilityNeeds.apply
              }
              onUse={() =>
                apply({
                  ...value,
                  accessibilityNeeds: client.accessibilityNeeds!.apply,
                })
              }
            />
          ) : undefined
        }
        onChange={(accessibilityNeeds) =>
          onChange({ ...value, accessibilityNeeds })
        }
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
    patch: Partial<Pick<RelationshipRecord, "livingSituation" | "dependency">>,
  ) {
    void onPersonChange?.({ ...person, ...patch })
  }

  function setLivingChoice(
    person: RelationshipRecord,
    choice: HouseholdLivingChoice | "",
  ) {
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
      <SingleChoiceField
        id="household"
        label="Who lives in the home"
        value={value.household}
        client={
          whoLivesWithLabel ? (
            <ClientAnswerLine
              state="info"
              text={clientAnswerText(whoLivesWithLabel)}
            />
          ) : undefined
        }
        onChange={(next) => setHousehold(next as Household | "")}
        options={HOUSEHOLD_OPTIONS.map((option) => ({
          value: option,
          label: HOUSEHOLD_LABELS[option],
        }))}
      />

      {showPeople ? (
        <div className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground">
            People from relationships
          </p>
          {householdPeople.length === 0 ? (
            <EmptyLine>{emptyList("partners, children, parents, caregivers or siblings recorded", { yet: false })}</EmptyLine>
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
                <CardGroup key={person.relationshipRecordId}>
                  <p className="text-sm font-medium">
                    {name}, {role}
                  </p>
                  <SingleChoiceField
                    id={`living_situation_${person.relationshipRecordId}`}
                    label={`${name} — lives with client`}
                    hideLabel
                    value={choice ?? ""}
                    options={[
                      { value: "full_time", label: "Full-time" },
                      { value: "part_time", label: "Part-time" },
                      { value: "no", label: "No" },
                    ]}
                    onChange={(valueKey) =>
                      setLivingChoice(person, valueKey as HouseholdLivingChoice)
                    }
                  />
                  <TickField
                    id={`dependant_${person.relationshipRecordId}`}
                    label="Dependant"
                    hideLabel
                    rowLabel="Dependant"
                    checked={dependantTickFromDependency(person.dependency)}
                    onChange={(checked) => setDependant(person, checked)}
                  />
                </CardGroup>
              )
            })
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Others in the home
            </p>
            {(value.othersInHome ?? []).map((row, index) => (
              <CardGroup key={row.id}>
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
                <TickField
                  id={`other_in_home_dependant_${row.id}`}
                  label="Dependant"
                  hideLabel
                  rowLabel="Dependant"
                  checked={row.dependant}
                  onChange={(dependant) => {
                    const othersInHome = [...(value.othersInHome ?? [])]
                    othersInHome[index] = { ...row, dependant }
                    onChange({ ...value, othersInHome })
                  }}
                />
                <RemoveEntry
                  entry="person"
                  onClick={() => {
                    const othersInHome = (value.othersInHome ?? []).filter(
                      (item) => item.id !== row.id,
                    )
                    apply({ ...value, othersInHome })
                  }}
                />
              </CardGroup>
            ))}
            <AddButton
              onClick={() =>
                apply({
                  ...value,
                  othersInHome: [
                    ...(value.othersInHome ?? []),
                    emptyOtherInHome(),
                  ],
                })
              }
            >
              + Add person
            </AddButton>
          </div>
        </div>
      ) : null}

      <SingleChoiceField
        id="housing_type"
        label="Housing type"
        value={value.housingType}
        client={
          housingType ? (
            <FieldClientAnswer
              label={housingType.label}
              recordedEmpty={!value.housingType}
              matches={value.housingType === housingType.apply}
              onUse={() => apply({ ...value, housingType: housingType.apply })}
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, housingType: next })}
        options={HOUSING_TYPE_OPTIONS.map((option) => ({
          value: option,
          label: option,
        }))}
      />

      <SingleChoiceField
        id="housing_stability"
        label="Housing stability"
        value={value.housingStability}
        client={
          housingStability ? (
            <FieldClientAnswer
              label={housingStability.label}
              recordedEmpty={!value.housingStability}
              matches={value.housingStability === housingStability.apply}
              onUse={() =>
                apply({ ...value, housingStability: housingStability.apply })
              }
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, housingStability: next })}
        options={HOUSING_STABILITY_OPTIONS.map((option) => ({
          value: option,
          label: option,
        }))}
      />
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
      <SingleChoiceField
        id="education_level"
        label="Level of education"
        value={value.level}
        client={
          level ? (
            <FieldClientAnswer
              label={level.label}
              recordedEmpty={!value.level}
              matches={value.level === level.apply}
              onUse={() => apply({ ...value, level: level.apply })}
            />
          ) : undefined
        }
        onChange={(next) => onChange({ ...value, level: next })}
        options={EDUCATION_LEVEL_OPTIONS.map((option) => ({
          value: option,
          label: option,
        }))}
      />
      <TextField
        id="field_of_study"
        label="Field of study"
        value={value.fieldOfStudy}
        client={
          fieldOfStudy ? (
            <FieldClientAnswer
              label={fieldOfStudy.label}
              recordedEmpty={!value.fieldOfStudy.trim()}
              matches={value.fieldOfStudy === fieldOfStudy.apply}
              onUse={() =>
                apply({ ...value, fieldOfStudy: fieldOfStudy.apply })
              }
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
            <FieldClientAnswer
              label={currentlyStudying.label}
              recordedEmpty={value.currentlyStudying == null}
              matches={
                value.currentlyStudying === currentlyStudying.apply.value &&
                (currentlyStudying.apply.value === false ||
                  value.currentlyStudyingDetail ===
                    currentlyStudying.apply.detail)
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
        onDetail={(currentlyStudyingDetail) =>
          onChange({ ...value, currentlyStudyingDetail })
        }
      />
      <YesNoDetail
        id="disruption"
        label="Disruption to education"
        value={value.disruption}
        detail={value.disruptionDetail}
        client={
          disruption ? (
            <FieldClientAnswer
              label={disruption.label}
              recordedEmpty={value.disruption == null}
              matches={
                value.disruption === disruption.apply.value &&
                (disruption.apply.value === false ||
                  value.disruptionDetail === disruption.apply.detail)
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
        onDetail={(disruptionDetail) =>
          onChange({ ...value, disruptionDetail })
        }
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
      previousJobs: value.previousJobs.map((job) =>
        job.id === id ? { ...job, ...patch } : job,
      ),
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
      <SingleChoiceField
        id="work_status"
        label="Work status"
        value={value.workStatus}
        client={
          workStatus ? (
            <FieldClientAnswer
              label={workStatus.label}
              recordedEmpty={!value.workStatus}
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
        onChange={(next) =>
          onChange(withWorkStatus(value, next as WorkStatus | ""))
        }
        options={WORK_STATUSES.map((option) => ({
          value: option,
          label: WORK_STATUS_LABELS[option],
        }))}
      />
      {employedWorkStatus(value.workStatus) ? (
        <TextField
          id="work_role"
          label="Role"
          value={value.role}
          client={
            role ? (
              <FieldClientAnswer
                label={role.label}
                recordedEmpty={!value.role.trim()}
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
          onChange={(workStatusOther) =>
            onChange({ ...value, workStatusOther })
          }
        />
      ) : null}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Previous jobs</p>
          {previousJob ? (
            <FieldClientAnswer
              label={previousJob.label}
              recordedEmpty={value.previousJobs.length === 0}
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
          <CardGroup key={job.id}>
            <TextField
              id={`job_role_${job.id}`}
              label="Role"
              value={job.role}
              onChange={(role) => updateJob(job.id, { role })}
            />
            <FlexibleRangeField
              id={`job_${job.id}`}
              startLabel="Start"
              endLabel="End"
              mode="date-only"
              start={job.started}
              end={job.ended}
              onStartChange={(started) => updateJob(job.id, { started })}
              onEndChange={(ended) => updateJob(job.id, { ended })}
            />
            <RemoveEntry
              entry={`job ${index + 1}`}
              onClick={() => {
                onChange({
                  ...value,
                  previousJobs: value.previousJobs.filter(
                    (item) => item.id !== job.id,
                  ),
                })
                onCommit?.()
              }}
            />
          </CardGroup>
        ))}
        <AddButton
          onClick={() => {
            onChange({
              ...value,
              previousJobs: [
                ...value.previousJobs,
                {
                  id: crypto.randomUUID(),
                  role: "",
                  employer: "",
                  started: "",
                  ended: "",
                },
              ],
            })
            onCommit?.()
          }}
        >
          + Add job
        </AddButton>
      </div>
      <SingleChoiceField
        id="financial_concerns"
        label="Does the client have trouble affording everyday things, like food, medicine, transport or bills?"
        value={
          value.financialConcerns === true
            ? "yes"
            : value.financialConcerns === false
              ? "no"
              : ""
        }
        onChange={(next) =>
          onChange({
            ...value,
            financialConcerns:
              next === "yes" ? true : next === "no" ? false : null,
            financialConcernsDetail: "",
          })
        }
        options={[
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ]}
      />
    </>
  )
}
