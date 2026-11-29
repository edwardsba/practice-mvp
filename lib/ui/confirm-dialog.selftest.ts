/**
 * Guard (PN-4, PN-5): no window.confirm or window.alert under app/ or components/,
 * except the interview / Client Background allow-list (Known gaps).
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const AGENTS_HINT =
  "Read docs/design-guide.md — PN-4 No browser pop-ups; PN-5 One confirm dialog."

/**
 * Paths relative to repo root → one-line reason pointing at Known gaps.
 * Keep this list short; clear entries when those files switch to ConfirmDialog.
 */
const ALLOWLIST: Record<string, string> = {
  // Known gaps PN-4, PN-5 — Interview and Client Background still use window.confirm
  "components/client-background/history-section.tsx":
    "Known gaps PN-4, PN-5: window.confirm in history section; switch with Ben when interview next worked on",
  // Known gaps PN-4, PN-5 — Interview and Client Background still use window.confirm
  "components/client-background/history-tree-section.tsx":
    "Known gaps PN-4, PN-5: window.confirm in history tree; switch with Ben when interview next worked on",
}

/** Actual calls only — comments that mention window.confirm without "(" are fine. */
const BROWSER_POPUP = /\bwindow\.(confirm|alert)\s*\(/g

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

const scopes = [join(REPO_ROOT, "app"), join(REPO_ROOT, "components")]
const offenders: { path: string; matches: string[] }[] = []

for (const scope of scopes) {
  for (const file of walkTs(scope)) {
    const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
    if (ALLOWLIST[rel]) continue
    const source = readFileSync(file, "utf8")
    const matches = source.match(BROWSER_POPUP) ?? []
    if (matches.length === 0) continue
    offenders.push({ path: rel, matches: [...new Set(matches)] })
  }
}

assert.deepEqual(
  offenders,
  [],
  `window.confirm / window.alert under app/ or components/ (use ConfirmDialog — PN-5):\n${offenders
    .map((o) => `  - ${o.path}: ${o.matches.join(", ")}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log(
  "ok — no unexpected window.confirm / window.alert under app/ or components/"
)

for (const [path, reason] of Object.entries(ALLOWLIST)) {
  assert.ok(reason.trim().length > 0, `allow-list reason required for ${path}`)
  assert.ok(
    /Known gaps/i.test(reason),
    `allow-list reason for ${path} must point to Known gaps`
  )
}
console.log(
  `ok — ${Object.keys(ALLOWLIST).length} allow-list entries have Known gaps reasons`
)
