import Link from "next/link"
import { notFound } from "next/navigation"
import { and, asc, eq } from "drizzle-orm"

import { AnswerSections } from "@/components/assessments/answers/answer-sections"
import { ResultHeader } from "@/components/assessments/answers/result-header"
import { SharedPractitionerResultView } from "@/components/assessments/answers/shared-practitioner-result"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { AppShell } from "@/components/app-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  PsfQuestionsTable,
  SageSrCriteriaTable,
  SageSrDiagnosisTable,
  SageSrResponseTable,
  SageSrTraitItemsTable,
  SageSrTraitTable,
} from "@/components/assessments/answers/assessment-result-score-tables"
import {
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentOptions,
  assessmentResponses,
  assessmentResults,
  clients,
  sessionNotes,
} from "@/db/schema"
import { buildAnswerSections } from "@/lib/assessments/answer-rows"
import { STRESSORS_ASSESSMENT_CODE } from "@/lib/assessments/definitions/stressors"
import { answersFromResponseRows } from "@/lib/assessments/form-rules"
import {
  loadCompletedByForInstance,
  loadStressorsHistoryUpToResult,
} from "@/lib/assessments/load-stressors"
import {
  GAD7_IMPAIRMENT_ELEMENT_KEY,
  getFunctionalImpairmentLabelForResult,
  PHQ9_IMPAIRMENT_ELEMENT_KEY,
} from "@/lib/assessments/impairment"
import {
  formalNameOf,
  nicknameOf,
} from "@/lib/assessments/assessment-names"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"
import { getMaxScoreForAssessmentDefinition } from "@/lib/assessments/max-score"
import {
  buildPractitionerEditHref,
  canCompleteInSharedForm,
  usesSharedResultsLayout,
} from "@/lib/assessments/practitioner-routes"
import { calculatePsfScore } from "@/lib/assessments/psf"
import { canShowResultEdit } from "@/lib/assessments/result-edit"
import { getResultSummaryBuilder } from "@/lib/assessments/result-summaries"
import { requirePractitionerContext } from "@/lib/auth"
import { formatNavDate } from "@/lib/navigation/labels"
import { db } from "@/lib/db"
import type { SageSrCoreResponseParsedResult } from "@/lib/sage-sr/parse-core-response"
import type {
  SageSrCoreStoredClinicianData,
  SageSrPersonalityStoredData,
} from "@/lib/sage-sr/import-sage-sr-report"
import type { SageSrBackgroundParsedResult } from "@/lib/sage-sr/parse-background"
import type { SageSrBackgroundResponseParsedResult } from "@/lib/sage-sr/parse-background-response"
import type { SageSrPersonalityResponseParsedResult } from "@/lib/sage-sr/parse-personality-response"
import { scoreSageSrPersonalityCriteria } from "@/lib/sage-sr/score-personality-criteria"
import { problemBorderClass } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import { clientNameOnScreen } from "@/lib/clients/client-name"

/** Shape of assessmentResults.structuredScoreJson for a SAGE_SR_CORE instance, as
 *  written by lib/sage-sr/import-sage-sr-report.ts. Either key may be absent if only
 *  one of the two companion PDFs (Clinician Report / Response Report) has been
 *  uploaded so far — the page renders whatever is present rather than assuming both. */
interface SageSrCoreStructuredData {
  clinician?: SageSrCoreStoredClinicianData
  response?: SageSrCoreResponseParsedResult
  footerVersion?: string | null
}

/** Shape of assessmentResults.structuredScoreJson for a SAGE_SR_BACKGROUND instance.
 *  "interpreted" and "response" may each be absent independently, same reasoning as
 *  SageSrCoreStructuredData above — only one of the two companion PDFs may have been
 *  uploaded so far. */
interface SageSrBackgroundStructuredData {
  interpreted?: SageSrBackgroundParsedResult
  response?: SageSrBackgroundResponseParsedResult
  footerVersion?: string | null
}

