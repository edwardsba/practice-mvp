import { NextResponse } from "next/server"

import { getPractitionerContext } from "@/lib/auth"
import { documentPdf } from "@/lib/documents/documents"
import { isDocumentKind } from "@/lib/documents/kinds"
import { logError } from "@/lib/log-error"
import { sendPdf } from "@/lib/pdf/send-pdf"
import { couldNot } from "@/lib/ui/message-words"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"

/** Downloads a finalised document's PDF. The only route that does (DP-11). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> }
) {
  const context = await getPractitionerContext()
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { kind, id } = await params
  if (!isDocumentKind(kind)) return NextResponse.json({ error: "Not found" }, { status: 404 })
  try {
    const { pdf, filename, clientId, downloaded } = await documentPdf(kind, id, context.practiceId)
    return await sendPdf(context, { ...downloaded, clientId, entityId: id }, pdf, filename)
  } catch (error) {
    if (error instanceof UserMessage) {
      return NextResponse.json({ error: messageForUser(error, couldNot("prepare", "the PDF")) }, { status: 400 })
    }
    logError("Failed to download a document", error)
    return NextResponse.json({ error: couldNot("prepare", "the PDF") }, { status: 500 })
  }
}
