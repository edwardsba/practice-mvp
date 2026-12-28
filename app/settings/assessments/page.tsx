import {
  hasOwnQuestions,
  OWN_QUESTIONS_TEXT,
} from "@/lib/assessments/own-questions"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { getAssessmentDefinitions } from "@/lib/actions/assessment-definitions"
import { nicknameOf, templateLabelOf } from "@/lib/assessments/assessment-names"
import { requirePractitionerContext } from "@/lib/auth"
import { ACTIVE_STATUS_CONFIG } from "@/lib/status"
import { emptyList } from "@/lib/ui/message-words"

function formatYesNo(value: boolean) {
  return value ? "Yes" : "No"
}

export default async function AssessmentDefinitionsPage() {
  await requirePractitionerContext()
  const definitions = await getAssessmentDefinitions()

  return (
    <AppShell>
      <PageBody page="/settings/assessments">
        <PageHeader
          page="/settings/assessments"
          title="Assessment definitions"
        />

        <RecordList
          page="/settings/assessments"
          empty={emptyList("assessment definitions found", { yet: false })}
          columns={[
            { id: "name", label: "Name", part: "name" },
            { id: "code", label: "Code", part: "hidden" },
            { id: "template", label: "Template", part: "fact" },
            { id: "questions", label: "Questions", part: "hidden" },
            { id: "client", label: "Client completable", part: "hidden" },
            {
              id: "practitioner",
              label: "Practitioner completable",
              part: "hidden",
            },
            { id: "status", label: "Status", part: "status" },
          ]}
          items={definitions.map((definition) => ({
            key: definition.assessmentDefinitionId,
            href: `/settings/assessments/${encodeURIComponent(definition.assessmentCode)}`,
            cells: {
              name: nicknameOf(definition),
              code: definition.assessmentCode,
              template: templateLabelOf(definition.template),
              questions: hasOwnQuestions(definition.assessmentCode)
                ? OWN_QUESTIONS_TEXT
                : definition.elementCount,
              client: formatYesNo(definition.clientCompletable),
              practitioner: formatYesNo(definition.practitionerCompletable),
              status: {
                status: definition.isActive ? "active" : "inactive",
                statusMap: ACTIVE_STATUS_CONFIG,
              },
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
