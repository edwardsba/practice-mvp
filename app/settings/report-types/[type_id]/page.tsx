import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getReportTypeById } from "@/lib/actions/report-types"
import { ReportTypeDetails } from "@/components/settings/report-type-details"
import { panelHref } from "@/lib/navigation/panel-url"
import { requirePractitionerContext } from "@/lib/auth"
import {
  REPORT_TEMPLATE_LABELS,
  resolveTemplateKey,
} from "@/lib/reports/templates"
import { asTyped } from "@/lib/ui/title-words"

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
          title={asTyped(reportType.name)}
          summary={
            REPORT_TEMPLATE_LABELS[resolveTemplateKey(reportType.templateKey)]
          }
        />

        <ReportTypeDetails
          reportType={reportType}
          editHref={panelHref(`/settings/report-types/${typeId}`, "edit-report-type", { id: typeId })}
        />
      </PageBody>
    </AppShell>
  )
}
