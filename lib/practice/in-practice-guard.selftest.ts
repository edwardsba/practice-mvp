/**
 * Guard (PV-13): a record id read from a form is checked against the practice before it is
 * saved, with `missingFromPractice` and nothing else.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const CHECK = "lib/practice/in-practice.ts"

/** A file that reads an id and leaves the check to another, or checks it another way. */
const CHECKED_ELSEWHERE: Record<string, { by: string; proof: string }> = {
  "lib/appointments/parse-form.ts": { by: "app/appointments/actions.ts", proof: "missingFromPractice(" },
  "app/api/sage-sr/import/route.ts": { by: "lib/assessments/save-imported-result.ts", proof: "eq(clients.practiceId," },
  "app/clients/[client_id]/medical-contacts/actions.ts": { by: "lib/medical-contacts/mutations.ts", proof: "missingFromPractice(" },
  "app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions.ts": {
    by: "lib/assessment-summary/load-sage-sr-diagnostic-report.ts",
    proof: "loadInstanceRow(selectedInstances.core, clientId, practiceId)",
  },
  "lib/assessments/save-practitioner-assessment.ts": {
    by: "lib/assessments/save-practitioner-assessment.ts",
    proof: "note?.clientId !== clientId",
  },
  // The id of a row inside the plan, not of a record.
  "lib/treatment-plans/parse-form.ts": { by: "lib/treatment-plans/parse-form.ts", proof: "suicideAttempts" },
  // Joining a practice: the one save that names a practice that isn't yours yet.
  "lib/actions/practitioner-practice.ts": { by: "lib/actions/practitioner-practice.ts", proof: "eq(practices.isActive, true)" },
}

const COPY = /^(verify|assert|require|ensure|check)(Active)?(Client|Professional|Claim|Appointment|Organisation)(InPractice)?$/

export function checkInPracticeSource(rel: string, source: string, read: (rel: string) => string): string[] {
  if (!/\.tsx?$/.test(rel) || /\.selftest\.tsx?$/.test(rel) || rel === CHECK) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const ids: string[] = []
  visit(parsed.sf, (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      /^get(All)?$/.test(node.expression.name.text) &&
      /form/i.test(node.expression.expression.getText()) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0]) &&
      /_ids?$/.test(node.arguments[0].text)
    ) {
      ids.push(node.arguments[0].text)
    }
    // A check that only answers yes or no. One that loads the client's own details is a loader.
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      COPY.test(node.name.text) &&
      /\.select\(\{\s*\w+: \w+\.\w+Id,?\s*\}\)/.test(node.getText())
    ) {
      hits.push(`${rel}: its own copy of the check (${node.name.text})`)
    }
  })
  if (ids.length > 0 && !source.includes("missingFromPractice(")) {
    const elsewhere = CHECKED_ELSEWHERE[rel]
    if (!elsewhere || !read(elsewhere.by).includes(elsewhere.proof)) {
      hits.push(`${rel}: saves ${ids.join(", ")} without checking it is the practice's`)
    }
  }
  return hits
}

const none = () => ""
const PLANTS = [
  ["unchecked id", `export async function save(formData: FormData) { const id = formData.get("claim_id"); await db.insert(x).values({ id }) }`, "without checking"],
  ["copied check", `async function verifyClient(id: string) { return db.select({ clientId: clients.clientId }).from(clients) }`, "its own copy"],
] as const
for (const [name, source, reason] of PLANTS) {
  const hits = checkInPracticeSource("lib/actions/broken.ts", source, none)
  assert.ok(hits.some((hit) => hit.includes(reason)), `broken ${name} was not caught`)
  console.log(`broken ${name}:`, hits.join(" | "))
}
assert.equal(checkInPracticeSource("lib/appointments/parse-form.ts", PLANTS[0][1], none).length, 1)
console.log("broken check gone elsewhere: caught")

const read = (rel: string) => readFileSync(join(REPO_ROOT, rel), "utf8")
const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) offenders.push(...checkInPracticeSource(rel, read(rel), read))
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log("in-practice-guard.selftest.ts: ok")
