"use client"

import { useState } from "react"

import { FilterRow, RecordList } from "@/components/shared/record-list"
import { emptyList } from "@/lib/ui/message-words"
import { listScore } from "@/lib/assessments/list-score"
import { formatDate } from "@/lib/dates/format"

type AssessmentResultRow = {
  assessmentResultId: string
  assessmentDate: Date
  score: number | null
  severity: string | null
  acuteRiskRating: string | null
  assessmentCode: string
  /** Nickname (AT-2). */
  assessmentName: string
  scoreLabel: string | null
}

/** The stored words (AS-11). These two have none worth showing in a list. */
function severityOrRisk(result: AssessmentResultRow) {
  if (result.assessmentCode === "BACKGROUND_SR" || result.assessmentCode === "BTP") {
    return "—"
  }
  // The MSE's words are its score too: once is enough.
  if (result.severity === result.scoreLabel) return "—"
  return result.severity ?? "—"
}

export function AssessmentsTable({
  clientId,
  results,
}: {
  clientId: string
  results: AssessmentResultRow[]
}) {
  const [filter, setFilter] = useState<string>("all")

  // Only what this client has, in the assessments' own names.
  const names = [...new Map(results.map((r) => [r.assessmentCode, r.assessmentName]))]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "en-AU"))
  const filteredResults = results.filter((r) => filter === "all" || r.assessmentCode === filter)

  return (
    <div className="space-y-4">
      {names.length > 1 ? (
        <FilterRow
          label="Assessment type"
          options={[{ value: "all", label: "All" }, ...names]}
          value={filter}
          onChange={setFilter}
        />
      ) : null}
      <RecordList
        key={filter}
        page="/clients/[client_id]/assessments"
        empty={emptyList("assessment results")}
        columns={[
          { id: "date", label: "Date", part: "name" },
          { id: "type", label: "Assessment type", part: "fact" },
          { id: "score", label: "Score", part: "fact" },
          { id: "severity", label: "Severity / Risk", part: "fact" },
        ]}
        items={filteredResults.map((result) => {
          return {
            key: result.assessmentResultId,
            href: `/clients/${clientId}/results/${result.assessmentResultId}`,
            cells: {
              date: formatDate(result.assessmentDate),
              type: result.assessmentName,
              score: listScore(result),
              severity: severityOrRisk(result),
            },
          }
        })}
      />
    </div>
  )
}