/** Shape of assessmentResults.structuredScoreJson for a SAGE_SR_PERSONALITY instance. */
interface SageSrPersonalityStructuredData {
  interpreted?: SageSrPersonalityStoredData
  response?: SageSrPersonalityResponseParsedResult
  footerVersion?: string | null
}

export default async function AssessmentResultDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string; result_id: string }>
  searchParams: Promise<Record<string, never>>
}) {
  const { client_id: clientId, result_id: resultId } = await params
  await searchParams
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName, preferredName: clients.preferredName,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)

  if (!client) {
    notFound()
  }

  const [result] = await db
    .select({
      assessmentResultId: assessmentResults.assessmentResultId,
      assessmentInstanceId: assessmentResults.assessmentInstanceId,
      score: assessmentResults.score,
      severity: assessmentResults.severity,
      acuteRiskRating: assessmentResults.acuteRiskRating,
      structuredScoreJson: assessmentResults.structuredScoreJson,
      assessmentDate: assessmentResults.assessmentDate,
      nickname: assessmentDefinitions.nickname,
      formalName: assessmentDefinitions.formalName,
      template: assessmentDefinitions.template,
      assessmentCode: assessmentDefinitions.assessmentCode,
      clientCompletable: assessmentDefinitions.clientCompletable,
      practitionerCompletable: assessmentDefinitions.practitionerCompletable,
      definitionIsActive: assessmentDefinitions.isActive,
      scoringEnabled: assessmentDefinitions.scoringEnabled,
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
      sessionNoteId: assessmentInstances.sessionNoteId,
    })
    .from(assessmentResults)
    .innerJoin(
      assessmentInstances,
      eq(
        assessmentResults.assessmentInstanceId,
        assessmentInstances.assessmentInstanceId
      )
    )
    .innerJoin(
      assessmentDefinitions,
      eq(
        assessmentInstances.assessmentDefinitionId,
        assessmentDefinitions.assessmentDefinitionId
      )
    )
    .where(
      and(
        eq(assessmentResults.assessmentResultId, resultId),
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, context.practiceId)
      )
    )
    .limit(1)

  if (!result) {
    notFound()
  }

  const assessmentDisplayName = nicknameOf(result)
  const assessmentFormalName = formalNameOf(result)

  // Shared practitioner-only results layout (LRAMP, ASQ): early return — leave
  // every other layout branch below untouched. Scored questionnaires use the
  // default Results branch with the shared answer table.
  if (
    usesSharedResultsLayout({
      assessmentCode: result.assessmentCode,
      clientCompletable: result.clientCompletable,
      practitionerCompletable: result.practitionerCompletable,
    })
  ) {
    const definition = await loadFormDefinitionByCode(result.assessmentCode, {
      includeInactiveElements: true,
    })
    if (!definition) notFound()

    const responseRows = await db
      .select({
        elementKey: assessmentElements.elementKey,
        responseValue: assessmentResponses.responseValue,
        responseOrder: assessmentResponses.responseOrder,
      })
      .from(assessmentResponses)
      .innerJoin(
        assessmentElements,
        eq(
          assessmentResponses.assessmentElementId,
          assessmentElements.assessmentElementId
        )
      )
      .where(
        and(
          eq(
            assessmentResponses.assessmentInstanceId,
            result.assessmentInstanceId
          ),
          eq(assessmentResponses.clientId, clientId),
          eq(assessmentResponses.practiceId, context.practiceId)
        )
      )
      .orderBy(
        asc(assessmentElements.displayOrder),
        asc(assessmentResponses.responseOrder)
      )

    const answers = answersFromResponseRows(responseRows)

    let sessionDate: string | null = null
    if (result.sessionNoteId) {
      const [note] = await db
        .select({ sessionDate: sessionNotes.sessionDate })
        .from(sessionNotes)
        .where(
          and(
            eq(sessionNotes.sessionNoteId, result.sessionNoteId),
            eq(sessionNotes.practiceId, context.practiceId),
            eq(sessionNotes.clientId, clientId)
          )
        )
        .limit(1)
      sessionDate = note?.sessionDate ?? null
    }

    const [completedBy, stressorsHistory] = await Promise.all([
      loadCompletedByForInstance(result.assessmentInstanceId),
      result.assessmentCode === STRESSORS_ASSESSMENT_CODE
        ? loadStressorsHistoryUpToResult({
            clientId,
            practiceId: context.practiceId,
            assessmentResultId: resultId,
          })
        : Promise.resolve(undefined),
    ])

    const summaryBuilder = getResultSummaryBuilder(result.assessmentCode)
    const summaryRows = summaryBuilder
      ? summaryBuilder(answers, definition.elements, {
          severity: result.severity,
          acuteRiskRating: result.acuteRiskRating,
          assessmentDate: result.assessmentDate,
          completedBy,
          stressorsHistory,
        })
      : null

    const canEdit = canShowResultEdit({
      template: definition.template,
      completedBy,
      canCompleteInSharedForm: canCompleteInSharedForm({
        assessmentCode: definition.assessmentCode,
        clientCompletable: definition.clientCompletable,
        practitionerCompletable: definition.practitionerCompletable,
        isActive: definition.isActive,
        hasActiveElements: definition.elements.length > 0,
      }),
    })

    return (
      <SharedPractitionerResultView
        clientId={clientId}
        displayName={definition.displayName}
        formalName={definition.formalName}
        template={definition.template}
        clientName={`${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`.trim()}
        assessmentDate={result.assessmentDate}
        sessionNoteId={result.sessionNoteId}
        sessionDate={sessionDate}
        instanceId={result.assessmentInstanceId}
        resultId={resultId}
        summaryRows={summaryRows}
        elements={definition.elements}
        answers={answers}
        completedBy={completedBy}
        canEdit={canEdit}
      />
    )
  }

  const isPsf = result.assessmentCode === "PSF"
  const isSageSrCore = result.assessmentCode === "SAGE_SR_CORE"
  const isSageSrBackground = result.assessmentCode === "SAGE_SR_BACKGROUND"
  const isSageSrPersonality = result.assessmentCode === "SAGE_SR_PERSONALITY"

  const responses = await db
    .select({
      questionText: assessmentElements.questionText,
      responseLabel: assessmentOptions.optionLabel,
      scoreValue: assessmentResponses.scoreValue,
      displayOrder: assessmentElements.displayOrder,
    })
    .from(assessmentResponses)
    .innerJoin(
      assessmentElements,
      eq(
        assessmentResponses.assessmentElementId,
        assessmentElements.assessmentElementId
      )
    )
    .innerJoin(
      assessmentOptions,
      and(
        eq(
          assessmentOptions.assessmentElementId,
          assessmentResponses.assessmentElementId
        ),
        eq(assessmentOptions.optionValue, assessmentResponses.responseValue)
      )
    )
    .where(
      and(
        eq(assessmentResponses.assessmentInstanceId, result.assessmentInstanceId),
        eq(assessmentElements.dataType, "integer")
      )
    )
    .orderBy(asc(assessmentElements.displayOrder))

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  if (isSageSrCore) {
    const sageSrData = (result.structuredScoreJson ?? {}) as SageSrCoreStructuredData
    const clinician = sageSrData.clinician
    const responseItems = sageSrData.response?.responses ?? []

    return (
      <AppShell>
        <div className="mb-6">
          <ResultHeader
            clientId={clientId}
            clientName={clientName}
            resultId={resultId}
            nickname={assessmentDisplayName}
            formalName={assessmentFormalName}
            assessmentDate={result.assessmentDate}
            template={result.template}
            completedBy="client"
          />
        </div>

        {!clinician && !sageSrData.response ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              No SAGE-SR data has been imported for this instance yet.
            </CardContent>
          </Card>
        ) : null}

        {clinician && clinician.alerts.length > 0 ? (
          <Card className={cn("mb-6", problemBorderClass)}>
            <CardHeader>
              <CardTitle>Alerts</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {clinician.alerts.map((alert, index) => (
                <Badge key={index} variant="destructive">
                  {alert}
                </Badge>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {clinician ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Possible diagnoses</CardTitle>
            </CardHeader>
            <CardContent>
              <SageSrDiagnosisTable clinician={clinician} />
              <p className="mt-3 text-sm text-muted-foreground">
                ICD-10 codes are provided as a starting reference only — a licensed
                clinician determines the actual diagnosis. Codes marked &ldquo;Requires
                clinical determination&rdquo; need a specifier (episode history,
                severity, or subtype) that only clinical judgment can supply.
              </p>
            </CardContent>
          </Card>
        ) : null}

        {clinician && clinician.endorsedSymptomsByDiagnosis.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Endorsed symptoms by diagnosis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {clinician.endorsedSymptomsByDiagnosis.map((entry, index) => (
                <div key={index}>
                  <p className="mb-2 font-medium">{entry.diagnosis}</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {entry.symptoms.map((symptom, symptomIndex) => (
                      <li key={symptomIndex}>{symptom}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {clinician ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Completion metrics</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList>
                <DetailLine
                  label="Reliability items correct"
                  value={
                    clinician.metrics.reliabilityItemsCorrect ?? <EmptyValue />
                  }
                />
                <DetailLine
                  label="Duration"
                  value={
                    clinician.metrics.durationMinutes !== null
                      ? `${clinician.metrics.durationMinutes} min`
                      : <EmptyValue />
                  }
                />
                <DetailLine
                  label="Items skipped"
                  value={clinician.metrics.itemsSkipped ?? <EmptyValue />}
                />
              </DetailList>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Raw item responses</CardTitle>
          </CardHeader>
          <CardContent>
            <SageSrResponseTable rows={responseItems} />
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  if (isSageSrBackground) {
    const sageSrData = (result.structuredScoreJson ?? {}) as SageSrBackgroundStructuredData
    const sections = sageSrData.interpreted?.sections ?? []
    const responseItems = sageSrData.response?.responses ?? []

    return (
      <AppShell>
        <div className="mb-6">
          <ResultHeader
            clientId={clientId}
            clientName={clientName}
            resultId={resultId}
            nickname={assessmentDisplayName}
            formalName={assessmentFormalName}
            assessmentDate={result.assessmentDate}
            template={result.template}
            completedBy="client"
          />
        </div>

        {sections.length === 0 && responseItems.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              No SAGE-SR data has been imported for this instance yet.
            </CardContent>
          </Card>
        ) : null}

        {sections.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Background information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {sections.map((section, index) => (
                <div key={index}>
                  <p className="mb-2 font-medium">{section.section}</p>
                  {section.lines.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No content reported.
                    </p>
                  ) : (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {section.lines.map((line, lineIndex) => (
                        <li key={lineIndex}>{line}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Raw item responses</CardTitle>
          </CardHeader>
          <CardContent>
            <SageSrResponseTable rows={responseItems} />
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  if (isSageSrPersonality) {
    const sageSrData = (result.structuredScoreJson ?? {}) as SageSrPersonalityStructuredData
    const traits = sageSrData.interpreted?.traits ?? []
    const highConcernTraits = traits.filter((trait) => trait.concernTier === "high")
    const mediumConcernTraits = traits.filter((trait) => trait.concernTier === "medium")
    const responseItems = sageSrData.response?.responses ?? []
    // Scoring only needs the Response Report's raw answers, not the interpreted Clinician
    // Report — so this works even for a trait TeleSage's own report didn't surface at all
    // (its "Traits of Concern" boxes only show high/medium concern; a trait it left out
    // entirely as low concern can still independently satisfy our own DSM-5-TR threshold
    // once every response level is counted per Ben's "we want to know the Sometimes
    // answers" rule — that's real signal, not a display bug, if it ever shows up).
    // Guarded on responseItems.length so an import with only the Clinician Report (no
    // Response Report yet) shows nothing here rather than a misleading "0 met" for every
    // disorder.
    const criteriaScores =
      responseItems.length > 0 ? await scoreSageSrPersonalityCriteria(responseItems) : []

    return (
      <AppShell>
        <div className="mb-6">
          <ResultHeader
            clientId={clientId}
            clientName={clientName}
            resultId={resultId}
            nickname={assessmentDisplayName}
            formalName={assessmentFormalName}
            assessmentDate={result.assessmentDate}
            template={result.template}
            completedBy="client"
          />
        </div>

        {traits.length === 0 && responseItems.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              No SAGE-SR data has been imported for this instance yet.
            </CardContent>
          </Card>
        ) : null}

        {traits.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Trait concerns</CardTitle>
            </CardHeader>
            <CardContent>
              <SageSrTraitTable highConcernTraits={highConcernTraits} mediumConcernTraits={mediumConcernTraits} />
              <p className="mt-3 text-sm text-muted-foreground">
                ICD-10 codes are provided as a starting reference only — a licensed
                clinician determines the actual diagnosis. Codes marked &ldquo;Requires
                clinical determination&rdquo; need a specifier that only clinical
                judgment can supply.
              </p>
            </CardContent>
          </Card>
        ) : null}

        {criteriaScores.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>DSM-5-TR criteria</CardTitle>
            </CardHeader>
            <CardContent>
              <SageSrCriteriaTable scores={criteriaScores} />
              <p className="mt-3 text-sm text-muted-foreground">
                Computed from every answer in the SAGE-SR Personality Response Report,
                not only the items TeleSage&apos;s own diagnostic report chooses to
                display — this can show a disorder meeting threshold that
                doesn&apos;t appear in the Trait concerns table above. This is not a
                diagnosis; only a licensed clinician can make one.
              </p>
            </CardContent>
          </Card>
        ) : null}

        {traits.map((trait, traitIndex) => (
          <Card className="mb-6" key={traitIndex}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {trait.trait}
                <Badge variant={trait.concernTier === "high" ? "destructive" : "warning"}>
                  {trait.concernTier === "high" ? "High" : "Medium"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SageSrTraitItemsTable items={trait.items} />
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader>
            <CardTitle>Raw item responses</CardTitle>
          </CardHeader>
          <CardContent>
            <SageSrResponseTable rows={responseItems} />
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  if (isPsf) {
    const psfResult = calculatePsfScore(
      responses.map((response) => response.scoreValue)
    )
    const completedBy = await loadCompletedByForInstance(
      result.assessmentInstanceId
    )

    return (
      <AppShell>
        <div className="mb-6">
          <ResultHeader
            clientId={clientId}
            clientName={clientName}
            resultId={resultId}
            nickname={assessmentDisplayName}
            formalName={assessmentFormalName}
            assessmentDate={result.assessmentDate}
            template={result.template}
            completedBy={completedBy}
          />
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Assessment results summary</CardTitle>
          </CardHeader>
          <CardContent>
            <DetailList>
              <DetailLine
                label="Positive feedback"
                value={`${psfResult.positiveFeedback}/10`}
              />
              <DetailLine
                label="Negative feedback"
                value={`${psfResult.negativeFeedback}/10`}
              />
            </DetailList>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Questions &amp; results</CardTitle>
          </CardHeader>
          <CardContent>
            <PsfQuestionsTable rows={responses} />
          </CardContent>
        </Card>
      </AppShell>
    )
  }

  const maxScore = result.scoringEnabled
    ? await getMaxScoreForAssessmentDefinition(result.assessmentDefinitionId)
    : null

  let functionalImpairmentLabel: string | null = null
  if (result.scoringEnabled && result.assessmentCode === "PHQ9") {
    functionalImpairmentLabel = await getFunctionalImpairmentLabelForResult(
      result.assessmentInstanceId,
      PHQ9_IMPAIRMENT_ELEMENT_KEY
    )
  } else if (result.scoringEnabled && result.assessmentCode === "GAD7") {
    functionalImpairmentLabel = await getFunctionalImpairmentLabelForResult(
      result.assessmentInstanceId,
      GAD7_IMPAIRMENT_ELEMENT_KEY
    )
  }

  const formDefinition = await loadFormDefinitionByCode(result.assessmentCode, {
    includeInactiveElements: true,
  })
  const answerResponseRows = formDefinition
    ? await db
        .select({
          elementKey: assessmentElements.elementKey,
          responseValue: assessmentResponses.responseValue,
          responseOrder: assessmentResponses.responseOrder,
        })
        .from(assessmentResponses)
        .innerJoin(
          assessmentElements,
          eq(
            assessmentResponses.assessmentElementId,
            assessmentElements.assessmentElementId
          )
        )
        .where(
          and(
            eq(
              assessmentResponses.assessmentInstanceId,
              result.assessmentInstanceId
            ),
            eq(assessmentResponses.clientId, clientId),
            eq(assessmentResponses.practiceId, context.practiceId)
          )
        )
        .orderBy(
          asc(assessmentElements.displayOrder),
          asc(assessmentResponses.responseOrder)
        )
    : []
  const formAnswers = answersFromResponseRows(answerResponseRows)
  const answerSections =
    formDefinition != null
      ? buildAnswerSections(formDefinition.elements, formAnswers)
      : []
  const completedBy = await loadCompletedByForInstance(
    result.assessmentInstanceId
  )
  const canShowSharedEdit = canShowResultEdit({
    template: result.template,
    completedBy,
    canCompleteInSharedForm:
      formDefinition != null &&
      canCompleteInSharedForm({
        assessmentCode: result.assessmentCode,
        clientCompletable: result.clientCompletable,
        practitionerCompletable: result.practitionerCompletable,
        isActive: result.definitionIsActive,
        hasActiveElements: formDefinition.elements.length > 0,
      }),
  })

  const sharedEditHref = canShowSharedEdit
    ? buildPractitionerEditHref({
        clientId,
        instanceId: result.assessmentInstanceId,
      })
    : null

  return (
    <AppShell>
      <div className="mb-6">
        <ResultHeader
          clientId={clientId}
          clientName={clientName}
          resultId={resultId}
          nickname={assessmentDisplayName}
          formalName={assessmentFormalName}
          assessmentDate={result.assessmentDate}
          template={result.template}
          completedBy={completedBy}
          actions={
            sharedEditHref ? (
              <Button variant="outline" size="sm" className="min-h-11" asChild>
                <Link href={sharedEditHref}>Edit</Link>
              </Button>
            ) : null
          }
        />
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {result.scoringEnabled ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:gap-6">
              <div>
                <p className="text-sm text-muted-foreground">Total score</p>
                <p className="text-4xl font-semibold tracking-tight tabular-nums">
                  {result.score}
                  <span className="text-lg font-normal text-muted-foreground">
                    {" "}
                    / {maxScore}
                  </span>
                </p>
              </div>
              <div className="sm:border-l sm:pl-6">
                <p className="text-sm text-muted-foreground">Severity</p>
                <p className="text-xl font-medium capitalize">{result.severity}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-xl font-medium">Completed</p>
              <p className="text-sm text-muted-foreground">
                {formatNavDate(result.assessmentDate)}
              </p>
            </div>
          )}
          {result.scoringEnabled && functionalImpairmentLabel ? (
            <p className="text-sm">
              <span className="font-medium text-muted-foreground">
                Functional impairment:{" "}
              </span>
              {functionalImpairmentLabel}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          Question responses
        </h2>
        {answerSections.length > 0 ? (
          <AnswerSections sections={answerSections} />
        ) : (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              No response data available.
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  )
}
