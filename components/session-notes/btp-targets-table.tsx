import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export function BtpTargetsTable({
  rows,
}: {
  rows: Array<{ target: string; score: number; ratingLabel: string }>
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Target</TableHead>
            <TableHead>Score</TableHead>
            <TableHead>Rating</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.target}>
              <TableCell>{row.target}</TableCell>
              <TableCell>{row.score} / 5</TableCell>
              <TableCell>{row.ratingLabel}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
