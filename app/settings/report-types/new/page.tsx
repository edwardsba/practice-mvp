import { ReportTypeForm } from "@/components/settings/report-type-form"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewReportTypePage() {
  const context = await requirePractitionerContext()

  return (
    <AppShell>
      <PageHeader page="/settings/report-types/new" title="New report type" />
      <ReportTypeForm
        practiceId={context.practiceId}
        cancelHref="/settings/report-types"
      />
    </AppShell>
  )
}
