import type { ScoreTableData } from "@/lib/score-table/score-table"
import { titleWords } from "@/lib/ui/title-words"

/**
 * One table of scores in a document (DP-8): the session note document and the
 * reports. Takes words, never a look. Its PDF twin is drawScoreTable.
 * On a page, a list of results is a RecordList (LS-1).
 */
export function ScoreTable({ table }: { table: ScoreTableData }) {
  return (
    <section className="report-results-section">
      {table.title ? (
        <h4 className="mb-1 text-sm break-words italic [overflow-wrap:anywhere]">
          {titleWords(table.title)}
        </h4>
      ) : null}
      {table.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{table.empty}</p>
      ) : (
        <table className="report-results-table w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className="border-b border-border/40 py-1.5 pr-2 text-left align-middle font-normal"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&_tr:last-child_td]:border-b [&_tr:last-child_td]:border-border/40">
            {table.rows.map((row) => (
              <tr key={row.key}>
                {row.cells.map((cell, index) => (
                  <td
                    key={index}
                    className="py-1.5 pr-2 align-middle [overflow-wrap:anywhere]"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
