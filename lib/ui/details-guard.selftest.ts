/**
 * Guard (DP): saved details use the shared templates.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const DETAILS = [
  "DetailList",
  "DetailLine",
  "EmptyValue",
  "ValueLink",
  "ValueButton",
  "LongTextValue",
  "AnswerList",
  "RecordCard",
  "RecordCardList",
  "DetailStack",
] as const

const OLD_COMPONENTS =
  /\b(ClientPanelField|ClientPanelFields|ReadOnlyField|LinedValue|TappableContactCard|InterviewLinedRow|PersonCard|Facts)\b/

const DT_DD = /<\/?(?:dt|dd)\b/
const EMPTY_WORDING = /["'`](?:Not recorded|None recorded)["'`]/
const EMPTY_WORDING_TEXT = />\s*(?:Not recorded|None recorded)\s*</
const LIST_INSIDE = /\blist-inside\b/
const LAYOUT_PROP = /\b(?:className|style|width)\s*=/
const VALUE_LAYOUT = /(?:\bflex\b|\bgrid\b|gap-|nowrap|\bw-|\bmin-w-)/
const STATUS_IN_VALUE =
  /<(?:StatusBadge|[A-Z][A-Za-z]*StatusBadge|[A-Z][A-Za-z]*StatusControl)\b/g

const RESULTS_VIEW = "components/assessments/answers/answer-sections.tsx"
const TREATING_PROFESSIONALS = "components/medical-contacts/treating-professionals.tsx"
const EMERGENCY_CONTACTS = "components/emergency-contacts/emergency-contacts.tsx"
const SAVED_PERSON_ROLE = /Main GP|Prescribing doctor|Other professional/
const CARD_LIST = /<(?:RecordCardList|TreatingProfessionals|EmergencyContacts)\b/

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
    out.push(full)
  }
  return out
}

/** Attributes on this tag only, with `{...}` values removed. */
function ownAttributes(tag: string): string {
  let out = ""
  let depth = 0
  let quote: '"' | "'" | "`" | null = null
  for (let i = 0; i < tag.length; i++) {
    const ch = tag[i]
    if (quote) {
      if (ch === "\\") {
        i++
        continue
      }
      if (ch === quote) quote = null
      if (depth === 0) out += ch
      continue
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch
      if (depth === 0) out += ch
      continue
    }
    if (ch === "{") {
      depth++
      continue
    }
    if (ch === "}") {
      depth = Math.max(0, depth - 1)
      continue
    }
    if (depth === 0) out += ch
  }
  return out
}

