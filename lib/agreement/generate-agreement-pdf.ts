import type { AgreementBlock } from "@/lib/agreement/types"
import { formatAcceptedTime } from "@/lib/dates/format"
import { makePdf } from "@/lib/pdf/pdf-document"

export const AGREEMENT_PDF_DRAFT_BANNER = "Draft, for testing only"
export const AGREEMENT_PDF_ACCEPT_TICK = "I have read this agreement and I accept it."

export type AgreementPdfAcceptance = {
  tickWording?: string
  acceptedName: string
  acceptedAt: Date
  acceptanceId: string
  bodySha256: string
}

export type AgreementPdfInput = {
  practiceName: string
  clientName: string
  title: string
  versionNumber: number
  isDraft: boolean
  blocks: AgreementBlock[]
  acceptance: AgreementPdfAcceptance
}

export function generateAgreementPdf(input: AgreementPdfInput): Promise<Buffer> {
  const { acceptance } = input
  return makePdf(
    {
      title: input.title,
      clientName: input.clientName,
      details: [{ label: "Version", value: String(input.versionNumber) }],
      banner: input.isDraft ? AGREEMENT_PDF_DRAFT_BANNER : null,
      top: { kind: "record", practiceName: input.practiceName },
    },
    (pdf) => {
      for (const block of input.blocks) {
        if (block.type === "heading") pdf.heading(block.text)
        else if (block.type === "paragraph") pdf.text(block.runs)
        else pdf.list(block.items)
      }

      pdf.heading("Acceptance")
      pdf.text(acceptance.tickWording?.trim() || AGREEMENT_PDF_ACCEPT_TICK)
      pdf.text(`Accepted by ${acceptance.acceptedName}`)
      pdf.text(`Accepted on ${formatAcceptedTime(acceptance.acceptedAt)}`)
      pdf.text(`Acceptance id ${acceptance.acceptanceId}`)
      pdf.text(`Text fingerprint ${acceptance.bodySha256}`)
    }
  )
}
