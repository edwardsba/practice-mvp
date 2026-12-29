"use client"

import { emptyList, SAVING } from "@/lib/ui/message-words"
import { useActionState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

import { EmptyLine } from "@/components/shared/messages"
import {
  saveTreatmentPlan,
  type SaveTreatmentPlanState,
} from "@/app/clients/[client_id]/treatment-plan/actions"
import {
  MultiSelectSectionFields,
  OngoingAssessmentsFields,
  SingleSelectSectionFields,
  SmartGoalsFields,
  SuicideAttemptsFields,
  SupportServicesFields,
} from "@/components/treatment-plan/form-fields"
import { DateField, DateRangeField } from "@/components/shared/date-fields"
import { LongTextField, TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { Label } from "@/components/ui/label"
import {
  DEFAULT_NEW_PLAN_MODALITY_KEYS,
  DEFAULT_NEW_PLAN_ONGOING_ASSESSMENTS,
  SUPPORT_SERVICES_OPTIONS,
  TREATMENT_MODALITY_OPTIONS,
  TREATMENT_MODEL_OPTIONS,
  TREATMENT_SUMMARY_ITEMS,
} from "@/lib/treatment-plans/fields"
import { todayDateInput, practiceDayOf } from "@/lib/dates/practice-time"
import { formatTreatmentPlanMedicationLine } from "@/lib/client-background/medication"
import type {
  MedicationSupervisionJson,
  TreatmentPlanRow,
} from "@/lib/treatment-plans/types"
import { SaveForm } from "@/components/shared/save-form"
import { formatDate } from "@/lib/dates/format"

function CrisisPlanSummaryLine({
  clientId,
  crisisPlanSummary,
}: {
  clientId: string
  crisisPlanSummary: {
    crisisPlanId: string
    versionNumber: number
    dateOfPlan: string
  } | null
}) {
  if (!crisisPlanSummary) {
    return (
      <EmptyLine>{emptyList("current crisis plan", { yet: false })}</EmptyLine>
    )
  }
  const dateLabel = formatDate(crisisPlanSummary.dateOfPlan) || crisisPlanSummary.dateOfPlan
  return (
    <Link
      href={`/clients/${clientId}/crisis-plan/${crisisPlanSummary.crisisPlanId}`}
      className="text-sm text-primary hover:underline"
    >
      Version {crisisPlanSummary.versionNumber} — {dateLabel}
    </Link>
  )
}

export function TreatmentPlanForm({
  clientId,
  initialPlan,
  isNewVersion = false,
  cancelHref,
  crisisPlanSummary = null,
  initialMedicationSupervision,
  medicationSupervisedLine,
  clientDateOfBirth = null,
}: {
  clientId: string
  initialPlan?: TreatmentPlanRow
  isNewVersion?: boolean
  cancelHref: string
  clientDateOfBirth?: string | null
  initialMedicationSupervision?: MedicationSupervisionJson
  medicationSupervisedLine?: string
  crisisPlanSummary?: {
    crisisPlanId: string
    versionNumber: number
    dateOfPlan: string
  } | null
}) {
  const router = useRouter()

  const [state, save, saving] = useActionState(
    saveTreatmentPlan.bind(
      null,
      clientId,
      initialPlan?.status === "draft"
        ? { id: initialPlan.treatmentPlanId, savedAt: initialPlan.updatedAt }
        : null,
    ),
    {} as SaveTreatmentPlanState,
  )

  const plan = initialPlan
  const isFreshPlan = isNewVersion || !plan
  const smartGoalItems = plan?.smartGoalsJson?.items ?? []
  const suicideAttemptItems = plan?.suicideAttemptsJson?.items ?? []
  const ongoing =
    plan?.ongoingAssessmentsJson ??
    (isFreshPlan
      ? DEFAULT_NEW_PLAN_ONGOING_ASSESSMENTS
      : { phq9: false, gad7: false, assist: false })
  const emptyMulti = { selected: [], other: [] }
  const treatmentModalitiesValue = plan?.treatmentModalitiesJson ?? {
    selected: isFreshPlan ? DEFAULT_NEW_PLAN_MODALITY_KEYS : [],
    other: [],
  }
  const supportServicesValue = plan?.supportServicesJson ?? emptyMulti
  const treatmentModelValue = plan?.treatmentModelJson ?? { selected: null }
  const medicationSupervisionValue: MedicationSupervisionJson =
    initialMedicationSupervision ??
      plan?.medicationSupervisionJson ?? {
        supervised: false,
        supervisorName: null,
      }
  const resolvedMedicationLine =
    medicationSupervisedLine ??
    formatTreatmentPlanMedicationLine(medicationSupervisionValue)

  return (
    <>
      <SaveForm
        action={save}
        className="space-y-6"
      >
        <SectionCards>
          <SectionCard title="Meta details">
            <DateRangeField
              id="treatment_plan"
              startName="start_date"
              endName="end_date"
              defaultStart={
                isNewVersion
                  ? todayDateInput()
                  : practiceDayOf(plan?.startDate ?? null) ||
                    todayDateInput()
              }
              defaultEnd={practiceDayOf(plan?.endDate ?? null)}
            />
          </SectionCard>

          <SectionCard title="Diagnosis">
            <div className="sm:col-span-2">
              <LongTextField
                id="diagnosis"
                name="diagnosis"
                label="Diagnosis"
                defaultValue={plan?.diagnosis ?? ""}
                placeholder="e.g. Major Depressive Disorder, moderate, recurrent"
                rows={3}
                hint="Entered manually for now. Once the diagnostic assessment feature is built, this will be autofilled from the client's finalised diagnosis."
              />
            </div>
            <DateField
              id="diagnosis_report_date"
              name="diagnosis_report_date"
              label="Report date"
              defaultValue={practiceDayOf(
                plan?.diagnosisReportDate ?? null,
              )}
            />
          </SectionCard>

          <SectionCard title="Therapeutic Target and Goals">
            <TextField
              id="therapeutic_target"
              name="therapeutic_target"
              label="Therapeutic target"
              defaultValue={plan?.therapeuticTarget ?? ""}
              placeholder="e.g. Reduce alcohol use"
            />
            <div className="space-y-2">
              <SmartGoalsFields initialItems={smartGoalItems} />
            </div>
          </SectionCard>

          <SectionCard title="Treatment modalities">
            <MultiSelectSectionFields
              prefix="modality"
              options={TREATMENT_MODALITY_OPTIONS}
              value={treatmentModalitiesValue}
            />
          </SectionCard>

          <SectionCard title="Treatment Model">
            <SingleSelectSectionFields
              name="treatment_model"
              options={TREATMENT_MODEL_OPTIONS}
              value={treatmentModelValue}
            />
          </SectionCard>

          <SectionCard title="Ongoing assessment tools">
            <OngoingAssessmentsFields value={ongoing} />
          </SectionCard>

          <SectionCard title="Risk">
            <div className="space-y-2">
              <Label>Suicide attempt history (lifetime)</Label>
              <p className="text-xs text-muted-foreground">
                This is an ongoing, cumulative record. Add a new entry any time
                a new attempt occurs during treatment — do not remove prior
                entries unless correcting a data-entry error.
              </p>
              <SuicideAttemptsFields
                initialItems={suicideAttemptItems}
                clientDateOfBirth={clientDateOfBirth}
              />
            </div>
            <div className="space-y-2">
              <Label>Medication supervision</Label>
              <input
                type="hidden"
                name="medication_supervised"
                value={medicationSupervisionValue.supervised ? "true" : "false"}
              />
              <input
                type="hidden"
                name="medication_supervisor_name"
                value={medicationSupervisionValue.supervisorName ?? ""}
              />
              <p className="text-sm">{resolvedMedicationLine}</p>
              <Link
                href={`/clients/${clientId}/background#check-medication`}
                className="text-sm text-primary hover:underline"
              >
                Change in Background
              </Link>
            </div>
            <div className="space-y-2">
              <Label>Crisis plan</Label>
              <CrisisPlanSummaryLine
                clientId={clientId}
                crisisPlanSummary={crisisPlanSummary}
              />
            </div>
          </SectionCard>

          <SectionCard title="Other Support Services">
            <SupportServicesFields
              prefix="support"
              options={SUPPORT_SERVICES_OPTIONS}
              value={supportServicesValue}
            />
          </SectionCard>

          <SectionCard title="Treatment Summary">
            <ul className="list-inside list-disc space-y-1 text-sm">
              {TREATMENT_SUMMARY_ITEMS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </SectionCard>
        </SectionCards>

        

        <ButtonRow
          error={state.error}
        main={
          <Button kind="main" type="submit" pending={saving} pendingWords={SAVING}>
            Save
          </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" onClick={() => router.push(cancelHref)}
          >
            Cancel
          </Button>
          </>
        }
      />
      </SaveForm>
    </>
  )
}
