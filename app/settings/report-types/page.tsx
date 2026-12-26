import Link from "next/link"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { getReportTypes } from "@/lib/actions/report-types"
import { requirePractitionerContext } from "@/lib/auth"
import {
  REPORT_TEMPLATE_LABELS,
  resolveTemplateKey,
} from "@/lib/reports/templates"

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
            <Button asChild>
              <Link href="/settings/report-types/new">Add report type</Link>
            </Button>
          }
        />

        <RecordList
          page="/settings/report-types"
          empty="No report types yet."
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
