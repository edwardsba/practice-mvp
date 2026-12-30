import { TestAutomationsButton } from "@/app/appointments/test-automations-button"
import { AppShell } from "@/components/app-shell"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { FindList } from "@/components/shared/record-list"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const { filter } = await searchParams
  const first = await findList("appointments", { filter, count: LIST_SHOWN })

  return (
    <AppShell>
      <PageBody page="/appointments">
        <PageHeader
          page="/appointments"
          title="Appointments"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/appointments", "new-appointment")}>+ Add appointment</Button>} />
          }
        />
        {process.env.NODE_ENV === "development" ? <TestAutomationsButton /> : null}
        <FindList first={first} />
      </PageBody>
    </AppShell>
  )
}
