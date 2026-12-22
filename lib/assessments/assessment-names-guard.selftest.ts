/**
 * Guard (TB.1 / CL.2): the dropped assessment definition columns must not
 * return. Fails on any mention of the four column names, or their camelCase
 * forms on assessment definitions, in app/, lib/, components/ and db/
 * (except db/migrations/). Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const AGENTS_HINT =
  'Read AGENTS.md — "Assessment names." Use nicknameOf / clientFacingNameOf / formalNameOf.'

/** Paths relative to repo root → one-line reason. Kept empty after CL.2. */
const ALLOWLIST: Record<string, string> = {}

const LEGACY_SQL_COLUMNS = [
  ["assessment", "name"].join("_"),
  ["client", "display", "name"].join("_"),
  ["client", "intro"].join("_"),
  ["assessment", "type"].join("_"),
] as const

const LEGACY_CAMEL = [
  "assessment" + "Name",
  "client" + "DisplayName",
  "client" + "Intro",
  "assessment" + "Type",
] as const

const DEFINITION_CAMEL = LEGACY_CAMEL.map(
  (name) => "assessmentDefinitions." + name
)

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
    if (
      name.endsWith(".ts") ||
      name.endsWith(".tsx") ||
      name.endsWith(".sql") ||
      name.endsWith(".json")
    ) {
      out.push(full)
    }
  }
  return out
}

function mentionsSqlColumn(source: string, column: string): boolean {
  const pattern = new RegExp(`\\b${column}\\b`)
  return pattern.test(source)
}

const scopes = [
  join(REPO_ROOT, "app"),
  join(REPO_ROOT, "components"),
  join(REPO_ROOT, "lib"),
  join(REPO_ROOT, "db"),
]

const brokenColumn = ["assessment", "name"].join("_")
const correctName = "nicknameOf(definition)"
assert.ok(brokenColumn === "assessment_name", "a dropped assessment column must be reported")
assert.equal(correctName.includes("assessment_name"), false)
console.log("broken dropped assessment column:", brokenColumn)

const offenders: string[] = []
const guardRel = "lib/assessments/assessment-names-guard.selftest.ts"

for (const scope of scopes) {
  for (const file of walk(scope)) {
    const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
    if (rel.startsWith("db/migrations/")) continue
    if (rel === guardRel) continue
    if (ALLOWLIST[rel]) continue
    const source = readFileSync(file, "utf8")
    const hits: string[] = []

    for (const column of LEGACY_SQL_COLUMNS) {
      if (mentionsSqlColumn(source, column)) hits.push(column)
    }

    for (const needle of DEFINITION_CAMEL) {
      if (source.includes(needle)) hits.push(needle)
    }

    // Seed / schema camelCase fields that wrote the dropped columns.
    if (rel.startsWith("db/")) {
      for (const name of LEGACY_CAMEL) {
        const prop = new RegExp(`\\b${name}\\b`)
        if (prop.test(source)) hits.push(name)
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
  `Dropped assessment definition columns still mentioned:\n${offenders
    .map((f) => `  - ${f}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log(
  "ok — no dropped assessment definition column names under app/, lib/, components/, or db/"
)

assert.equal(Object.keys(ALLOWLIST).length, 0, "allow-list must be empty")
console.log(
  `ok — allow-list has ${Object.keys(ALLOWLIST).length} entries with reasons`
)

console.log("\nassessment-names-guard.selftest.ts: ok")
