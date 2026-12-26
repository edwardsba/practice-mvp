import Link from "next/link"

import { getPractice } from "@/app/practice/actions"
import { PracticeForm } from "@/app/practice/practice-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"

export default async function EditPracticePage() {
  const practice = await getPractice()

  if (!practice) {
    return (
      <AppShell>
        <PageBody page="/practice/edit">
          <PageHeader page="/practice/edit" title="Edit practice" />
          <p className="text-muted-foreground">Practice record not found.</p>
        </PageBody>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <PageBody page="/practice/edit">
        <PageHeader
          page="/practice/edit"
          kicker="Edit practice details"
          title={practice.practiceName}
        />

        <PracticeForm practice={practice} />
      </PageBody>
    </AppShell>
  )
}
