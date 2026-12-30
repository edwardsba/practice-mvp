"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { deleteDraft } from "@/lib/delete/delete-draft"
import { couldNot } from "@/lib/ui/message-words"

export async function deleteReport(
  reportId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  return deleteDraft("report", reportId, practiceId)
}
