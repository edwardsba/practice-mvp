import { NextResponse } from "next/server"

import { getPractitionerContext } from "@/lib/auth"
import { logError } from "@/lib/log-error"
import { messageForUser } from "@/lib/ui/user-message"
import { choose } from "@/lib/ui/message-words"

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024 // SAGE-SR Core Response runs ~16 pages; 20MB is a generous ceiling

export const maxDuration = 60

function isPdfFile(file: File) {
  // Windows file pickers sometimes report an empty MIME type for PDFs.
  return (
    file.type === "application/pdf" ||
    (file.type === "" && file.name.toLowerCase().endsWith(".pdf"))
  )
}

export async function POST(request: Request) {
  try {
    const context = await getPractitionerContext()
    if (!context) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file")
    const clientId = String(formData.get("client_id") ?? "").trim()

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 })
    }
    if (!isPdfFile(file)) {
      return NextResponse.json({ error: "File must be a PDF." }, { status: 400 })
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json({ error: "File is too large." }, { status: 400 })
    }
    if (!clientId) {
      return NextResponse.json({ error: choose("a client") }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())

    // Dynamic so a pdfjs-dist load failure is caught below as JSON, not as the
    // Next.js HTML error page from a failed Route Handler module evaluation.
    const { extractSageSrPdfText } = await import("@/lib/sage-sr/extract-pdf-text")
    const { importNetscidReport } = await import("@/lib/netscid/import-report")
    const interview = await importNetscidReport((await extractSageSrPdfText(buffer)).rows, {
      clientId,
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      userId: context.userId,
    })
    if (interview) {
      if (!interview.ok) {
        const status = interview.code === "client_not_found" ? 404 : 400
        return NextResponse.json({ error: interview.error }, { status })
      }
      return NextResponse.json({
        ok: true,
        module: "netscid",
        kind: interview.kind,
        assessment_instance_id: interview.assessmentInstanceId,
        merged_into_existing: false,
      })
    }

    const { importSageSrReport } = await import("@/lib/sage-sr/import-sage-sr-report")
    const result = await importSageSrReport({
      buffer,
      clientId,
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      userId: context.userId,
    })

    if (!result.ok) {
      const status = result.code === "client_not_found" ? 404 : result.code === "version_mismatch" ? 422 : 400
      return NextResponse.json({ error: result.error, code: result.code }, { status })
    }

    return NextResponse.json({
      ok: true,
      module: result.module,
      kind: result.kind,
      assessment_instance_id: result.assessmentInstanceId,
      merged_into_existing: result.mergedIntoExisting,
    })
  } catch (error) {
    // Without this, any throw (pdfjs worker missing, corrupt body, etc.) becomes a
    // Next.js HTML error page — which the dialog used to collapse into a generic
    // "check your connection" message because res.json() couldn't parse it.
    logError("Report import failed", error)
    const message = messageForUser(error, "Import failed unexpectedly.")
    return NextResponse.json(
      { error: message, code: "internal_error" },
      { status: 500 }
    )
  }
}
