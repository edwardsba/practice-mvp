/** Saving a NetSCID-5 report (AT-17), with a database in memory and made-up words. */

import assert from "node:assert/strict"

import type { SageSrTextRow } from "@/lib/sage-sr/extract-pdf-text"
import { startTestDb } from "@/lib/testing/real-db"

/** One row of text from a page, with each piece at its column. */
const at = (y: number, ...pieces: [number, string][]): SageSrTextRow => ({
  page: 1,
  y,
  text: pieces.map(([, str]) => str).join(" "),
  cells: pieces.map(([, str]) => str),
  items: pieces.map(([x, str]) => ({ x, width: 20, str })),
})

const report = (date: string) => [
  at(700, [198, "NetSCID-5-RV Diagnostic Report"]),
  at(680, [28, "Module F: Made-up Disorders"]),
  at(660, [51, "300.01 Current Condition One"]),
  at(640, [51, "300.99 Condition Nobody Lists"]),
  at(500, [127, "Section"], [331, "Description"], [506, "Response"]),
  at(480, [31, "F2"], [73, "Current Condition One"], [212, "Made-up question"], [498, "Threshold"]),
  at(100, [28, `Interviewer: someone | Interview Date: ${date}`]),
]

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { importNetscidReport } = await import("@/lib/netscid/import-report")

  const practice = async (practiceName: string) =>
    (await db.insert(s.practices).values({ practiceName }).returning())[0]!.practiceId
  const [mine, other] = [await practice("Example Psychology"), await practice("Another Practice")]
  const [user] = await db.insert(s.users).values({ email: "sam@example.com", fullName: "Sam Example" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Sam", lastName: "Example" })
    .returning()
  const client = async (practiceId: string) =>
    (await db.insert(s.clients).values({ practiceId, firstName: "Alex", lastName: "Example" }).returning())[0]!.clientId
  const [alex, theirs] = [await client(mine), await client(other)]
  const into = (clientId: string) => ({
    clientId, practiceId: mine, userId: user!.userId, practitionerProfileId: profile!.practitionerProfileId,
  })
  const code = async (rows: SageSrTextRow[], clientId = alex) => {
    const result = await importNetscidReport(rows, into(clientId))
    return result === null ? null : result.ok ? "ok" : result.code
  }

  assert.equal(await code(report("2027-01-05")), "definition_not_found")
  await db.insert(s.assessmentDefinitions).values({
    assessmentCode: "NETSCID5", template: "imported", formalName: "Interview", nickname: "NetSCID-5",
  })
  await db.insert(s.sageSrDiagnosisReference).values({ diagnosisLabel: "Condition One", sageSrModule: "core", icd10Code: "F00.0" })

  assert.equal(await code([at(700, [10, "A letter"])]), null, "another PDF is left to the next reader")
  assert.equal(await code(report("2027-01-05"), theirs), "client_not_found", "another practice's client")
  assert.equal((await db.select().from(s.assessmentInstances)).length, 0, "nothing saved by a refusal")

  assert.equal(await code(report("2027-01-05")), "ok")
  assert.equal(await code(report("1/5/2027")), "already_imported", "the same day, however the date is written")
  assert.equal(await code(report("2027-02-05")), "ok", "a repeat interview is a new result")

  const results = await db.select().from(s.assessmentResults)
  assert.equal(results.length, 2)
  assert.ok(results.every((result) => result.practiceId === mine && result.clientId === alex && result.status === "scored"))
  assert.equal(results[0]!.assessmentDate?.getTime(), Date.UTC(2027, 0, 5))
  const stored = results[0]!.structuredScoreJson as { diagnoses: unknown }
  assert.deepEqual(stored.diagnoses, [
    { label: "Current Condition One", specifier: null, icd10Code: "F00.0" },
    { label: "Condition Nobody Lists", specifier: null, icd10Code: null },
  ])
  assert.doesNotMatch(JSON.stringify(stored), /Interviewer|someone/, "who and which id are not kept (PV-1)")
  const events = await db.select().from(s.auditEvents)
  assert.deepEqual(events.map((event) => event.eventType), ["netscid.report_imported", "netscid.report_imported"])
  console.log("import-report.db.selftest.ts: ok")
}

main().then(() => process.exit(0), (error) => { console.error(error); process.exit(1) })
