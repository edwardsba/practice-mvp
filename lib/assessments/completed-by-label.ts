/**
 * Results details card third line (AT-23 / CL.2).
 * Imported results are the client's self-report.
 */

export type ResultCompletedBy = "client" | "practitioner"

export function completedByLabel(params: {
  template: string
  completedBy: ResultCompletedBy
}): string {
  if (params.template === "imported" || params.completedBy === "client") {
    return "Completed by client"
  }
  return "Completed by practitioner"
}
