import { CardGroup, SectionCard } from "@/components/shared/section-card"
import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { Badge } from "@/components/ui/badge"
import type {
  ResultSummaryComparisonTable,
  ResultSummaryLine,
} from "@/lib/assessments/result-summaries"
import { cn } from "@/lib/utils"

/** Lines in order, with neighbours that share a group kept together. */
function lineGroups(
  rows: ResultSummaryLine[]
): Array<{ title: string | null; lines: ResultSummaryLine[] }> {
  const groups: Array<{ title: string | null; lines: ResultSummaryLine[] }> = []
  for (const row of rows) {
    const title = row.group ?? null
    const last = groups.at(-1)
    if (last && last.title === title) last.lines.push(row)
    else groups.push({ title, lines: [row] })
  }
  return groups
}

function SummaryValue({ row }: { row: ResultSummaryLine }) {
  if (row.alerts) {
    return (
      <span className="flex flex-wrap gap-2">
        {row.alerts.map((alert, index) => (
          <Badge
            key={index}
            variant="destructive"
            className="max-w-full shrink whitespace-normal"
          >
            <span className="min-w-0">{alert}</span>
          </Badge>
        ))}
      </span>
    )
  }
  if (row.lead) {
    return (
      <>
        <span className="font-bold">{row.lead}</span>{" "}
        <span className="font-normal">{row.value}</span>
      </>
    )
  }
  return row.value.trim() === "" ? <EmptyValue /> : row.value
}

function SummaryLines({ lines }: { lines: ResultSummaryLine[] }) {
  return (
    <DetailList>
      {lines.map((row, index) =>
        row.label.trim() === "" ? (
          <DetailLine
            key={index}
            value={<span className="leading-relaxed">{row.value}</span>}
          />
        ) : (
          <DetailLine
            key={index}
            label={row.label}
            value={<SummaryValue row={row} />}
          />
        )
      )}
    </DetailList>
  )
}

/**
 * The Summary card of a result (AS-2, AT-23): lines, named groups of lines,
 * a comparison over time, and one closing note. No lines, no card.
 */
export function ResultSummaryBox({ rows }: { rows: ResultSummaryLine[] }) {
  if (rows.length === 0) return null

  const notes = rows.filter((row) => row.note)
  const groups = lineGroups(
    rows.filter(
      (row) =>
        !row.note && (!row.comparisonTable || row.value.trim() !== "")
    )
  )
  const comparisonTables = rows
    .map((row) => row.comparisonTable)
    .filter((table): table is ResultSummaryComparisonTable => Boolean(table))

  return (
    <SectionCard title="Summary">
      {groups.map((group, index) => (
        <CardGroup key={index} title={group.title}>
          <SummaryLines lines={group.lines} />
        </CardGroup>
      ))}

      {comparisonTables.map((table) => (
        <CardGroup key={table.title} title={table.title}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th
                    scope="col"
                    className="px-3 py-2 text-left text-xs font-medium text-muted-foreground"
                  >
                    Category
                  </th>
                  {table.dates.map((date, idx) => (
                    <th
                      key={`${idx}-${date}`}
                      scope="col"
                      className="whitespace-nowrap px-3 py-2 text-left text-xs font-medium text-muted-foreground"
                    >
                      {date}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row) => (
                  <tr key={row.key} className="border-t border-border/60">
                    <th
                      scope="row"
                      className="whitespace-nowrap px-3 py-2 text-left font-normal text-foreground"
                    >
                      {row.label}
                    </th>
                    {row.cells.map((cell, idx) => (
                      <td
                        key={`${row.key}-${idx}`}
                        className={cn(
                          "whitespace-nowrap px-3 py-2",
                          cell.changed
                            ? "font-bold text-foreground"
                            : cell.value === "—"
                              ? "text-muted-foreground"
                              : "text-foreground"
                        )}
                      >
                        {cell.value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardGroup>
      ))}

      {notes.map((row, index) => (
        <p key={index} className="text-sm text-muted-foreground">
          {row.value}
        </p>
      ))}
    </SectionCard>
  )
}
