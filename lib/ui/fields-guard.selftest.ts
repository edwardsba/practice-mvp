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

const SHARED_FIELD =
  /<(TextField|LongTextField|TextAreaField|NumberField|SelectField|SingleChoiceField|MultiChoiceField|TickField|SearchField|FileField|LockedField|ListField)\b/g

/** Opening tag, including `>` inside `{...}` props. */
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

/** A layout prop on the field itself, not a class on a button inside `action`. */
function fieldHasLayoutProp(tag: string): boolean {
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
      continue
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch
      continue
    }
    if (ch === "{") depth++
    else if (ch === "}") depth = Math.max(0, depth - 1)
    else if (depth === 0 && (tag.startsWith("className", i) || tag.startsWith("controlClassName", i))) {
      const before = i === 0 ? " " : tag[i - 1]
      if (!/[A-Za-z0-9_]/.test(before)) return true
    }
  }
  return false
}

function isRowFlex(className: string): boolean {
  return /(?:^|\s)flex(?:\s|$)/.test(className) && !/(?:^|\s)flex-col(?:\s|$)/.test(className)
}

/**
 * True when a shared field and a Button are both direct children of the same row flex.
 * ListField keeps Remove beside the box; that file is not scanned.
 */
function fieldSharesRowWithButton(source: string): boolean {
  type Frame = { name: string; rowFlex: boolean; field: boolean; button: boolean }
  const stack: Frame[] = []
  let i = 0
  while (i < source.length) {
    const start = source.indexOf("<", i)
    if (start < 0) break
    if (source.startsWith("</", start)) {
      const end = source.indexOf(">", start)
      const name = source.slice(start + 2, end).trim()
      while (stack.length) {
        const frame = stack.pop()!
        if (frame.rowFlex && frame.field && frame.button) return true
        if (frame.name === name) break
      }
      i = end + 1
      continue
    }
    const nameMatch = source.slice(start + 1).match(/^([A-Za-z][\w.]*)/)
    if (!nameMatch) {
      i = start + 1
      continue
    }
    const name = nameMatch[1]
    const raw = openingTag(source, start)
    const parent = stack[stack.length - 1]
    if (parent) {
      if (SHARED_FIELD.test(`<${name}`)) parent.field = true
      if (name === "Button") parent.button = true
      SHARED_FIELD.lastIndex = 0
    }
    const selfClosing = raw.endsWith("/>") || /^(input|br|img|hr)$/i.test(name)
    if (!selfClosing) {
      const classMatch = raw.match(/\bclassName\s*=\s*(?:"([^"]*)"|'([^']*)'|\{`([^`]*)`\})/)
      const className = classMatch ? (classMatch[1] ?? classMatch[2] ?? classMatch[3] ?? "") : ""
      stack.push({ name, rowFlex: isRowFlex(className), field: false, button: false })
    }
    i = start + raw.length
  }
  return stack.some((frame) => frame.rowFlex && frame.field && frame.button)
}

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

const layoutOffenders: string[] = []
const rowOffenders: string[] = []
const fullHeightUsers: string[] = []

for (const file of walk(REPO_ROOT)) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
  if (rel.startsWith("components/shared/fields/")) continue
  if (rel.startsWith("components/shared/date-fields/")) continue
  if (rel.startsWith("node_modules/") || rel.startsWith(".next/")) continue
  if (!/\.(ts|tsx)$/.test(rel)) continue
  if (rel === "lib/ui/fields-guard.selftest.ts") continue

  const source = readFileSync(file, "utf8")
  SHARED_FIELD.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = SHARED_FIELD.exec(source))) {
    const tag = openingTag(source, match.index)
    if (fieldHasLayoutProp(tag)) layoutOffenders.push(`${rel}: ${match[1]}`)
  }
  if (rel.endsWith(".tsx") && fieldSharesRowWithButton(source)) rowOffenders.push(rel)
  if (/\bfullHeight\b/.test(source)) fullHeightUsers.push(rel)
}

assert.deepEqual(
  layoutOffenders,
  [],
  `Fields guard failed (page sets a shared field layout class):\n${layoutOffenders
    .map((row) => `  - ${row}`)
    .join("\n")}`
)

assert.deepEqual(
  rowOffenders,
  [],
  `Fields guard failed (shared field shares a flex row with a Button):\n${rowOffenders
    .map((row) => `  - ${row}`)
    .join("\n")}`
)

assert.deepEqual(
  fullHeightUsers,
  ["components/session-notes/session-notes-editor.tsx"],
  `Fields guard failed (fullHeight is only for the session notes editor):\n${fullHeightUsers
    .map((row) => `  - ${row}`)
    .join("\n")}`
)

console.log(
  `fields-guard.selftest.ts: ok (allowlist ${ALLOWLIST.length} reasoned leftovers)`
)
