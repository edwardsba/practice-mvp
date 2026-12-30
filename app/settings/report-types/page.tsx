
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { getReportTypes } from "@/lib/actions/report-types"
import { requirePractitionerContext } from "@/lib/auth"
import { emptyList } from "@/lib/ui/message-words"
import {
  REPORT_TEMPLATE_LABELS,
  resolveTemplateKey,
} from "@/lib/reports/templates"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function ReportTypesPage() {
  const context = await requirePractitionerContext()
  const types = await getReportTypes(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/settings/report-types">
        <PageHeader
          page="/settings/report-types"
          title="Report types"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/settings/report-types", "new-report-type")}>+ Add report type</Button>} />
          }
        />

        <RecordList
          page="/settings/report-types"
          empty={emptyList("report types")}
          columns={[
            { id: "name", label: "Name", part: "name" },
            { id: "template", label: "Template", part: "fact" },
          ]}
          items={types.map((rt) => ({
            key: rt.reportTypeId,
            href: `/settings/report-types/${rt.reportTypeId}`,
            cells: {
              name: rt.name,
              template:
                REPORT_TEMPLATE_LABELS[resolveTemplateKey(rt.templateKey)],
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
