import { and, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { recordAudit } from "@/lib/audit/record"
import { couldNot } from "@/lib/ui/message-words"
import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentInstances,
  assessmentResponses,
  assessmentResults,
} from "@/db/schema"
import {
  AgreementStaleError,
  recordAgreementAcceptance,
} from "@/lib/agreement/accept"
import { loadCurrentAgreementVersion } from "@/lib/agreement/load"
import { ensureAgreementPdfStored } from "@/lib/agreement/store-agreement-pdf"
import { agreementVersionMatchesCurrent } from "@/lib/agreement/version-check"
import { messageForUser } from "@/lib/ui/user-message"
import {
  completeBatteryIfLastLink,
  markBatteryInProgress,
} from "@/lib/assessments/battery-chain"
import {
  LINK_ALREADY_USED_MESSAGE,
  LinkAlreadyUsedError,
  assertAccessLinkClaimed,
} from "@/lib/assessments/claim-access-link"
import { requestOriginMatchesApp } from "@/lib/assessments/client-link-session"
import {
  finishClientLinkSubmit,
  resolveSubmitStep,
} from "@/lib/assessments/client-link-submit"
import { recordInvalidClientLink } from "@/lib/assessments/client-link-session-store"
import { evaluateAndAppendTriggers } from "@/lib/assessments/evaluate-triggers"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import { AGREEMENT_ASSESSMENT_CODE } from "@/lib/assessments/load-client-form"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"
import { definitionUsesSharedClientForm } from "@/lib/assessments/needs-shared-client-form"
import { scoreAssessment } from "@/lib/assessments/scoring/score-assessment"
import { applyIntakeChanges } from "@/lib/assessments/intake-apply"
import { prepareClientFormSubmission } from "@/lib/assessments/submit-client-form"
import { db } from "@/lib/db"

type SubmitFormBody = {
  stepId?: string
  answers?: FormAnswers
  agreementVersionId?: unknown
}

function parseAnswers(value: unknown): FormAnswers | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  const answers: FormAnswers = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof key !== "string" || !key.trim()) continue
    if (!Array.isArray(raw)) continue
    if (!raw.every((item) => typeof item === "string")) continue
    answers[key] = raw as string[]
  }
  return answers
}

