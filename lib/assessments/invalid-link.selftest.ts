/**
 * DB-free: invalid-link page wording (AT-26).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { INVALID_LINK_MESSAGE } from "@/lib/assessments/client-form-shared"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check(
  "invalid-link message",
  INVALID_LINK_MESSAGE,
  "This link is no longer valid. Please contact the practice if you need a new link."
)

const pagePath = join(
  import.meta.dirname,
  "../../app/q/[token]/invalid-link.tsx"
)
const source = readFileSync(pagePath, "utf8")
assert.match(
  source,
  /INVALID_LINK_MESSAGE/,
  "invalid-link.tsx uses INVALID_LINK_MESSAGE"
)
console.log("ok — invalid-link.tsx uses the shared constant")

console.log("invalid-link.selftest.ts: ok")
