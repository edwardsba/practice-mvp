import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Variable</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Example</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {EMAIL_TEMPLATE_VARIABLE_CHIPS.map((chip) => (
                  <TableRow key={chip.variable}>
                    <TableCell className="font-mono text-sm">
                      {chip.variable}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {chip.description}
                    </TableCell>
                    <TableCell>{chip.example}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  )
}
