import { ReportTypeForm } from "@/components/settings/report-type-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewReportTypePage() {
  const context = await requirePractitionerContext()

  return (
    <AppShell>
      <PageBody page="/settings/report-types/new">
        <PageHeader page="/settings/report-types/new" title="New report type" />
        <ReportTypeForm
          practiceId={context.practiceId}
          cancelHref="/settings/report-types"
        />
      </PageBody>
    </AppShell>
  )
}
