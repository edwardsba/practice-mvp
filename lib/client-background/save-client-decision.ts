/**
 * One save for a client decision. Locks the interview, stops if the line
 * already has a decision, does the change, and stores what to put back.
 * Any error throws, so the transaction saves nothing.
 */

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { clientBackgroundInterviews } from "@/db/schema"
import type { AuditEventKind } from "@/lib/audit/events"
import { recordAudit } from "@/lib/audit/record"
import {
  sanitizeInterviewAnswers,
  setClientDecision,
  setSavedClientDecision,
  type ClientDecisionRestore,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"
import { db } from "@/lib/db"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"

export type SaveTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type SavedChange = {
  recordId: string
  restore: ClientDecisionRestore
  entityId?: string
}

/** What a decision on a client's answer is recorded as. */
type DecisionAudit = Extract<
  AuditEventKind,
  {
    eventType:
      | "intake_item.linked"
      | "intake_item.dismissed"
      | "client_background_interview.client_answer_used"
      | "client_background_interview.client_answer_kept"
  }
>

export async function saveClientDecision(input: {
  clientId: string
  practiceId: string
  userId: string
  fieldKey: string
  choice: "used" | "kept"
  entityId: string
  fallback: string
  change?: (tx: SaveTx, answers: InterviewAnswersJson) => Promise<SavedChange>
} & DecisionAudit): Promise<{ error?: string; answers?: InterviewAnswersJson; alreadyDecided?: boolean }> {
  try {
    const saved = await db.transaction(async (tx) => {
      const [interview] = await tx
        .select({
          clientBackgroundInterviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
          answersJson: clientBackgroundInterviews.answersJson,
        })
        .from(clientBackgroundInterviews)
        .where(
          and(
            eq(clientBackgroundInterviews.clientId, input.clientId),
            eq(clientBackgroundInterviews.practiceId, input.practiceId),
            eq(clientBackgroundInterviews.status, "in_progress")
          )
        )
        .for("update")
        .limit(1)
      if (!interview) throw new UserMessage("There is no background interview in progress.")

      const current = sanitizeInterviewAnswers(interview.answersJson)
      if (current.clientDecisions[input.fieldKey]) {
        return { answers: current, alreadyDecided: true }
      }

      const at = new Date().toISOString()
      let answers: InterviewAnswersJson
      let entityId =
        input.entityType === "client_background_interview"
          ? interview.clientBackgroundInterviewId
          : input.entityId
      if (input.choice === "kept") {
        answers = setClientDecision(current, input.fieldKey, "kept", at)
      } else {
        if (!input.change) throw new UserMessage(input.fallback)
        const changed = await input.change(tx, current)
        answers = setSavedClientDecision(
          current,
          input.fieldKey,
          at,
          changed.recordId,
          changed.restore
        )
        entityId = changed.entityId ?? changed.recordId
      }

      await tx
        .update(clientBackgroundInterviews)
        .set({ answersJson: answers, updatedAt: new Date() })
        .where(
          eq(
            clientBackgroundInterviews.clientBackgroundInterviewId,
            interview.clientBackgroundInterviewId
          )
        )
      await recordAudit(tx, {
        ...input,
        entityId,
      })
      return { answers }
    })
    revalidatePath(`/clients/${input.clientId}/background/interview`)
    revalidatePath(`/clients/${input.clientId}/background`)
    return saved
  } catch (error) {
    return { error: messageForUser(error, input.fallback) }
  }
}