export async function POST(request: Request) {
  if (!requestOriginMatchesApp(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 })
  }

  let body: SubmitFormBody
  try {
    body = (await request.json()) as SubmitFormBody
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const answers = parseAnswers(body.answers)

  if (!answers) {
    return NextResponse.json(
      { error: "answers are required." },
      { status: 400 }
    )
  }

  const step = await resolveSubmitStep(body.stepId)
  if (!step.ok) {
    return NextResponse.json(
      step.reload
        ? { error: step.error, reload: true }
        : { error: step.error },
      { status: step.status }
    )
  }

  const { accessLink, session } = step

  const [instance] = await db
    .select({
      assessmentInstanceId: assessmentInstances.assessmentInstanceId,
      assessmentDefinitionId: assessmentInstances.assessmentDefinitionId,
      clientId: assessmentInstances.clientId,
      practiceId: assessmentInstances.practiceId,
      practitionerProfileId: assessmentInstances.practitionerProfileId,
    })
    .from(assessmentInstances)
    .where(
      eq(assessmentInstances.assessmentInstanceId, accessLink.assessmentInstanceId)
    )
    .limit(1)

  if (!instance) {
    return NextResponse.json(
      { error: "This link is no longer valid." },
      { status: 400 }
    )
  }

  const [definitionMeta] = await db
    .select({ assessmentCode: assessmentDefinitions.assessmentCode })
    .from(assessmentDefinitions)
    .where(
      eq(
        assessmentDefinitions.assessmentDefinitionId,
        instance.assessmentDefinitionId
      )
    )
    .limit(1)

  if (!definitionMeta) {
    return NextResponse.json(
      { error: "This link is no longer valid." },
      { status: 400 }
    )
  }

  const definition = await loadFormDefinitionByCode(definitionMeta.assessmentCode)
  if (!definition || !definitionUsesSharedClientForm(definition.elements)) {
    return NextResponse.json(
      { error: "This questionnaire cannot be submitted here." },
      { status: 400 }
    )
  }

  const isAgreement = definition.assessmentCode === AGREEMENT_ASSESSMENT_CODE

  if (isAgreement) {
    const current = await loadCurrentAgreementVersion(instance.practiceId)
    const versionCheck = agreementVersionMatchesCurrent(
      body.agreementVersionId,
      current?.agreementVersionId
    )
    if (!versionCheck.ok) {
      return NextResponse.json(
        {
          error: "This agreement has been updated. Please read the new version.",
          reload: true,
        },
        { status: 409 }
      )
    }
  }

  const prepared = prepareClientFormSubmission(definition.elements, answers)
  if (!prepared.ok) {
    return NextResponse.json(
      {
        error:
          prepared.errors[0]?.message ??
          "Please check your answers before submitting.",
        fieldErrors: prepared.errors,
      },
      { status: 400 }
    )
  }

  // Map by elementKey against the server definition — never trust browser IDs.
  if (
    prepared.rows.some((row) => !definition.elementIdByKey[row.elementKey])
  ) {
    return NextResponse.json(
      { error: "One or more responses are invalid." },
      { status: 400 }
    )
  }

  const responseValues = prepared.rows.map((row) => {
    const elementId = definition.elementIdByKey[row.elementKey]!
    const meta = definition.elementScoreMetaByKey[row.elementKey]
    return {
      assessmentElementId: elementId,
      elementKey: row.elementKey,
      domainCode: meta?.domainCode ?? null,
      dataType: meta?.dataType ?? "text",
      responseValue: row.responseValue,
      scoreValue: row.scoreValue,
      responseOrder: row.responseOrder,
    }
  })

  const scored =
    !isAgreement && definition.scoringEnabled
      ? scoreAssessment({
          assessmentCode: definition.assessmentCode,
          responses: responseValues.map((row) => ({
            assessmentElementId: row.assessmentElementId,
            elementKey: row.elementKey,
            domainCode: row.domainCode,
            dataType: row.dataType,
            scoreValue: row.scoreValue,
            responseValue: row.responseValue,
          })),
        })
      : null

  const now = new Date()
  let agreementAcceptanceId: string | null = null

  try {
    await db.transaction(async (tx) => {
      // Claim the active link first so a double tap cannot insert two results.
      const claimed = await tx
        .update(assessmentAccessLinks)
        .set({
          accessStatus: "submitted",
          submittedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(
              assessmentAccessLinks.assessmentAccessLinkId,
              accessLink.assessmentAccessLinkId
            ),
            eq(assessmentAccessLinks.accessStatus, "active")
          )
        )
        .returning({
          assessmentAccessLinkId: assessmentAccessLinks.assessmentAccessLinkId,
        })
      assertAccessLinkClaimed(claimed)

      if (responseValues.length > 0) {
        await tx.insert(assessmentResponses).values(
          responseValues.map((row) => ({
            assessmentInstanceId: instance.assessmentInstanceId,
            assessmentElementId: row.assessmentElementId,
            clientId: instance.clientId,
            practiceId: instance.practiceId,
            responseValue: row.responseValue,
            scoreValue: row.scoreValue,
            responseOrder: row.responseOrder,
          }))
        )
      }

      await tx
        .update(assessmentInstances)
        .set({
          status: "submitted",
          submittedAt: now,
          updatedAt: now,
        })
        .where(
          eq(
            assessmentInstances.assessmentInstanceId,
            instance.assessmentInstanceId
          )
        )

      if (isAgreement) {
        const acceptance = await recordAgreementAcceptance(tx, {
          practiceId: instance.practiceId,
          clientId: instance.clientId,
          assessmentInstanceId: instance.assessmentInstanceId,
          agreementVersionId: String(body.agreementVersionId).trim(),
          acceptedAt: now,
        })
        agreementAcceptanceId = acceptance.agreementAcceptanceId
      } else {
        const [result] = await tx
          .insert(assessmentResults)
          .values(
            scored
              ? {
                  assessmentInstanceId: instance.assessmentInstanceId,
                  clientId: instance.clientId,
                  practiceId: instance.practiceId,
                  score: scored.score,
                  severity: scored.severity,
                  structuredScoreJson: scored.structuredScoreJson,
                  assessmentDate: now,
                }
              : {
                  assessmentInstanceId: instance.assessmentInstanceId,
                  clientId: instance.clientId,
                  practiceId: instance.practiceId,
                  score: null,
                  severity: null,
                  structuredScoreJson: null,
                  status: "completed",
                  assessmentDate: now,
                }
          )
          .returning({
            assessmentResultId: assessmentResults.assessmentResultId,
          })

        await recordAudit(tx, {
          practiceId: instance.practiceId,
          userId: null,
          clientId: instance.clientId,
          eventType: "assessment.submitted",
          entityType: "assessment_instance",
          entityId: instance.assessmentInstanceId,
        })

        if (scored) {
          await recordAudit(tx, {
            practiceId: instance.practiceId,
            userId: null,
            clientId: instance.clientId,
            eventType: "assessment_result.scored",
            entityType: "assessment_result",
            entityId: result.assessmentResultId,
          })
        }

        if (definition.assessmentCode === "INTAKE") {
          await applyIntakeChanges(tx, {
            clientId: instance.clientId,
            practiceId: instance.practiceId,
            answers: prepared.answers,
          })
        }
      }
    })

    if (!isAgreement) {
      await evaluateAndAppendTriggers({
        assessmentInstanceId: instance.assessmentInstanceId,
        assessmentCode: definition.assessmentCode,
        score: scored?.score ?? null,
        structuredScore: scored?.structuredScoreJson ?? null,
        clientId: instance.clientId,
        practiceId: instance.practiceId,
        practitionerProfileId: instance.practitionerProfileId,
      })
    }

    if (isAgreement && agreementAcceptanceId) {
      try {
        await ensureAgreementPdfStored(
          agreementAcceptanceId,
          instance.practiceId
        )
      } catch {
        // Acceptance stands; PDF is made on first download.
      }
    }

    await markBatteryInProgress(accessLink.assessmentAccessLinkId)

    const { next } = await finishClientLinkSubmit(
      session,
      accessLink.assessmentAccessLinkId
    )

    if (next) {
      return NextResponse.json({ success: true, next: true })
    }

    await completeBatteryIfLastLink(
      accessLink.assessmentAccessLinkId,
      instance.clientId,
      instance.practiceId
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof AgreementStaleError) {
      return NextResponse.json(
        { error: messageForUser(error, couldNot("submit", "your answers")), reload: true },
        { status: 409 }
      )
    }
    if (error instanceof LinkAlreadyUsedError) {
      await recordInvalidClientLink(accessLink, "used")
      return NextResponse.json(
        { error: LINK_ALREADY_USED_MESSAGE },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { error: couldNot("submit", "your answers") },
      { status: 500 }
    )
  }
}
