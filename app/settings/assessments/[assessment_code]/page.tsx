import {
  hasOwnQuestions,
  OWN_QUESTIONS_TEXT,
} from "@/lib/assessments/own-questions"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { StatusBadge } from "@/components/ui/status-badge"
import { ACTIVE_STATUS_CONFIG } from "@/lib/status"
import { SectionCard } from "@/components/shared/section-card"
import { emptyList } from "@/lib/ui/message-words"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
} from "@/components/shared/details"
import { getAssessmentDefinitionByCode } from "@/lib/actions/assessment-definitions"
import {
  formalNameOf,
  nicknameOf,
  templateLabelOf,
} from "@/lib/assessments/assessment-names"
import { requirePractitionerContext } from "@/lib/auth"

function formatYesNo(value: boolean) {
  return value ? "Yes" : "No"
}

function formatOptions(
  options: Array<{
    optionLabel: string
    scoreValue: number
  }>,
) {
  if (options.length === 0) return "—"

  return options
    .map((option) => `${option.optionLabel} (${option.scoreValue})`)
    .join(" · ")
}

export default async function AssessmentDefinitionDetailPage({
  params,
}: {
  params: Promise<{ assessment_code: string }>
}) {
  const { assessment_code: assessmentCodeParam } = await params
  await requirePractitionerContext()

  const assessmentCode = decodeURIComponent(assessmentCodeParam)
  const definition = await getAssessmentDefinitionByCode(assessmentCode)

  if (!definition) {
    notFound()
  }

  const nickname = nicknameOf(definition)
  const formalName = formalNameOf(definition)
  const clientFacing = definition.clientFacingName?.trim() || null
  const instructions = definition.instructions?.trim() || null

  return (
    <AppShell>
      <PageBody page="/settings/assessments/[assessment_code]">
        <PageHeader
          page="/settings/assessments/[assessment_code]"
          data={{ assessmentCode, assessmentName: nickname }}
          kicker="Assessment definition"
          title={nickname}
        />

        <SectionCard title="Details">
          <DetailList>
            <DetailLine
              label="Template"
              value={templateLabelOf(definition.template)}
            />
            <DetailLine
              label="Assessment code"
              value={definition.assessmentCode}
            />
            <DetailLine label="Nickname" value={nickname} />
            <DetailLine
              label="Client-facing name"
              value={clientFacing ?? <EmptyValue />}
            />
            <DetailLine label="Formal name" value={formalName} />
            <LongTextValue label="Instructions">
              {instructions ?? <EmptyValue />}
            </LongTextValue>
            <DetailLine
              label="Status"
              value={
                <StatusBadge
                  status={definition.isActive ? "active" : "inactive"}
                  statusMap={ACTIVE_STATUS_CONFIG}
                />
              }
            />
            <DetailLine
              label="Scoring enabled"
              value={formatYesNo(definition.scoringEnabled)}
            />
            <DetailLine
              label="Client completable"
              value={formatYesNo(definition.clientCompletable)}
            />
            <DetailLine
              label="Practitioner completable"
              value={formatYesNo(definition.practitionerCompletable)}
            />
            <LongTextValue label="Description">
              {definition.description?.trim() ? (
                definition.description
              ) : (
                <EmptyValue />
              )}
            </LongTextValue>
          </DetailList>
        </SectionCard>

        <SectionCard title="Questions">
          <RecordList
            page="/settings/assessments/[assessment_code]"
            empty={
              hasOwnQuestions(definition.assessmentCode)
                ? `${OWN_QUESTIONS_TEXT}.`
                : emptyList("questions configured", { yet: false })
            }
            columns={[
              { id: "no", label: "#", part: "name" },
              { id: "question", label: "Question", part: "fact" },
              { id: "type", label: "Type", part: "fact" },
              { id: "required", label: "Required", part: "fact" },
              { id: "options", label: "Options", part: "fact" },
            ]}
            items={definition.elements.map((element) => ({
              key: element.assessmentElementId,
              cells: {
                no: String(element.displayOrder),
                question: element.questionText,
                type: element.elementType,
                required: formatYesNo(element.isRequired),
                options: formatOptions(element.options),
              },
            }))}
          />
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
