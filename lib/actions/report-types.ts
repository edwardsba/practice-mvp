"use server"

import { and, asc, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { reportTypes } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { runDelete } from "@/lib/delete/run-delete"
import { couldNot, enter } from "@/lib/ui/message-words"
import {
  DEFAULT_TEMPLATE_KEY,
  isReportTemplateKey,
} from "@/lib/reports/templates"

export async function getReportTypes(practiceId: string) {
  const context = await requirePractitionerContext()
  if (context.practiceId !== practiceId) return []

  return db
    .select({
      reportTypeId: reportTypes.reportTypeId,
      name: reportTypes.name,
      templateKey: reportTypes.templateKey,
    })
    .from(reportTypes)
    .where(
      and(
        eq(reportTypes.practiceId, practiceId),
        eq(reportTypes.isActive, true)
      )
    )
    .orderBy(asc(reportTypes.name))
}

export async function getReportTypeById(
  practiceId: string,
  reportTypeId: string
) {
  const context = await requirePractitionerContext()
  if (context.practiceId !== practiceId) return null

  const [row] = await db
    .select({
      reportTypeId: reportTypes.reportTypeId,
      name: reportTypes.name,
      templateKey: reportTypes.templateKey,
    })
    .from(reportTypes)
    .where(
      and(
        eq(reportTypes.reportTypeId, reportTypeId),
        eq(reportTypes.practiceId, practiceId),
        eq(reportTypes.isActive, true)
      )
    )
    .limit(1)

  return row ?? null
}

export async function upsertReportType(
  practiceId: string,
  reportTypeId: string | undefined,
  _prevState: unknown,
  formData: FormData
): Promise<{ success?: boolean; reportTypeId?: string; error?: string }> {
  const context = await requirePractitionerContext()
  if (context.practiceId !== practiceId) return { error: "Unauthorized." }

  const name = String(formData.get("name") ?? "").trim()
  if (!name) return { error: enter("a name") }

  const templateKeyRaw = String(formData.get("template_key") ?? "").trim()
  const templateKey = isReportTemplateKey(templateKeyRaw)
    ? templateKeyRaw
    : DEFAULT_TEMPLATE_KEY

  const now = new Date()
  let savedId = reportTypeId

  try {
    await db.transaction(async (tx) => {
      const [saved] = reportTypeId
        ? await tx
            .update(reportTypes)
            .set({ name, templateKey, updatedAt: now })
            .where(
              and(
                eq(reportTypes.reportTypeId, reportTypeId),
                eq(reportTypes.practiceId, practiceId)
              )
            )
            .returning({ reportTypeId: reportTypes.reportTypeId })
        : await tx
            .insert(reportTypes)
            .values({ practiceId, name, templateKey })
            .returning({ reportTypeId: reportTypes.reportTypeId })
      if (!saved) return
      savedId = saved.reportTypeId
      await recordAudit(tx, {
        practiceId,
        userId: context.userId,
        clientId: null,
        eventType: reportTypeId ? "report_type.updated" : "report_type.created",
        entityType: "report_type",
        entityId: saved.reportTypeId,
      })
    })
  } catch {
    return { error: couldNot("save", "the report type") }
  }

  revalidatePath("/settings/report-types")
  if (savedId) revalidatePath(`/settings/report-types/${savedId}`)
  return { success: true, reportTypeId: savedId }
}

export async function deleteReportType(
  reportTypeId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "report_type",
    id: reportTypeId,
    practiceId,
    unable: couldNot("delete", "the report type"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) return { error: result.error ?? couldNot("delete", "the report type") }

  revalidatePath("/settings/report-types")
  redirect("/settings/report-types")
}
