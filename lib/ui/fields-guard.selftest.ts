/**
 * Guard (FD): fields outside the shared kits must be allowlisted with a reason.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

/**
 * Hand-built fields that must stay. Every entry needs a one-line reason.
 * Empty preferred; FD.2 aims for zero or reasoned leftovers only.
 */
const ALLOWLIST: { path: string; reason: string }[] = [
  {
    path: "app/clients/[client_id]/reports/new/report-form.tsx",
    reason: "Appointment multi-select stays a table; ticks use the shared TickBox.",
  },
  {
    path: "components/client-background/tree-levels.tsx",
    reason: "TreeInlineSelect is the interview Yes/No/Not asked control (leave alone).",
  },
  {
    path: "lib/assessments/shared-form-guard.selftest.ts",
    reason: "Guard source that mentions RadioGroup as a forbidden pattern string.",
  },
  {
    path: "lib/ui/fields-guard.selftest.ts",
    reason: "This guard names the forbidden patterns it searches for.",
  },
]

const ALLOW = new Map(ALLOWLIST.map((row) => [row.path, row.reason]))

const SKIP_PREFIXES = [
  "components/shared/fields/",
  "components/shared/date-fields/",
  "components/ui/",
  "node_modules/",
  ".next/",
  "docs/",
  "public/",
]

const RAW_SELECT = /<select\b/
const TYPE_RADIO = /type=["']radio["']/
const TYPE_CHECKBOX = /type=["']checkbox["']/
const RADIO_GROUP = /\bRadioGroup\b/
const COPIED_SELECT_CLASS =
  /flex h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2\.5 py-1/
const HAND_LABEL = /<label\b/
const FROM_UI_INPUT = /from ["']@\/components\/ui\/input["']/
const FROM_UI_TEXTAREA = /from ["']@\/components\/ui\/textarea["']/
const FROM_UI_CHECKBOX = /from ["']@\/components\/ui\/checkbox["']/
const JSX_INPUT = /<Input\b/
const JSX_TEXTAREA = /<Textarea\b/
const JSX_CHECKBOX = /<Checkbox\b/
const TYPE_SEARCH = /type=["']search["']/
const TYPE_FILE = /type=["']file["']/
const CHOICE_BUTTONS = /\bChoiceButtons\b/

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public" || name === ".git") continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walk(full, out)
      continue
    }
    out.push(full)
  }
  return out
}

const offenders: string[] = []
const unusedAllow: string[] = []

for (const file of walk(REPO_ROOT)) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
  if (SKIP_PREFIXES.some((prefix) => rel.startsWith(prefix))) continue
  if (!/\.(ts|tsx)$/.test(rel)) continue

  const source = readFileSync(file, "utf8")
  const hits: string[] = []
  if (RAW_SELECT.test(source)) hits.push("raw <select")
  if (TYPE_RADIO.test(source)) hits.push('type="radio"')
  if (TYPE_CHECKBOX.test(source)) hits.push('type="checkbox"')
  if (RADIO_GROUP.test(source)) hits.push("RadioGroup")
  if (COPIED_SELECT_CLASS.test(source)) hits.push("copied select class")
  if (HAND_LABEL.test(source)) hits.push("hand-built <label")
  if (FROM_UI_INPUT.test(source) || JSX_INPUT.test(source)) hits.push("Input")
  if (FROM_UI_TEXTAREA.test(source) || JSX_TEXTAREA.test(source)) hits.push("Textarea")
  if (FROM_UI_CHECKBOX.test(source) || JSX_CHECKBOX.test(source)) hits.push("Checkbox")
  if (TYPE_SEARCH.test(source)) hits.push('type="search"')
  if (TYPE_FILE.test(source)) hits.push('type="file"')
  if (CHOICE_BUTTONS.test(source)) hits.push("ChoiceButtons")

  if (hits.length === 0) continue
  if (ALLOW.has(rel)) continue
  offenders.push(`${rel}: ${hits.join(", ")}`)
}

for (const path of ALLOW.keys()) {
  const full = join(REPO_ROOT, path)
  try {
    const source = readFileSync(full, "utf8")
    const stillHits =
      RAW_SELECT.test(source) ||
      TYPE_RADIO.test(source) ||
      TYPE_CHECKBOX.test(source) ||
      RADIO_GROUP.test(source) ||
      COPIED_SELECT_CLASS.test(source) ||
      HAND_LABEL.test(source) ||
      FROM_UI_INPUT.test(source) ||
      JSX_INPUT.test(source) ||
      FROM_UI_TEXTAREA.test(source) ||
      JSX_TEXTAREA.test(source) ||
      FROM_UI_CHECKBOX.test(source) ||
      JSX_CHECKBOX.test(source) ||
      TYPE_SEARCH.test(source) ||
      TYPE_FILE.test(source) ||
      CHOICE_BUTTONS.test(source)
    if (!stillHits) unusedAllow.push(path)
  } catch {
    unusedAllow.push(`${path} (missing)`)
  }
}

assert.deepEqual(
  offenders,
  [],
  `Fields guard failed (new hand-built fields outside the allowlist):\n${offenders
    .map((row) => `  - ${row}`)
    .join("\n")}`
)

assert.deepEqual(
  unusedAllow,
  [],
  `Fields guard allowlist entries no longer needed:\n${unusedAllow.map((p) => `  - ${p}`).join("\n")}`
)

for (const row of ALLOWLIST) {
  assert.ok(row.reason.trim().length > 0, `Allowlist entry needs a reason: ${row.path}`)
}

console.log(
  `fields-guard.selftest.ts: ok (allowlist ${ALLOWLIST.length} reasoned leftovers)`
)
