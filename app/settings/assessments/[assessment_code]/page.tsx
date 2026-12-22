import { Fragment } from "react"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { BackButton } from "@/components/ui/back-button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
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

function formatStatus(isActive: boolean) {
  return isActive ? "Active" : "Inactive"
}

function formatOptions(
  options: Array<{
    optionLabel: string
    scoreValue: number
  }>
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
      <div className="mb-6">
        <BackButton
          page="/settings/assessments/[assessment_code]"
          data={{ assessmentCode, assessmentName: nickname }}
        />
      </div>
      <EntityPageHeader
        kicker="Assessment definition"
        name={nickname}
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList>
            <DetailLine label="Template" value={templateLabelOf(definition.template)} />
            <DetailLine label="Assessment code" value={definition.assessmentCode} />
            <DetailLine label="Nickname" value={nickname} />
            <DetailLine
              label="Client-facing name"
              value={clientFacing ?? <EmptyValue />}
            />
            <DetailLine label="Formal name" value={formalName} />
            <LongTextValue label="Instructions">
              {instructions ?? <EmptyValue />}
            </LongTextValue>
            <DetailLine label="Status" value={formatStatus(definition.isActive)} />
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
              {definition.description?.trim() ? definition.description : <EmptyValue />}
            </LongTextValue>
          </DetailList>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Questions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Question</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Required</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {definition.elements.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-20 text-center text-muted-foreground"
                    >
                      No questions configured.
                    </TableCell>
                  </TableRow>
                ) : (
                  definition.elements.map((element) => (
                    <Fragment key={element.assessmentElementId}>
                      <TableRow>
                        <TableCell>{element.displayOrder}</TableCell>
                        <TableCell>{element.questionText}</TableCell>
                        <TableCell>{element.elementType}</TableCell>
                        <TableCell>{formatYesNo(element.isRequired)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="border-t-0 pt-0 text-sm text-muted-foreground"
                        >
                          {formatOptions(element.options)}
                        </TableCell>
                      </TableRow>
                    </Fragment>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  )
}
