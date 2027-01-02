/**
 * Results details card third line (AT-23 / CL.2).
 * An imported result's tool decides who completed it (`importedCompletedBy`).
 */

export type ResultCompletedBy = "client" | "practitioner"

export function completedByLabel(completedBy: ResultCompletedBy): string {
  if (completedBy === "client") {
    return "Completed by client"
  }
  return "Completed by practitioner"
}
