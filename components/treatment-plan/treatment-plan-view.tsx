import {
  AnswerList,
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  ValueLink,
} from "@/components/shared/details"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { DocumentMenu } from "@/components/shared/document-menu"
import type { TreatmentPlanEmailVariables } from "@/lib/email/treatment-plan-templates"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ONGOING_ASSESSMENT_OPTIONS,
  SUPPORT_SERVICES_OPTIONS,
  TREATMENT_MODALITY_OPTIONS,
  TREATMENT_MODEL_OPTIONS,
  TREATMENT_SUMMARY_ITEMS,
  optionLabel,
} from "@/lib/treatment-plans/fields"
import type { TreatmentPlanRow } from "@/lib/treatment-plans/types"
import {
  formatAttemptDate,
  sortAttemptsChronologically,
} from "@/lib/treatment-plans/format-attempt-date"

function formatDisplayDate(value: string | null) {
  if (!value) return ""
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function shownDate(value: string | null) {
  const text = formatDisplayDate(value)
  return text ? text : <EmptyValue />
}

function ViewList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <EmptyValue list />
  }
  return <AnswerList items={items} />
}

function ViewMultiSection({
  options,
  section,
}: {
  options: { key: string; label: string }[]
  section: { selected: string[]; other: string[] }
}) {
  const labels = [
    ...section.selected.map((key) => optionLabel(options, key)),
    ...section.other,
  ]
  return <ViewList items={labels} />
}

export function TreatmentPlanView({
  plan,
  clientId,
  crisisPlanSummary = null,
  medicationSupervisedLine = "Medication supervised: No",
  editHref,
  clientEmail,
  templateVariables,
  autoOpenSend = false,
}: {
  plan: TreatmentPlanRow
  clientId: string
  crisisPlanSummary?: {
    crisisPlanId: string
    versionNumber: number
    dateOfPlan: string
  } | null
  /** Live line from medical contacts / ongoing medications. */
  medicationSupervisedLine?: string
  editHref?: string
  clientEmail?: string | null
  templateVariables?: TreatmentPlanEmailVariables
  autoOpenSend?: boolean
}) {
  const ongoing = plan.ongoingAssessmentsJson ?? {
    phq9: false,
    gad7: false,
    assist: false,
  }
  const ongoingLabels = ONGOING_ASSESSMENT_OPTIONS.filter(
    (option) => ongoing[option.key as keyof typeof ongoing]
  ).map((option) => option.label)

  const smartGoalItems = plan.smartGoalsJson?.items ?? []
  const suicideAttempts = sortAttemptsChronologically(
    plan.suicideAttemptsJson?.items ?? []
  )
  const emptyMulti = { selected: [], other: [] }
  const supportServicesSection = plan.supportServicesJson ?? emptyMulti
  const treatmentModelLabel = plan.treatmentModelJson?.selected
    ? optionLabel(TREATMENT_MODEL_OPTIONS, plan.treatmentModelJson.selected)
    : null

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Meta details</CardTitle>
          <CardCorner>
            {editHref ? <CardEditLink href={editHref} /> : null}
            {templateVariables ? (
              <DocumentMenu
                label="Treatment plan menu"
                downloadHref={`/api/treatment-plans/${plan.treatmentPlanId}/pdf`}
                sendLabel="Send to client"
                sendDisabledReason={clientEmail ? null : "No email on file"}
                send={
                  clientEmail
                    ? {
                        kind: "treatment_plan",
                        treatmentPlanId: plan.treatmentPlanId,
                        to: clientEmail,
                        templateVariables,
                      }
                    : undefined
                }
                autoOpenSend={autoOpenSend}
              />
            ) : null}
          </CardCorner>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Start date" value={shownDate(plan.startDate)} />
            <DetailLine label="End date" value={shownDate(plan.endDate)} />
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Diagnosis</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <LongTextValue>{plan.diagnosis}</LongTextValue>
            <DetailLine
              label="Report date"
              value={shownDate(plan.diagnosisReportDate)}
            />
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Therapeutic Target and Goals</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DetailList>
            <LongTextValue label="Therapeutic target">
              {plan.therapeuticTarget}
            </LongTextValue>
          </DetailList>
          <div id="smart-goals" className="scroll-mt-24">
            <p className="text-sm text-muted-foreground">SMART Goals</p>
            <div className="mt-2">
              <ViewList items={smartGoalItems} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Treatment modalities</CardTitle>
        </CardHeader>
        <CardContent>
          <ViewMultiSection
            options={TREATMENT_MODALITY_OPTIONS}
            section={plan.treatmentModalitiesJson ?? emptyMulti}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Treatment Model</CardTitle>
        </CardHeader>
        <CardContent>
          {treatmentModelLabel ? (
            <p className="text-sm font-medium">{treatmentModelLabel}</p>
          ) : (
            <EmptyValue />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ongoing assessment tools</CardTitle>
        </CardHeader>
        <CardContent>
          <ViewList items={ongoingLabels} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Risk</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DetailList>
            <DetailLine
              label="Suicide attempt history (lifetime)"
              value={
                suicideAttempts.length === 0 ? (
                  <EmptyValue list />
                ) : (
                  <AnswerList
                    items={suicideAttempts.map((attempt) =>
                      attempt.notes
                        ? `${formatAttemptDate(attempt)} — ${attempt.notes}`
                        : formatAttemptDate(attempt)
                    )}
                  />
                )
              }
            />
            <DetailLine
              label="Medication supervision"
              value={medicationSupervisedLine}
            />
            <DetailLine
              label="Crisis plan"
              value={
                crisisPlanSummary ? (
                  <ValueLink
                    href={`/clients/${clientId}/crisis-plan/${crisisPlanSummary.crisisPlanId}`}
                  >
                    Version {crisisPlanSummary.versionNumber} —{" "}
                    {formatDisplayDate(crisisPlanSummary.dateOfPlan)}
                  </ValueLink>
                ) : (
                  <EmptyValue />
                )
              }
            />
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Other Support Services</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {SUPPORT_SERVICES_OPTIONS.filter((option) =>
            supportServicesSection.selected.includes(option.key)
          ).map((option) => (
            <div key={option.key}>
              <p className="text-sm font-medium">{option.label}</p>
              {option.sublines ? (
                <div className="ml-4 mt-1 text-muted-foreground">
                  <AnswerList items={option.sublines} />
                </div>
              ) : null}
            </div>
          ))}
          {SUPPORT_SERVICES_OPTIONS.every(
            (option) => !supportServicesSection.selected.includes(option.key)
          ) && supportServicesSection.other.length === 0 ? (
            <EmptyValue list />
          ) : null}
          {supportServicesSection.other.length > 0 ? (
            <ViewList items={supportServicesSection.other} />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Treatment Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <AnswerList items={[...TREATMENT_SUMMARY_ITEMS]} />
        </CardContent>
      </Card>
    </div>
  )
}
