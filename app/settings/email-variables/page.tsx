import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard } from "@/components/shared/section-card"
import { EMAIL_TEMPLATE_VARIABLE_CHIPS } from "@/lib/email/templates"
import { requirePractitionerContext } from "@/lib/auth"
import { emptyList } from "@/lib/ui/message-words"

export default async function EmailVariablesPage() {
  await requirePractitionerContext()

  return (
    <AppShell>
      <PageBody page="/settings/email-variables">
        <PageHeader page="/settings/email-variables" title="Email variables" />

        <SectionCard title="Email variables">
          <RecordList
            page="/settings/email-variables"
            empty={emptyList("email variables", { yet: false })}
            columns={[
              { id: "variable", label: "Variable", part: "name" },
              { id: "description", label: "Description", part: "fact" },
              { id: "example", label: "Example", part: "fact" },
            ]}
            items={EMAIL_TEMPLATE_VARIABLE_CHIPS.map((chip) => ({
              key: chip.variable,
              cells: {
                variable: chip.variable,
                description: chip.description,
                example: chip.example,
              },
            }))}
          />
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
