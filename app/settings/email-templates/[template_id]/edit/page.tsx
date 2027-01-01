import { notFound } from "next/navigation"

import { EmailTemplateForm } from "@/components/email-templates/email-template-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getEmailTemplateById } from "@/lib/actions/email-templates"
import { requirePractitionerContext } from "@/lib/auth"
import { asTyped } from "@/lib/ui/title-words"

export default async function EditEmailTemplatePage({
  params,
}: {
  params: Promise<{ template_id: string }>
}) {
  const { template_id: templateId } = await params
  const context = await requirePractitionerContext()
  const template = await getEmailTemplateById(context.practiceId, templateId)

  if (!template) {
    notFound()
  }

  return (
    <AppShell>
      <PageBody page="/settings/email-templates/[template_id]/edit">
        <PageHeader
          page="/settings/email-templates/[template_id]/edit"
          data={{ templateId }}
          kicker="Edit email template"
          title={asTyped(template.name)}
        />

        <EmailTemplateForm
          practiceId={context.practiceId}
          cancelHref="/settings/email-templates"
          initialValues={{
            emailTemplateId: template.emailTemplateId,
            templateKey: template.templateKey,
            name: template.name,
            subject: template.subject,
            message: template.message,
            defaultCc: template.defaultCc,
            defaultBcc: template.defaultBcc,
            hasActionButton: template.hasActionButton,
            actionButtonLabel: template.actionButtonLabel,
          }}
        />
      </PageBody>
    </AppShell>
  )
}
