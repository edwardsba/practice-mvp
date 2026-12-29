import { and, eq, inArray } from "drizzle-orm"
import { NextResponse } from "next/server"

import { recordAudit } from "@/lib/audit/record"
import { couldNot } from "@/lib/ui/message-words"
import {
  assessmentAccessLinks,
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentOptions,
  assessmentResponses,
  assessmentResults,
} from "@/db/schema"
import { sharedElementsOnly } from "@/lib/assessments/element-scope"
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
import { scoreAssessment } from "@/lib/assessments/scoring/score-assessment"
import { db } from "@/lib/db"

type SubmitBody = {
  stepId?: string
  responses?: Record<string, string>
}

export async function POST(request: Request) {
  if (!requestOriginMatchesApp(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 })
  }

  let body: SubmitBody
  try {
    body = (await request.json()) as SubmitBody
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const responses = body.responses

  if (!responses || typeof responses !== "object") {
    return NextResponse.json(
      { error: "responses are required." },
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

  const [definition] = await db
    .select({ assessmentCode: assessmentDefinitions.assessmentCode })
    .from(assessmentDefinitions)
    .where(
      eq(assessmentDefinitions.assessmentDefinitionId, instance.assessmentDefinitionId)
    )
    .limit(1)

  if (!definition) {
    return NextResponse.json(
      { error: "This link is no longer valid." },
      { status: 400 }
    )
  }

  const isBtp = definition.assessmentCode === "BTP"

  const elementIds = Object.keys(responses)
  if (elementIds.length === 0) {
    return NextResponse.json(
      { error: "Please answer all questions before submitting." },
      { status: 400 }
    )
  }

  const activeElements = await db
    .select({
      assessmentElementId: assessmentElements.assessmentElementId,
      elementKey: assessmentElements.elementKey,
      domainCode: assessmentElements.domainCode,
      dataType: assessmentElements.dataType,
    })
    .from(assessmentElements)
    .where(
      isBtp
        ? and(
            eq(
              assessmentElements.assessmentInstanceId,
              instance.assessmentInstanceId
            ),
            eq(assessmentElements.isActive, true)
          )
        : and(
            eq(
              assessmentElements.assessmentDefinitionId,
              instance.assessmentDefinitionId
            ),
            eq(assessmentElements.isActive, true),
            sharedElementsOnly()
          )
    )

  const elementMetaById = new Map(
    activeElements.map((row) => [
      row.assessmentElementId,
      {
        elementKey: row.elementKey,
        domainCode: row.domainCode,
        dataType: row.dataType,
      },
    ])
  )
  const requiredElementIds = new Set(
    activeElements.map((row) => row.assessmentElementId)
  )

  const optionRows = await db
    .select({
      assessmentElementId: assessmentOptions.assessmentElementId,
      optionValue: assessmentOptions.optionValue,
      scoreValue: assessmentOptions.scoreValue,
    })
    .from(assessmentOptions)
    .where(
      and(
        eq(assessmentOptions.assessmentDefinitionId, instance.assessmentDefinitionId),
        inArray(assessmentOptions.assessmentElementId, elementIds)
      )
    )

  const scoreByElementAndValue = new Map<string, number>()
  for (const row of optionRows) {
    scoreByElementAndValue.set(
      `${row.assessmentElementId}:${row.optionValue}`,
      row.scoreValue
    )
  }

  const responseRows: {
    assessmentElementId: string
    responseValue: string
    scoreValue: number
  }[] = []

  for (const elementId of elementIds) {
    const responseValue = String(responses[elementId] ?? "").trim()
    if (!responseValue) {
      return NextResponse.json(
        { error: "Please answer all questions before submitting." },
        { status: 400 }
      )
    }

    const scoreValue = scoreByElementAndValue.get(`${elementId}:${responseValue}`)
    if (scoreValue === undefined) {
      return NextResponse.json(
        { error: "One or more responses are invalid." },
        { status: 400 }
      )
    }

    responseRows.push({
      assessmentElementId: elementId,
      responseValue,
      scoreValue,
    })
  }

  if (
    responseRows.length !== requiredElementIds.size ||
    !responseRows.every((row) => requiredElementIds.has(row.assessmentElementId))
  ) {
    return NextResponse.json(
      { error: "Please answer all questions before submitting." },
      { status: 400 }
    )
  }

  const scored = scoreAssessment({
    assessmentCode: definition.assessmentCode,
    responses: responseRows.map((row) => {
      const meta = elementMetaById.get(row.assessmentElementId)
      return {
        assessmentElementId: row.assessmentElementId,
        elementKey: meta?.elementKey ?? "",
        domainCode: meta?.domainCode ?? null,
        dataType: meta?.dataType ?? "",
        scoreValue: row.scoreValue,
        responseValue: row.responseValue,
      }
    }),
  })

  const resultScore = scored.score
  const severity = scored.severity
  const structuredScore = scored.structuredScoreJson

  const now = new Date()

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

      await tx.insert(assessmentResponses).values(
        responseRows.map((row) => ({
          assessmentInstanceId: instance.assessmentInstanceId,
          assessmentElementId: row.assessmentElementId,
          clientId: instance.clientId,
          practiceId: instance.practiceId,
          responseValue: row.responseValue,
          scoreValue: row.scoreValue,
        }))
      )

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

      const [result] = await tx
        .insert(assessmentResults)
        .values({
          assessmentInstanceId: instance.assessmentInstanceId,
          clientId: instance.clientId,
          practiceId: instance.practiceId,
          score: resultScore,
          severity,
          structuredScoreJson: structuredScore,
          assessmentDate: now,
        })
        .returning({ assessmentResultId: assessmentResults.assessmentResultId })

      await recordAudit(tx, {
        practiceId: instance.practiceId,
        userId: null,
        clientId: instance.clientId,
        eventType: "assessment.submitted",
        entityType: "assessment_instance",
        entityId: instance.assessmentInstanceId,
      })

      await recordAudit(tx, {
        practiceId: instance.practiceId,
        userId: null,
        clientId: instance.clientId,
        eventType: "assessment_result.scored",
        entityType: "assessment_result",
        entityId: result.assessmentResultId,
      })
    })

    await evaluateAndAppendTriggers({
      assessmentInstanceId: instance.assessmentInstanceId,
      assessmentCode: definition.assessmentCode,
      score: resultScore,
      structuredScore,
      clientId: instance.clientId,
      practiceId: instance.practiceId,
      practitionerProfileId: instance.practitionerProfileId,
    })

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
