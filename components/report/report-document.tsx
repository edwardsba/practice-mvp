import { LetterBodyEditor } from "@/components/report/letter-body-editor"
import type { ReactNode } from "react"
import type { ReportSnapshot } from "@/lib/reports/snapshot"
import { documentPaperClass } from "@/lib/ui/status-colours"
import type { LetterBodyDoc } from "@/lib/reports/letter-body-types"
import { EmptyLine } from "@/components/shared/messages"
import { ScoreTable } from "@/components/shared/score-table"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import {
  practiceLines,
  recipientLines,
  reportDetails,
  reportResultSections,
  signatureLines,
} from "@/lib/reports/sections"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { asTyped, titleWords } from "@/lib/ui/title-words"

/** The first line of a letter's block stands out, the address under it is lighter. */
function LetterLines({ lines }: { lines: string[] }) {
  return lines.map((line, index) => (
    <p key={index} className={index === 0 ? "font-medium" : "text-muted-foreground"}>
      {line}
    </p>
  ))
}

function LetterHeader({ snapshot }: { snapshot: ReportSnapshot }) {
  return (
    <>
      <div className="flex items-start justify-between text-sm">
        <div>
          <LetterLines lines={recipientLines(snapshot)} />
        </div>
        <div className="text-right">
          <LetterLines lines={practiceLines(snapshot)} />
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {formatDate(snapshot.reportDate) || "—"}
      </p>
    </>
  )
}

function SignatureBlock({ snapshot }: { snapshot: ReportSnapshot }) {
  return (
    <section className="report-signature">
      {snapshot.practitioner.signatureDataUrl ? (
        <img
          src={snapshot.practitioner.signatureDataUrl}
          alt="Signature"
          className="mt-4 h-16 w-auto object-contain"
        />
      ) : (
        <div className="mt-16" />
      )}
      {signatureLines(snapshot).map((line, i) => (
        <p key={i} className={i === 0 ? "mt-2 text-sm" : "text-sm text-muted-foreground"}>
          {line}
        </p>
      ))}
    </section>
  )
}

const clientNameOf = ({ client }: ReportSnapshot) =>
  clientNameOnRecord({ firstName: client.firstName, lastName: client.lastName })

/** Who the report is about and what it covers, as its PDF opens. */
function ReportDetails({ snapshot }: { snapshot: ReportSnapshot }) {
  const lines = [
    { label: DOCUMENT_WORDS.client, value: clientNameOf(snapshot) },
    ...(snapshot.client.dateOfBirth
      ? [{ label: DOCUMENT_WORDS.dateOfBirth, value: formatDate(snapshot.client.dateOfBirth) }]
      : []),
    ...reportDetails(snapshot),
  ]
  return (
    <section className="report-client-details space-y-0.5 text-sm">
      {lines.map(({ label, value }) => (
        <p key={label}>
          {label}: {value}
        </p>
      ))}
    </section>
  )
}

function ReportResults({
  snapshot,
  omitEmptySections = false,
}: {
  snapshot: ReportSnapshot
  omitEmptySections?: boolean
}) {
  return reportResultSections(snapshot, !omitEmptySections).map((section) => (
    <section key={section.title} className="report-assessment-data space-y-4">
      <h3 className="text-lg font-semibold">{titleWords(section.title)}</h3>
      {section.blocks.map((block, index) =>
        block.kind === "table" ? (
          <ScoreTable key={index} table={block.table} />
        ) : block.kind === "list" && block.empty ? (
          <EmptyLine key={index}>{block.empty}</EmptyLine>
        ) : null
      )}
    </section>
  ))
}

/** The report as it reads, with its letter open to write while it's being made. The same parts as its PDF. */
export function ReportDocument({
  snapshot,
  omitEmptySections = false,
  editable = false,
  beforeLetter = null,
  onLetterBodyChange,
}: {
  snapshot: ReportSnapshot
  omitEmptySections?: boolean
  editable?: boolean
  beforeLetter?: ReactNode
  onLetterBodyChange?: (value: LetterBodyDoc) => void
}) {
  return (
    <article className={`report-document mx-auto max-w-3xl ${documentPaperClass} text-foreground`}>
      <header className="report-header space-y-6 pb-6">
        <LetterHeader snapshot={snapshot} />
        <h2 className="text-lg font-semibold">{titleWords(asTyped(snapshot.reportTitle))}</h2>
      </header>
      <div className="space-y-4">
        <ReportDetails snapshot={snapshot} />
        {beforeLetter}

        {snapshot.letterBodyJson ? (
          <section className="report-letter-body">
            <LetterBodyEditor
              value={snapshot.letterBodyJson}
              onChange={onLetterBodyChange}
              editable={editable}
            />
          </section>
        ) : editable ? (
          <p className="text-sm text-muted-foreground">
            This letter will be generated once you save this draft.
          </p>
        ) : null}

        <SignatureBlock snapshot={snapshot} />

        <ReportResults snapshot={snapshot} omitEmptySections={omitEmptySections} />
      </div>
    </article>
  )
}
