import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { EMAIL_TEMPLATE_VARIABLE_CHIPS } from "@/lib/email/templates"
import { requirePractitionerContext } from "@/lib/auth"

export default async function EmailVariablesPage() {
  await requirePractitionerContext()

  return (
    <AppShell>
      <PageHeader
        page="/settings/email-variables"
        title="Email variables"
      />

      <Card>
        <CardHeader>
          <CardTitle>Email variables</CardTitle>
        </CardHeader>
        <CardContent>
          <RecordList
            page="/settings/email-variables"
            empty="No email variables."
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
        </CardContent>
      </Card>
    </AppShell>
  )
}
