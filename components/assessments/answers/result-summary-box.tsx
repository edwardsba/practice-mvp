import { DetailLine, DetailList } from "@/components/shared/details"
import type {
  ResultSummaryComparisonTable,
  ResultSummaryLine,
} from "@/lib/assessments/result-summaries"
import { cn } from "@/lib/utils"

export function ResultSummaryBox({ rows }: { rows: ResultSummaryLine[] }) {
  if (rows.length === 0) return null

  const lineRows = rows.filter(
    (row) => !row.comparisonTable || row.value.trim() !== ""
  )
  const comparisonTables = rows
    .map((row) => row.comparisonTable)
    .filter((table): table is ResultSummaryComparisonTable => Boolean(table))

  return (
    <div className="rounded-lg border-2 border-foreground/80 bg-card p-4">
      <h2 className="text-sm font-semibold tracking-wide uppercase">Summary</h2>
      {lineRows.length > 0 ? (
        <div className="mt-3">
          <DetailList>
            {lineRows.map((row, index) =>
              row.label.trim() === "" ? (
                <DetailLine
                  key={`full-${index}`}
                  label=""
                  value={<span className="leading-relaxed">{row.value}</span>}
                />
              ) : (
                <DetailLine
                  key={row.label}
                  label={row.label}
                  value={
                    row.lead ? (
                      <>
                        <span className="font-bold">{row.lead}</span>{" "}
                        <span className="font-normal">{row.value}</span>
                      </>
                    ) : (
                      row.value
                    )
                  }
                />
              )
            )}
          </DetailList>
        </div>
      ) : null}

      {comparisonTables.map((table) => (
        <div key={table.title} className="mt-4 border-t pt-4">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {table.title}
          </h3>
          <div className="mt-2 overflow-x-auto rounded-md border">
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
        </div>
      ))}
    </div>
  )
}
