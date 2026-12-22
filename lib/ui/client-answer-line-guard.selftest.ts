/**
 * Guard (IV-3, DP-6, MD.1.1): one client answer line, and cards never sit in a divide-y.
 * Reads repo files only (no database). No page exceptions.
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")
const SHARED_LINE = "components/client-background/client-answer-line.tsx"
const COLOUR_FILE = "lib/ui/status-colours.ts"
const GUARD = "lib/ui/client-answer-line-guard.selftest.ts"

const CLIENT_COLOUR =
  /statusColours\.client|clientSuggestionRowClass|clientUseButtonClass|clientEntryActionButtonClass/

const CARD_IN_DIVIDE =
  /divide-y[\s\S]{0,400}<(?:RecordCard|RecordCardList|TreatingProfessionals|EmergencyContacts|ClientAnswerLine)\b|<(?:RecordCard|RecordCardList|TreatingProfessionals|EmergencyContacts|ClientAnswerLine)\b[\s\S]{0,400}divide-y/

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public" || name === ".git") {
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

const files = [
  ...walk(join(REPO_ROOT, "app")),
  ...walk(join(REPO_ROOT, "components")),
  ...walk(join(REPO_ROOT, "lib")),
]

const colourOffenders: string[] = []
const clientLineOffenders: string[] = []
const divideOffenders: string[] = []

for (const file of files) {
  const rel = relative(REPO_ROOT, file).replaceAll("\\", "/")
  if (rel === GUARD || rel === COLOUR_FILE) continue
  const source = readFileSync(file, "utf8")
  if (rel !== SHARED_LINE && CLIENT_COLOUR.test(source)) {
    colourOffenders.push(rel)
  }
  if (
    rel !== SHARED_LINE &&
    rel.endsWith(".tsx") &&
    /`Client: |>Client: /.test(source) &&
    !source.includes("ClientAnswerLine") &&
    !source.includes("FormClientAnswerLine") &&
    !source.includes("InterviewClientEntryRow") &&
    !source.includes("FieldClientAnswer") &&
    !/hint=\{[\s\S]{0,200}`Client:/.test(source)
  ) {
    clientLineOffenders.push(rel)
  }
  if (CARD_IN_DIVIDE.test(source)) {
    divideOffenders.push(rel)
  }
}

assert.deepEqual(colourOffenders, [], `client colour classes outside the shared line:\n${colourOffenders.join("\n")}`)
assert.deepEqual(clientLineOffenders, [], `own Client: line:\n${clientLineOffenders.join("\n")}`)
assert.deepEqual(divideOffenders, [], `card or client line inside divide-y:\n${divideOffenders.join("\n")}`)

console.log("client-answer-line-guard.selftest.ts: ok")
