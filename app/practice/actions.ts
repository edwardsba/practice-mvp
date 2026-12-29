"use server"

import { asc, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { practices } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { requirePractitionerContext, getPracticeForContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { couldNot, enter } from "@/lib/ui/message-words"

export type PracticeFormState = {
  error?: string
  success?: boolean
}

export type CreatePracticeState = {
  error?: string
  practiceId?: string
  practiceName?: string
}

export async function getPractice() {
  const context = await requirePractitionerContext()
  return getPracticeForContext(context.practiceId)
}

export async function getAllActivePractices() {
  await requirePractitionerContext()

  return db
    .select({
      practiceId: practices.practiceId,
      practiceName: practices.practiceName,
    })
    .from(practices)
    .where(eq(practices.isActive, true))
    .orderBy(asc(practices.practiceName))
}

export async function createPracticeInline(
  _prevState: CreatePracticeState,
  formData: FormData
): Promise<CreatePracticeState> {
  const context = await requirePractitionerContext()

  const practiceName = String(formData.get("practice_name") ?? "").trim()
  const timezone =
    String(formData.get("timezone") ?? "Australia/Sydney").trim() ||
    "Australia/Sydney"

  if (!practiceName) {
    return { error: enter("a practice name") }
  }

  try {
    const practice = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(practices)
        .values({
          practiceName,
          timezone,
          updatedAt: new Date(),
        })
        .returning({
          practiceId: practices.practiceId,
          practiceName: practices.practiceName,
        })
      await recordAudit(tx, {
        practiceId: context.practiceId,
        userId: context.userId,
        clientId: null,
        eventType: "practice.created",
        entityType: "practice",
        entityId: row.practiceId,
      })
      return row
    })

    revalidatePath("/practice")
    return {
      practiceId: practice.practiceId,
      practiceName: practice.practiceName,
    }
  } catch {
    return { error: couldNot("create", "the practice") }
  }
}

export async function updatePractice(
  _prevState: PracticeFormState,
  formData: FormData
): Promise<PracticeFormState> {
  const context = await requirePractitionerContext()

  const practiceName = String(formData.get("practice_name") ?? "").trim()
  const timezone =
    String(formData.get("timezone") ?? "Australia/Sydney").trim() ||
    "Australia/Sydney"
  const locationNickname =
    String(formData.get("location_nickname") ?? "").trim() || null
  const address = String(formData.get("address") ?? "").trim() || null
  const phone = String(formData.get("phone") ?? "").trim() || null
  const fax = String(formData.get("fax") ?? "").trim() || null
  const email = String(formData.get("email") ?? "").trim() || null
  const website = String(formData.get("website") ?? "").trim() || null
  const abn = String(formData.get("abn") ?? "").trim() || null

  if (!practiceName) {
    return { error: enter("a practice name") }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(practices)
      .set({
        practiceName,
        locationNickname,
        timezone,
        address,
        phone,
        fax,
        email,
        website,
        abn,
        updatedAt: new Date(),
      })
      .where(eq(practices.practiceId, context.practiceId))
    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId: null,
      eventType: "practice.updated",
      entityType: "practice",
      entityId: context.practiceId,
    })
  })

  revalidatePath("/practice")
  revalidatePath("/practice/edit")
  revalidatePath("/practitioner")
  redirect("/practice")
}
