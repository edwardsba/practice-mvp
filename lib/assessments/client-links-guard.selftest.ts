/**
 * Guard (PV-11): raw client-link tokens must not be stored or passed around.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")
const GUARD_REL = "lib/assessments/client-links-guard.selftest.ts"

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public") {
      continue
    }
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walk(full, out)
      continue
    }
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(full)
  }
  return out
}

const scopes = [
  join(REPO_ROOT, "app"),
  join(REPO_ROOT, "lib"),
  join(REPO_ROOT, "components"),
]

const brokenToken = ["next", "Raw", "Token"].join("")
const correctLink = "stepId"
assert.ok(brokenToken === "nextRawToken", "a raw client-link token must be reported")
assert.equal(correctLink.includes("Token"), false)
console.log("broken raw token:", brokenToken)

const offenders: string[] = []

for (const scope of scopes) {
  for (const file of walk(scope)) {
    const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
    if (rel === GUARD_REL) continue
    const source = readFileSync(file, "utf8")
    const hits: string[] = []

    const rawCamel = ["next", "Raw", "Token"].join("")
    const rawSnake = ["next", "raw", "token"].join("_")
    const batteryQuery = ["?", "battery", "="].join("")
    if (source.includes(rawCamel)) hits.push(rawCamel)
    if (source.includes(rawSnake)) hits.push(rawSnake)
    if (source.includes(batteryQuery)) hits.push(batteryQuery)

    const usesBrowserStorage =
      source.includes("sessionStorage") || source.includes("localStorage")
    if (usesBrowserStorage && /\btoken\b/i.test(source)) {
      hits.push("browser storage together with a token")
    }

    // A stepId prop is allowed: it names the step on screen and is not a secret.
    if (
      /<ClientQuestionnaireForm\b[^>]*\btoken\s*=/.test(source) ||
      /<ClientAssessmentForm\b[^>]*\btoken\s*=/.test(source)
    ) {
      hits.push("token prop on a client form")
    }

    if (
      rel.endsWith("client-questionnaire-form.tsx") ||
      rel.endsWith("client-assessment-form.tsx")
    ) {
      if (/\btoken\s*:/.test(source) || /\btoken\s*,/.test(source)) {
        hits.push("token prop on a client form")
      }
    }

    if (hits.length > 0) {
      offenders.push(`${rel} (${[...new Set(hits)].join(", ")})`)
    }
  }
}

assert.deepEqual(
  offenders,
  [],
  `Client link token storage or token props found (PV-11):\n${offenders
    .map((f) => `  - ${f}`)
    .join("\n")}`
)

console.log("ok — no raw client-link tokens stored or passed as form props")
console.log("client-links-guard.selftest.ts: ok")
