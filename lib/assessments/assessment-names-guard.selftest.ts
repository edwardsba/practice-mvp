/**
 * Guard (TB.1 / AT-2): app/, components/ and lib/ must not read legacy
 * assessment definition name columns. Use lib/assessments/assessment-names.ts.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const AGENTS_HINT =
  'Read AGENTS.md — "Assessment names." Use nicknameOf / clientFacingNameOf / formalNameOf.'

/**
 * Paths relative to repo root → one-line reason.
 * Keep this list short. Prefer empty: only allow code that still *writes*
 * assessment_name on insert (legacy NOT NULL until a later clean-up).
 */
const ALLOWLIST: Record<string, string> = {
  "lib/assessments/assessment-names-guard.selftest.ts":
    "This guard (mentions legacy column names in patterns)",
}

const LEGACY_DRIZZLE_READS = [
  "assessmentDefinitions.assessmentName",
  "assessmentDefinitions.clientDisplayName",
  "assessmentDefinitions.clientIntro",
  "assessmentDefinitions.assessmentType",
] as const

const LEGACY_SQL_COLUMNS = [
  "assessment_name",
  "client_display_name",
  "client_intro",
  "assessment_type",
] as const

function walkTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public") {
      continue
    }
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkTs(full, out)
      continue
    }
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(full)
  }
  return out
}

function lineMentionsSqlColumn(line: string, column: string): boolean {
  // Match snake_case column names in SQL strings / raw SQL, not unrelated identifiers.
  const pattern = new RegExp(
    `(?:['"\`]|\\b)${column}(?:['"\`]|\\b)|\\b${column}\\b`
  )
  return pattern.test(line)
}

const scopes = [
  join(REPO_ROOT, "app"),
  join(REPO_ROOT, "components"),
  join(REPO_ROOT, "lib"),
]

const offenders: string[] = []

for (const scope of scopes) {
  for (const file of walkTs(scope)) {
    const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
    if (ALLOWLIST[rel]) continue
    const source = readFileSync(file, "utf8")
    const hits: string[] = []

    for (const needle of LEGACY_DRIZZLE_READS) {
      if (source.includes(needle)) hits.push(needle)
    }

    // SQL-ish snake_case: only flag when the file looks like it embeds SQL.
    const looksLikeSql =
      /INSERT\s+INTO|UPDATE\s+|SELECT\s+|FROM\s+assessment_definitions|sql`/i.test(
        source
      )
    if (looksLikeSql) {
      for (const column of LEGACY_SQL_COLUMNS) {
        if (lineMentionsSqlColumn(source, column)) {
          hits.push(`SQL:${column}`)
        }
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
  `Legacy assessment name columns still read under app/, components/, or lib/:\n${offenders
    .map((f) => `  - ${f}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log(
  "ok — no legacy assessment name column reads under app/, components/, or lib/"
)

for (const [path, reason] of Object.entries(ALLOWLIST)) {
  assert.ok(reason.trim().length > 0, `allow-list reason required for ${path}`)
}
console.log(
  `ok — allow-list has ${Object.keys(ALLOWLIST).length} entries with reasons`
)

console.log("\nassessment-names-guard.selftest.ts: ok")
