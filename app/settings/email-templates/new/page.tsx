import { EmailTemplateForm } from "@/components/email-templates/email-template-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { requirePractitionerContext } from "@/lib/auth"

export default async function NewEmailTemplatePage() {
  const context = await requirePractitionerContext()

  return (
    <AppShell>
      <PageBody page="/settings/email-templates/new">
        <PageHeader
          page="/settings/email-templates/new"
          title="New email template"
        />

        <EmailTemplateForm
          practiceId={context.practiceId}
          cancelHref="/settings/email-templates"
        />
      </PageBody>
    </AppShell>
  )
}
