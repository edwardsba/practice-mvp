import { findImportedOnDay, findImportTarget, saveImportedResult, type ImportInto } from "@/lib/assessments/save-imported-result"
import { readNetscidReport, type NetscidReadResult } from "@/lib/netscid/parse-report"
import type { NetscidStoredData } from "@/lib/netscid/stored"
import type { SageSrTextRow } from "@/lib/sage-sr/extract-pdf-text"
import { resolveSageSrDiagnosisLabel } from "@/lib/sage-sr/resolve-diagnosis-codes"
import { couldNot } from "@/lib/ui/message-words"

export type NetscidImportResult =
  | { ok: true; kind: "netscid_interview" | "netscid_personality"; assessmentInstanceId: string }
  | { ok: false; code: string; error: string }

const WHICH_TWO =
  "Use the Interview Data report that includes the diagnoses, and the PD Report that lists every item."

const REFUSED: Record<Exclude<Extract<NetscidReadResult, { ok: false }>["why"], "not_netscid">, string> = {
  no_diagnoses: `This NetSCID-5 report has no diagnoses in it. ${WHICH_TWO}`,
  no_items: `This NetSCID-5 report doesn’t list every item. ${WHICH_TWO}`,
  unreadable: couldNot("read", "the report", "TeleSage may have changed its layout. Nothing was saved."),
}

/** Null when the PDF isn't a NetSCID-5 report at all. */
export async function importNetscidReport(
  rows: readonly SageSrTextRow[],
  into: ImportInto
): Promise<NetscidImportResult | null> {
  const read = readNetscidReport(rows)
  if (!read.ok) {
    return read.why === "not_netscid" ? null : { ok: false, code: read.why, error: REFUSED[read.why] }
  }
  const { report } = read
  if (!report.interviewDate) {
    return { ok: false, code: "no_date", error: couldNot("read", "the report", "The interview date wasn’t found.") }
  }
  const personality = report.kind === "personality"
  const target = await findImportTarget(into, personality ? "NETSCID5_PD" : "NETSCID5")
  if ("missing" in target) {
    return target.missing === "client"
      ? { ok: false, code: "client_not_found", error: couldNot("save", "the report", "The client wasn’t found.") }
      : { ok: false, code: "definition_not_found", error: couldNot("save", "the report", "The assessment isn’t set up yet.") }
  }
  const day = new Date(`${report.interviewDate}T00:00:00Z`)
  if (await findImportedOnDay(into, target.definitionId, day)) {
    return { ok: false, code: "already_imported", error: "This client already has this interview from that day. Delete it first to import it again." }
  }

  const data: NetscidStoredData = {
    diagnoses: await Promise.all(
      report.diagnoses.map(async ({ label, specifier, printedCode }) => ({
        label,
        specifier,
        // The PD Report prints current codes. The interview prints the older ones, so look its up.
        icd10Code: personality
          ? printedCode
          : (await resolveSageSrDiagnosisLabel(label.replace(/^(Current|Past) /, ""))).icd10Code,
      }))
    ),
    items: report.items,
    significantFeatures: report.significantFeatures,
    notes: report.notes,
  }
  const assessmentInstanceId = await saveImportedResult(into, {
    definitionId: target.definitionId,
    day,
    data,
    eventType: "netscid.report_imported",
  })
  return { ok: true, kind: personality ? "netscid_personality" : "netscid_interview", assessmentInstanceId }
}
