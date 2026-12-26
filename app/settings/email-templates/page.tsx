
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { getEmailTemplates } from "@/lib/actions/email-templates"
import { requirePractitionerContext } from "@/lib/auth"
import { ACTIVE_STATUS_CONFIG } from "@/lib/status"
import { emptyList } from "@/lib/ui/message-words"

function truncate(value: string, maxLength = 48) {
  if (value.length <= maxLength) return value
  return `${value.slice(0, maxLength)}…`
}

export default async function EmailTemplatesPage() {
  const context = await requirePractitionerContext()
  const templates = await getEmailTemplates(context.practiceId)

  return (
    <AppShell>
      <PageBody page="/settings/email-templates">
        <PageHeader
          page="/settings/email-templates"
          title="Email templates"
          action={
            <ButtonRow main={<Button kind="main" href="/settings/email-templates/new">+ Add template</Button>} />
          }
        />

        <RecordList
          page="/settings/email-templates"
          empty={emptyList("email templates")}
          columns={[
            { id: "name", label: "Name", part: "name" },
            { id: "subject", label: "Subject", part: "fact" },
            { id: "button", label: "Has action button", part: "fact" },
            { id: "status", label: "Status", part: "status" },
          ]}
          items={templates.map((template) => ({
            key: template.emailTemplateId,
            href: `/settings/email-templates/${template.emailTemplateId}/edit`,
            cells: {
              name: template.name,
              subject: template.subject.trim()
                ? truncate(template.subject)
                : "—",
              button: template.hasActionButton ? "Yes" : "No",
              status: {
                status: template.isActive ? "active" : "inactive",
                statusMap: ACTIVE_STATUS_CONFIG,
              },
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
