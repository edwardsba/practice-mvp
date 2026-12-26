import { notFound } from "next/navigation"

import { ReportTypeForm } from "@/components/settings/report-type-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { deleteReportType, getReportTypeById } from "@/lib/actions/report-types"
import { requirePractitionerContext } from "@/lib/auth"

export default async function EditReportTypePage({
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
      <PageBody page="/settings/report-types/[type_id]/edit">
        <PageHeader
          page="/settings/report-types/[type_id]/edit"
          data={{ typeId, typeName: reportType.name }}
          kicker="Edit report type"
          title={reportType.name}
        />

        <ReportTypeForm
          practiceId={context.practiceId}
          initialValues={{
            reportTypeId: reportType.reportTypeId,
            name: reportType.name,
            templateKey: reportType.templateKey,
          }}
          cancelHref={`/settings/report-types/${typeId}`}
        />

        <EntityDeleteSection
          kind="report_type"
          id={typeId}
          deleteAction={deleteReportType.bind(null, typeId, context.practiceId)}
        />
      </PageBody>
    </AppShell>
  )
}
