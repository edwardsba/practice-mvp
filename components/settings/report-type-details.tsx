import { CardEditLink } from "@/components/shared/card-corner"
import { DetailLine, DetailList } from "@/components/shared/details"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import type { loadReportType } from "@/lib/record-panels/load"
import { REPORT_TEMPLATE_LABELS, resolveTemplateKey } from "@/lib/reports/templates"

/** A report type's details, on its page and in the panel. */
export function ReportTypeDetails({
  reportType,
  editHref,
}: {
  reportType: NonNullable<Awaited<ReturnType<typeof loadReportType>>>
  editHref?: string
}) {
  return (
    <SectionCards>
      <SectionCard
        title="Details"
        corner={editHref ? <CardEditLink href={editHref} /> : undefined}
      >
        <DetailList>
          <DetailLine label="Name" value={reportType.name} />
          <DetailLine
            label="Template"
            value={
              REPORT_TEMPLATE_LABELS[
                resolveTemplateKey(reportType.templateKey)
              ]
            }
          />
        </DetailList>
      </SectionCard>
    </SectionCards>
  )
}
