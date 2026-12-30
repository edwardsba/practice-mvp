import { sendDocumentEmail } from "@/lib/email/send-document-email"

/** Emails a finalised document. The only route that does (DP-11). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> }
) {
  const { kind, id } = await params
  return sendDocumentEmail(request, kind, id)
}
