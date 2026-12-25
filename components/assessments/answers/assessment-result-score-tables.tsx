import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { SageSrCoreStoredClinicianData, SageSrPersonalityStoredTrait } from "@/lib/sage-sr/import-sage-sr-report"
import type { SageSrCoreDiagnosis } from "@/lib/sage-sr/parse-core-clinician"
import type { SageSrPersonalityDisorderScore } from "@/lib/sage-sr/score-personality-criteria"

function IcdCodeCell({ icd10Code }: { icd10Code: string | null }) {
  if (icd10Code) return <>{icd10Code}</>
  return (
    <span className="text-muted-foreground">Requires clinical determination</span>
  )
}

export function SageSrDiagnosisTable({
  clinician,
}: {
  clinician: SageSrCoreStoredClinicianData
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Diagnosis</TableHead>
            <TableHead className="w-28">Concern</TableHead>
            <TableHead className="w-40">ICD-10 code</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clinician.highConcernDiagnoses.map((diagnosis: SageSrCoreDiagnosis, index) => (
            <TableRow key={`high-${index}`}>
              <TableCell className="whitespace-normal font-medium">
                {diagnosis.label}
              </TableCell>
              <TableCell>
                <Badge variant="destructive">High</Badge>
              </TableCell>
              <TableCell className="tabular-nums">
                <IcdCodeCell icd10Code={diagnosis.icd10Code} />
              </TableCell>
            </TableRow>
          ))}
          {clinician.furtherEvaluationSymptomsByDiagnosis.map((entry, index) => (
            <TableRow key={`medium-${index}`}>
              <TableCell className="whitespace-normal font-medium">
                {entry.diagnosis}
              </TableCell>
              <TableCell>
                <Badge variant="warning">Medium</Badge>
              </TableCell>
              <TableCell className="tabular-nums">
                <IcdCodeCell icd10Code={entry.icd10Code} />
              </TableCell>
            </TableRow>
          ))}
          {clinician.absentOrMinimalDiagnoses.map((entry, index) => (
            <TableRow key={`low-${index}`}>
              <TableCell className="whitespace-normal text-muted-foreground">
                {entry.label}
              </TableCell>
              <TableCell>
                <Badge variant="muted">Low</Badge>
              </TableCell>
              <TableCell className="tabular-nums text-muted-foreground">
                <IcdCodeCell icd10Code={entry.icd10Code} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function SageSrResponseTable({
  rows,
}: {
  rows: readonly { item: string; response: string }[]
}) {
  return (
    <div className="rounded-lg border">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[65%]">Item</TableHead>
            <TableHead className="w-[35%]">Response</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={2}
                className="h-20 text-center text-muted-foreground"
              >
                No response data available.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, index) => (
              <TableRow key={index}>
                <TableCell className="whitespace-normal">{row.item}</TableCell>
                <TableCell className="whitespace-normal">{row.response}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}

export function SageSrTraitTable({
  highConcernTraits,
  mediumConcernTraits,
}: {
  highConcernTraits: readonly SageSrPersonalityStoredTrait[]
  mediumConcernTraits: readonly SageSrPersonalityStoredTrait[]
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Trait</TableHead>
            <TableHead className="w-28">Concern</TableHead>
            <TableHead className="w-40">ICD-10 code</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {highConcernTraits.map((trait, index) => (
            <TableRow key={`high-${index}`}>
              <TableCell className="whitespace-normal font-medium">
                {trait.trait}
              </TableCell>
              <TableCell>
                <Badge variant="destructive">High</Badge>
              </TableCell>
              <TableCell className="tabular-nums">
                <IcdCodeCell icd10Code={trait.icd10Code} />
              </TableCell>
            </TableRow>
          ))}
          {mediumConcernTraits.map((trait, index) => (
            <TableRow key={`medium-${index}`}>
              <TableCell className="whitespace-normal font-medium">
                {trait.trait}
              </TableCell>
              <TableCell>
                <Badge variant="warning">Medium</Badge>
              </TableCell>
              <TableCell className="tabular-nums">
                <IcdCodeCell icd10Code={trait.icd10Code} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function SageSrCriteriaTable({
  scores,
}: {
  scores: readonly SageSrPersonalityDisorderScore[]
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Disorder</TableHead>
            <TableHead className="w-32">Criteria met</TableHead>
            <TableHead className="w-28">Threshold</TableHead>
            <TableHead className="w-40">Meets threshold</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {scores.map((score) => (
            <TableRow key={score.disorder}>
              <TableCell className="whitespace-normal font-medium">
                {score.disorder}
              </TableCell>
              <TableCell className="tabular-nums">
                {score.criteriaMet} of {score.totalCriteria}
              </TableCell>
              <TableCell className="tabular-nums">
                ≥{score.thresholdRequired}
              </TableCell>
              <TableCell>
                {score.meetsThreshold ? (
                  <Badge variant="destructive">Yes</Badge>
                ) : (
                  <Badge variant="muted">No</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function SageSrTraitItemsTable({
  items,
}: {
  items: SageSrPersonalityStoredTrait["items"]
}) {
  return (
    <div className="rounded-lg border">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[55%]">Item</TableHead>
            <TableHead className="w-[30%]">Response</TableHead>
            <TableHead className="w-[15%]">Before age 21</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={3}
                className="h-20 text-center text-muted-foreground"
              >
                No item-level data available.
              </TableCell>
            </TableRow>
          ) : (
            items.map((item, itemIndex) => (
              <TableRow key={itemIndex}>
                <TableCell className="whitespace-normal">{item.item}</TableCell>
                <TableCell className="whitespace-normal">{item.response}</TableCell>
                <TableCell>{item.beforeAge21 ? "Yes" : "—"}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}

export function PsfQuestionsTable({
  rows,
}: {
  rows: readonly { displayOrder: number; questionText: string; responseLabel: string }[]
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">No.</TableHead>
            <TableHead>Question</TableHead>
            <TableHead>Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={3}
                className="h-20 text-center text-muted-foreground"
              >
                No response data available.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.displayOrder}>
                <TableCell>{row.displayOrder}</TableCell>
                <TableCell className="whitespace-normal">{row.questionText}</TableCell>
                <TableCell>{row.responseLabel}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
