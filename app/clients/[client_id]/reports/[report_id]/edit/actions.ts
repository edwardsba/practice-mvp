"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { runDelete } from "@/lib/delete/run-delete"
import { couldNot } from "@/lib/ui/message-words"

export async function deleteReport(
  reportId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "report",
    id: reportId,
    practiceId,
    unable: couldNot("delete", "the report"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) {
    return { error: result.error ?? couldNot("delete", "the report") }
  }

  if (result.clientId) {
    revalidatePath(`/clients/${result.clientId}/reports`)
    revalidatePath(`/clients/${result.clientId}`)
    redirect(`/clients/${result.clientId}/reports`)
  }
  redirect("/clients")
}
