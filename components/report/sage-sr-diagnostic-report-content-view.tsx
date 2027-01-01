import type { SageSrDiagnosticReportContent } from "@/lib/assessment-summary/load-sage-sr-diagnostic-report"
import { sageSrSections } from "@/lib/reports/sage-sr-sections"
import { documentPaperClass, statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import { asTyped, titleWords } from "@/lib/ui/title-words"

/** A SAGE-SR report to read: while it's being made, and once it's saved. The same sections as its PDF. */
export function SageSrDiagnosticReportContentView({
  title,
  content,
}: {
  title: string
  content: SageSrDiagnosticReportContent
}) {
  return (
    <article className={`report-document mx-auto max-w-3xl space-y-6 ${documentPaperClass} text-foreground`}>
      <h2 className="text-lg font-semibold">{titleWords(asTyped(title))}</h2>
      {content.introduction ? (
        <p className="text-sm">{content.introduction}</p>
      ) : null}
      <div className={cn("rounded-lg p-4 text-sm", statusColours.attention.soft)}>
        {content.exclusionClause}
      </div>
      {sageSrSections(content).map((section) => (
        <div key={section.title} className="space-y-2">
          <h3 className="font-medium">{titleWords(section.title)}</h3>
          {section.warning ? (
            <p className="text-sm font-medium text-destructive">{section.warning}</p>
          ) : null}
          {section.paragraphs.map((text, index) => (
            <p key={index} className="text-sm text-muted-foreground">
              {text}
            </p>
          ))}
        </div>
      ))}
    </article>
  )
}
