import type { CrisisPlanPdfData } from "@/lib/crisis-plan/build-pdf-data"
import { formatAustralianPhone } from "@/lib/format/phone"
import { makePdf, type PdfAbout } from "@/lib/pdf/pdf-document"
import { scoreTableText } from "@/lib/score-table/score-table"

export function generateCrisisPlanPdf(
  data: CrisisPlanPdfData,
  draft = false
): Promise<Buffer> {
  const about: PdfAbout = {
    title: "Crisis Plan",
    draft,
    clientName: data.clientName,
    details: [{ label: "Date of plan", value: data.dateOfPlan }],
    top: { kind: "record", practiceName: data.practiceName },
  }

  return makePdf(about, (pdf) => {
    pdf.heading("Emergency Contacts")
    pdf.table({
      title: null,
      columns: [
        { label: "Role", share: 18 },
        { label: "Name", share: 24 },
        { label: "Phone", share: 24 },
        { label: "Email", share: 34 },
      ],
      rows: data.contacts.map((contact, index) => ({
        key: String(index),
        cells: [
          scoreTableText(contact.role),
          contact.name,
          scoreTableText(contact.phone && formatAustralianPhone(contact.phone)),
          scoreTableText(contact.email),
        ],
      })),
      empty: "No emergency contacts listed.",
    })

    pdf.heading("Emergency Numbers")
    pdf.list(data.emergencyNumbers)

    pdf.heading("Doing Well / Staying Well")
    pdf.sideBySide(
      { title: "Signs that I am doing well", items: data.doingWell },
      { title: "Things I need to do to stay well", items: data.stayWell }
    )

    pdf.heading("Becoming Unwell / Getting Better")
    pdf.sideBySide(
      { title: "Signs that I am becoming unwell", items: data.becomingUnwell },
      { title: "Things I need to do to get better", items: data.getBetter }
    )

    pdf.heading("Unwell / Crisis Response")
    pdf.sideBySide(
      { title: "Signs that I am unwell or in crisis", items: data.unwell },
      { title: "Things to do when I am unwell", items: data.crisisResponse }
    )
  })
}
