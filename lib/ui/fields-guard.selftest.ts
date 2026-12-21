/**
 * Guard (FD): fields outside the shared kits must be allowlisted.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

/** Files that still have a hand-built field. FD.2–FD.5 shrink this to zero. */
const ALLOWLIST = [
  "app/clients/[client_id]/assessments/assessments-table.tsx",
  "app/clients/[client_id]/reports/new/report-form.tsx",
  "app/practitioner/practitioner-form.tsx",
  "components/appointment-types/appointment-type-form.tsx",
  "components/appointments/appointment-form.tsx",
  "components/appointments/funding-approval-select.tsx",
  "components/assessments/form/assessment-form-core.tsx",
  "components/assessments/form/list-entry-input.tsx",
  "components/client-background/caregivers-section.tsx",
  "components/client-background/demographics-section.tsx",
  "components/client-background/fields.tsx",
  "components/client-background/history-tree-section.tsx",
  "components/client-background/medical-supervision-panel.tsx",
  "components/client-background/personal-details-panel.tsx",
  "components/client-background/relationship-panel-shared.tsx",
  "components/client-background/tree-levels.tsx",
  "components/clients/contact-details-form.tsx",
  "components/contacts/professional-form.tsx",
  "components/contacts/professions-manager.tsx",
  "components/funding/approval-type-form.tsx",
  "components/funding/claim-form.tsx",
  "components/funding/claim-types-manager.tsx",
  "components/funding/funding-approval-form.tsx",
  "components/medical-contacts/medical-contacts-section.tsx",
  "components/medical-contacts/prescriber-field.tsx",
  "components/practitioner/membership-form.tsx",
  "components/settings/report-type-form.tsx",
  "components/shared/send-email-panel/send-kinds.tsx",
  "components/treatment-plan/form-fields.tsx",
  "lib/assessments/shared-form-guard.selftest.ts",
] as const

const ALLOW = new Set<string>(ALLOWLIST)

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
const CHOICE_BUTTONS = /\bChoiceButtons\b/
const COPIED_SELECT_CLASS =
  /flex h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2\.5 py-1/
const HAND_LABEL = /<label\b/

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

for (const file of walk(REPO_ROOT)) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
  if (SKIP_PREFIXES.some((prefix) => rel.startsWith(prefix))) continue
  if (rel === "lib/ui/fields-guard.selftest.ts") continue
  if (!/\.(ts|tsx)$/.test(rel)) continue

  const source = readFileSync(file, "utf8")
  const hits: string[] = []
  if (RAW_SELECT.test(source)) hits.push("raw <select")
  if (TYPE_RADIO.test(source)) hits.push('type="radio"')
  if (TYPE_CHECKBOX.test(source)) hits.push('type="checkbox"')
  if (RADIO_GROUP.test(source)) hits.push("RadioGroup")
  if (CHOICE_BUTTONS.test(source)) hits.push("ChoiceButtons")
  if (COPIED_SELECT_CLASS.test(source)) hits.push("copied select class")
  if (HAND_LABEL.test(source)) hits.push("hand-built <label")

  if (hits.length === 0) continue
  if (ALLOW.has(rel)) continue
  offenders.push(`${rel}: ${hits.join(", ")}`)
}

assert.deepEqual(
  offenders,
  [],
  `Fields guard failed (new hand-built fields outside the allowlist):\n${offenders
    .map((row) => `  - ${row}`)
    .join("\n")}`
)

console.log(
  `fields-guard.selftest.ts: ok (allowlist ${ALLOWLIST.length} files; shrink in FD.2–FD.5)`
)
