/**
 * Guard: no assessment-specific radio UIs outside the shared parts.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  attribute,
  collectJsxElements,
  parseSource,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const AGENTS_HINT =
  "Read AGENTS.md — Assessments: one shared form, one shared results view."

/** Shared implementations, not page exceptions. */
const SHARED_RADIO = new Set([
  "components/shared/fields/radio-option-list.tsx",
  "components/shared/fields/answer-row.tsx",
  "components/ui/radio-group.tsx",
  "components/ui/dropdown-menu.tsx",
])

export function checkRadioSource(rel: string, source: string): string[] {
  if (!rel.endsWith(".tsx")) return []
  if (SHARED_RADIO.has(rel)) return []
  const hits: string[] = []
  for (const element of collectJsxElements(parseSource(rel, source))) {
    if (element.realName === "RadioGroup" || element.realName === "RadioGroupItem") {
      hits.push(`${rel}: RadioGroup`)
    }
    const type = attribute(element, "type")
    if (element.realName === "input" && type.status === "known" && type.value === "radio") {
      hits.push(`${rel}: type="radio"`)
    }
  }
  return [...new Set(hits)]
}

const broken = `export function F() { return <input type={"radio"} /> }`
const correct = `export function F() { return <div /> }`
assert.ok(checkRadioSource("components/broken.tsx", broken).some((hit) => hit.includes("radio")))
assert.deepEqual(checkRadioSource("components/ok.tsx", correct), [])
console.log("broken radio type in braces:", checkRadioSource("components/broken.tsx", broken).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"], [".tsx"])) {
  offenders.push(...checkRadioSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

assert.deepEqual(
  offenders,
  [],
  `Radio UI outside the shared parts:\n${offenders.map((f) => `  - ${f}`).join("\n")}\n${AGENTS_HINT}`
)
console.log("ok — no unexpected radio UI under app/ or components/")
console.log("\nshared-form-guard.selftest.ts: ok")
