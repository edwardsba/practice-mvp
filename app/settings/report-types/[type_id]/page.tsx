import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
import { DetailLine, DetailList } from "@/components/shared/details"
import { getReportTypeById } from "@/lib/actions/report-types"
import { requirePractitionerContext } from "@/lib/auth"
import {
  REPORT_TEMPLATE_LABELS,
  resolveTemplateKey,
} from "@/lib/reports/templates"

export default async function ReportTypeDetailPage({
  params,
}: {
  params: Promise<{ type_id: string }>
}) {
  const { type_id: typeId } = await params
  const context = await requirePractitionerContext()
  const reportType = await getReportTypeById(context.practiceId, typeId)

  if (!reportType) {
    notFound()
  }

  return (
    <AppShell>
      <PageBody page="/settings/report-types/[type_id]">
        <PageHeader
          page="/settings/report-types/[type_id]"
          data={{ typeId, typeName: reportType.name }}
          kicker="Report type"
          title={reportType.name}
          summary={
            REPORT_TEMPLATE_LABELS[resolveTemplateKey(reportType.templateKey)]
          }
        />

        <SectionCard
          title="Details"
          corner={
            <CardCorner>
              <CardEditLink href={`/settings/report-types/${typeId}/edit`} />
            </CardCorner>
          }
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
      </PageBody>
    </AppShell>
  )
}