function bracedValue(tag: string): string {
  const start = tag.search(/\bvalue\s*=\s*\{/)
  if (start < 0) return ""
  const open = tag.indexOf("{", start)
  let depth = 0
  let quote: '"' | "'" | "`" | null = null
  for (let i = open; i < tag.length; i++) {
    const ch = tag[i]
    if (quote) {
      if (ch === "\\") {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch
      continue
    }
    if (ch === "{") depth++
    else if (ch === "}") {
      depth--
      if (depth === 0) return tag.slice(open, i + 1)
    }
  }
  return tag.slice(open)
}

function openingTag(source: string, start: number): string {
  let depth = 0
  let quote: '"' | "'" | "`" | null = null
  for (let i = start; i < source.length; i++) {
    const ch = source[i]
    if (quote) {
      if (ch === "\\") {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch
      continue
    }
    if (ch === "{") depth++
    else if (ch === "}") depth = Math.max(0, depth - 1)
    else if (ch === ">" && depth === 0) return source.slice(start, i + 1)
  }
  return source.slice(start)
}

/** Each Card or ClientPanel body, so a card list and a detail list in one card are checked together. */
function cardBlocks(source: string): string[] {
  const blocks: string[] = []
  const open = /<(?:Card|ClientPanel)\b/g
  let match: RegExpExecArray | null
  while ((match = open.exec(source))) {
    const tag = openingTag(source, match.index)
    if (tag.endsWith("/>")) continue
    const name = tag.startsWith("<ClientPanel") ? "ClientPanel" : "Card"
    const close = `</${name}>`
    const end = source.indexOf(close, match.index + tag.length)
    blocks.push(end < 0 ? source.slice(match.index) : source.slice(match.index, end))
  }
  return blocks
}

const offenders: string[] = []

for (const file of walk(REPO_ROOT)) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
  if (!/\.(ts|tsx)$/.test(rel)) continue
  if (rel.startsWith("components/shared/details/")) continue
  if (rel === "lib/ui/details-guard.selftest.ts") continue
  if (rel.startsWith("docs/") || rel.startsWith("db/")) continue

  const source = readFileSync(file, "utf8")
  const inPageOrComponent = rel.startsWith("app/") || rel.startsWith("components/")

  if (inPageOrComponent && DT_DD.test(source)) {
    offenders.push(`${rel}: <dt> or <dd> outside components/shared/details/`)
  }
  if (inPageOrComponent && (EMPTY_WORDING.test(source) || EMPTY_WORDING_TEXT.test(source))) {
    offenders.push(`${rel}: hand-written empty wording`)
  }
  if (
    inPageOrComponent &&
    rel.endsWith("-view.tsx") &&
    LIST_INSIDE.test(source)
  ) {
    offenders.push(`${rel}: list-inside in a view`)
  }
  if (OLD_COMPONENTS.test(source) && inPageOrComponent) {
    offenders.push(`${rel}: old details component`)
  }
  if (
    rel !== TREATING_PROFESSIONALS &&
    (rel.startsWith("app/") || rel.startsWith("components/") || rel.startsWith("lib/")) &&
    SAVED_PERSON_ROLE.test(source)
  ) {
    offenders.push(`${rel}: a saved person's role is written outside the shared professionals component`)
  }
  if (inPageOrComponent && /<RecordCard\b/.test(source)) {
    const recordCard = /<RecordCard\b/g
    let cardMatch: RegExpExecArray | null
    while ((cardMatch = recordCard.exec(source))) {
      const before = source.slice(0, cardMatch.index)
      const listOpen = before.lastIndexOf("<RecordCardList")
      const listClose = before.lastIndexOf("</RecordCardList>")
      const inList = listOpen > listClose
      const mapAt = before.lastIndexOf(".map(")
      if (mapAt > listOpen && !inList) {
        offenders.push(`${rel}: RecordCard is used in a loop outside RecordCardList`)
        break
      }
    }
  }
  if (
    rel !== EMERGENCY_CONTACTS &&
    inPageOrComponent &&
    /<RecordCard\b/.test(source) &&
    /EmergencyContact/.test(source)
  ) {
    offenders.push(`${rel}: an emergency contact card is built outside the shared emergency contacts component`)
  }
  if (inPageOrComponent) {
    for (const block of cardBlocks(source)) {
      if (CARD_LIST.test(block) && /<DetailList\b/.test(block) && !/<DetailStack\b/.test(block)) {
        offenders.push(`${rel}: a card list and a DetailList share a card without DetailStack`)
        break
      }
    }
  }

  for (const name of DETAILS) {
    const pattern = new RegExp(`<${name}\\b`, "g")
    let match: RegExpExecArray | null
    while ((match = pattern.exec(source))) {
      const tag = ownAttributes(openingTag(source, match.index))
      if (LAYOUT_PROP.test(tag)) {
        offenders.push(`${rel}: ${name} was given a layout or look setting`)
      }
      if (/\bwideLabel\b/.test(tag) && rel !== RESULTS_VIEW) {
        offenders.push(`${rel}: wideLabel outside the results view`)
      }
      if (/\bindent=/.test(tag) && rel !== RESULTS_VIEW) {
        offenders.push(`${rel}: indent outside the results view`)
      }
      if (name === "DetailLine") {
        const value = bracedValue(openingTag(source, match.index))
        if (/<(?:Button|button|form)\b/.test(value)) {
          offenders.push(`${rel}: a button or form is in a DetailLine value`)
        }
        const statuses = value.match(STATUS_IN_VALUE) ?? []
        if (statuses.length > 1) {
          offenders.push(`${rel}: a DetailLine value holds more than one status`)
        }
        if (VALUE_LAYOUT.test(value)) {
          offenders.push(`${rel}: a DetailLine value sets its own layout`)
        }
      }
    }
  }
}

assert.deepEqual(
  offenders,
  [],
  `Details guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`
)

console.log("details-guard.selftest.ts: ok")
