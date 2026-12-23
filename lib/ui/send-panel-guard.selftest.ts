/**
 * Guard (PN-7): screens must not post to an email-sending endpoint or render
 * their own Send dialog. Reads repo files only.
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const AGENTS_HINT =
  "Read docs/design-guide.md — PN-7 One send panel. Use components/shared/send-email-panel/."

const SEND_PANEL_DIR = "components/shared/send-email-panel/"

/** Client posts that send an email. Prepare/load calls are not sending. */
const EMAIL_SEND_POST =
  /fetch\s*\(\s*(?:sendEndpoint\b|[^)]*(?:\/api\/email\/send|send-email|battery-email\/send))/

const SEND_DIALOG_TITLE = /<DialogTitle\b[^>]*>\s*Send/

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

const brokenSend = `export async function send() { await fetch("/api/email/send") }`
const brokenDialog = `export function Box() { return <DialogTitle>Send report</DialogTitle> }`
const correctSend = `export function Box() { return <p>Ready</p> }`
assert.ok(EMAIL_SEND_POST.test(brokenSend), "an email-sending fetch must be reported")
assert.ok(SEND_DIALOG_TITLE.test(brokenDialog), "a Dialog titled Send must be reported")
assert.equal(EMAIL_SEND_POST.test(correctSend), false)
console.log("broken email send fetch:", "fetch send-email")
console.log("broken Send dialog:", "DialogTitle Send")

const scopes = [
  join(REPO_ROOT, "app"),
  join(REPO_ROOT, "components"),
  join(REPO_ROOT, "lib"),
]

const postOffenders: string[] = []
const dialogOffenders: string[] = []

for (const scope of scopes) {
  for (const file of walkTs(scope)) {
    const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
    if (rel.startsWith(SEND_PANEL_DIR)) continue
    if (rel === "lib/ui/send-panel-guard.selftest.ts") continue
    if (rel.startsWith("app/api/")) continue
    const source = readFileSync(file, "utf8")
    if (EMAIL_SEND_POST.test(source)) postOffenders.push(rel)
    if (SEND_DIALOG_TITLE.test(source)) dialogOffenders.push(rel)
  }
}

assert.deepEqual(
  postOffenders,
  [],
  `Email-sending fetch outside ${SEND_PANEL_DIR} (PN-7):\n${postOffenders
    .map((f) => `  - ${f}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log(
  "ok — no email-sending fetch outside components/shared/send-email-panel/"
)

assert.deepEqual(
  dialogOffenders,
  [],
  `Dialog titled Send outside ${SEND_PANEL_DIR} (PN-7):\n${dialogOffenders
    .map((f) => `  - ${f}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log('ok — no Dialog whose title starts with "Send"')
