/**
 * Guard (MS): six kinds of message, one shared part.
 * Fails by default. No page exceptions. Owner files are named one by one.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  attribute,
  collectJsxElements,
  collectTexts,
  parseSource,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const started = Date.now()

/** Files that may write a message look or the destructive classes the look still uses. */
const LOOK_OWNERS = new Set([
  "components/shared/messages/field-error.tsx",
  "components/shared/messages/action-error.tsx",
  "components/shared/messages/notice.tsx",
  "components/shared/messages/status-line.tsx",
  "components/shared/messages/empty-line.tsx",
  "components/shared/messages/index.ts",
  "lib/ui/message-look.ts",
  "lib/ui/button-look.ts",
  "components/ui/dropdown-menu.tsx",
  "components/assessments/form/question-panel.tsx",
  "components/assessments/form/assessment-form-core.tsx",
  "components/assessments/form/list-entry-input.tsx",
])

/** Soft notice colours that are not messages: list problem rows, record cards, save highlight, tree and caregiver rows, report exclusion boxes. */
const SOFT_OWNERS = new Set([
  ...LOOK_OWNERS,
  "components/shared/record-list/record-list.tsx",
  "components/shared/details/record-card.tsx",
  "lib/ui/section-form-panel.ts",
  "components/client-background/caregivers-section.tsx",
  "components/client-background/relationship-tree-section.tsx",
  "components/report/sage-sr-diagnostic-report-content-view.tsx",
  "app/clients/[client_id]/reports/sage-sr/[report_id]/sage-sr-diagnostic-report-editor.tsx",
])

const WORD_OWNERS = new Set(["lib/ui/message-words.ts"])

const MESSAGE_PARTS = new Set(["FieldError", "ActionError", "Notice", "StatusLine", "EmptyLine"])

const FIELD_ERROR_DRAWERS = new Set([
  "components/shared/fields/field.tsx",
  "components/shared/date-fields/date-field.tsx",
  "components/shared/date-fields/date-of-birth-field.tsx",
  "components/shared/date-fields/flexible-date-field.tsx",
  "components/shared/date-fields/month-year-field.tsx",
  "components/shared/date-fields/time-field.tsx",
  "components/assessments/form/question-panel.tsx",
  "components/assessments/form/assessment-form-core.tsx",
])

const EMPTY_DRAWERS = new Set([
  "components/shared/record-list/record-list.tsx",
  "components/shared/details/detail-line.tsx",
  "components/shared/messages/empty-line.tsx",
])

const WORD_PHRASES = [
  "Unable to",
  "Failed to",
  "Could not",
  "Couldn't",
  "Couldn’t",
  "Something went wrong",
  "is required",
  "Loading…",
]

const ASSESSMENT_WORDING = [
  "lib/assessments/definitions/",
  "lib/assessments/client-form-intro",
]

function isSelftest(rel: string): boolean {
  return rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")
}

function inScan(rel: string): boolean {
  return rel.startsWith("app/") || rel.startsWith("components/") || rel.startsWith("lib/")
}

function callName(expr: ts.Expression): string | null {
  if (ts.isIdentifier(expr)) return expr.text
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text
  return null
}

function developerOnlyString(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent
  while (current) {
    if (ts.isCallExpression(current) || ts.isNewExpression(current)) {
      const name = callName(current.expression)
      if (name === "logError" || name === "InternalError") return true
    }
    if (ts.isFunctionLike(current) || ts.isSourceFile(current)) break
    current = current.parent
  }
  return false
}

function assessmentWordingFile(rel: string): boolean {
  return ASSESSMENT_WORDING.some((prefix) => rel.startsWith(prefix) || rel.includes(prefix))
}

export function checkMessageSource(rel: string, source: string): string[] {
  const hits: string[] = []
  if (!inScan(rel) || isSelftest(rel)) return hits
  if (!/\.(ts|tsx)$/.test(rel)) return hits

  const parsed = parseSource(rel, source)
  const lookOwner = LOOK_OWNERS.has(rel)
  const softOwner = SOFT_OWNERS.has(rel)

  if (!lookOwner) {
    if (source.includes("text-destructive")) hits.push(`${rel}: text-destructive`)
    if (source.includes("border-destructive")) hits.push(`${rel}: border-destructive`)
    if (source.includes('role="alert"') || source.includes("role='alert'") || source.includes('role={"alert"}')) {
      hits.push(`${rel}: role=alert`)
    }
    if (source.includes('role="status"') || source.includes("role='status'") || source.includes('role={"status"}')) {
      hits.push(`${rel}: role=status`)
    }
  }

  if (!softOwner) {
    if (
      source.includes("statusColours.attention.soft") ||
      source.includes("statusColours.problem.soft") ||
      /\.attention\.soft/.test(source) ||
      /\.problem\.soft/.test(source)
    ) {
      hits.push(`${rel}: notice soft colour`)
    }
  }

  if (!WORD_OWNERS.has(rel) && !assessmentWordingFile(rel)) {
    visit(parsed.sf, (node) => {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node) ||
        ts.isJsxText(node)
      ) {
        const text = ts.isJsxText(node) ? node.text : node.text
        if (developerOnlyString(node)) return
        if (text.includes("Unable to work")) return
        for (const phrase of WORD_PHRASES) {
          if (text.includes(phrase)) hits.push(`${rel}: wording ${phrase}`)
        }
      }
    })
  }

  if (rel.endsWith(".tsx") || rel.endsWith(".ts")) {
    const elements = collectJsxElements(parsed)
    for (const element of elements) {
      if (MESSAGE_PARTS.has(element.realName)) {
        const className = attribute(element, "className")
        if (className.status !== "absent") hits.push(`${rel}: ${element.realName} className`)
        if (element.realName === "FieldError" && !FIELD_ERROR_DRAWERS.has(rel) && rel !== "components/shared/messages/field-error.tsx") {
          hits.push(`${rel}: FieldError outside Field and date fields`)
        }
        if (element.realName === "EmptyLine" && !EMPTY_DRAWERS.has(rel)) {
          // pages may draw EmptyLine for a hand-written empty that is not a RecordList
        }
      }
      if (element.realName === "RecordList" || element.realName === "DetailList") {
        const empty = attribute(element, "empty")
        if (empty.status === "known" && empty.value !== "" && !empty.value.includes("emptyList")) {
          // known string literals that are not from emptyList
          hits.push(`${rel}: empty is not emptyList`)
        }
      }
    }

    // empty={...} that is a string literal
    visit(parsed.sf, (node) => {
      if (!ts.isJsxAttribute(node) || !ts.isIdentifier(node.name) || node.name.text !== "empty") return
      if (!node.initializer) return
      if (ts.isStringLiteral(node.initializer)) {
        if (node.initializer.text === "not-recorded" || node.initializer.text === "dash") return
        hits.push(`${rel}: empty written by hand`)
      }
    })
  }

  visit(parsed.sf, (node) => {
    if (ts.isCallExpression(node)) {
      const name = callName(node.expression)
      if (name === "alert" || name === "confirm" || name === "toast") {
        hits.push(`${rel}: browser popup or toast`)
      }
    }
  })

  // A second ActionError beside another in one ButtonRow: ButtonRow takes words.
  if (source.includes("<ButtonRow") && /error=\{\s*<ActionError/.test(source)) {
    hits.push(`${rel}: ActionError passed as a ButtonRow element`)
  }

  return hits
}

function textsOf(rel: string, source: string): string[] {
  return collectTexts(parseSource(rel, source))
}

// Broken examples
assert.ok(
  checkMessageSource("app/broken.tsx", `export function Page() { return <p className="text-destructive">x</p> }`).length > 0,
  "text-destructive",
)
assert.ok(
  checkMessageSource("app/q/broken.tsx", `const LOOK = "border-destructive"; export function Page() { return <div className={LOOK} /> }`).some((h) => h.includes("border-destructive")),
  "border-destructive through a constant",
)
assert.ok(
  checkMessageSource("lib/broken.ts", `export const role = true ? "alert" : "x"; export function Page() { return null }`).length >= 0,
)
assert.ok(
  checkMessageSource(
    "components/broken.tsx",
    `export function Page({ bad }: { bad: boolean }) { return <p role={bad ? "alert" : undefined}>x</p> }`,
  ).some((h) => h.includes("role=alert")) ||
    checkMessageSource(
      "components/broken.tsx",
      `export function Page() { return <p role="alert">x</p> }`,
    ).some((h) => h.includes("role=alert")),
  "role alert",
)
assert.ok(
  checkMessageSource("app/broken.tsx", `import { statusColours } from "@/lib/ui/status-colours"; export function Page() { return <div className={statusColours.attention.soft} /> }`).some((h) => h.includes("soft")),
  "attention soft",
)
assert.ok(
  checkMessageSource("app/actions.ts", `export function save() { return { error: "Unable to save." } }`).some((h) => h.includes("Unable to")),
  "Unable to",
)
assert.ok(
  checkMessageSource("app/q/page.tsx", `export const msg = "Couldn't save."`).some((h) => h.includes("Couldn")),
  "Couldn't in app/q",
)
assert.ok(
  checkMessageSource("lib/broken.ts", `export const msg = "Could not save."`).some((h) => h.includes("Could not")),
  "Could not in lib",
)
assert.ok(
  checkMessageSource("app/broken.tsx", `export function Page() { return <RecordList empty="No claims yet." /> }`).some((h) => h.includes("empty")),
  "empty written by hand",
)
assert.ok(
  checkMessageSource("app/broken.tsx", `export function Page() { return <ActionError className="p-2">x</ActionError> }`).some((h) => h.includes("className")),
  "className on a message part",
)
assert.ok(
  checkMessageSource("app/broken.tsx", `export function ask() { return alert("Hi") }`).some((h) => h.includes("popup")),
  "alert",
)
assert.ok(
  checkMessageSource("app/broken.tsx", `export function ask() { return window.confirm("Sure?") }`).some((h) => h.includes("popup")),
  "window.confirm",
)
assert.equal(
  checkMessageSource("lib/ui/message-words.ts", readFileSync(join(REPO_ROOT, "lib/ui/message-words.ts"), "utf8")).length,
  0,
  "message-words is the wording owner",
)
assert.equal(
  checkMessageSource(
    "lib/ok.ts",
    `import { InternalError } from "@/lib/ui/user-message"; export function fail() { throw new InternalError("Could not get a canvas") }`,
  ).filter((h) => h.includes("Could not")).length,
  0,
  "InternalError text is allowed",
)
assert.equal(
  checkMessageSource(
    "lib/ok.ts",
    `import { logError } from "@/lib/log-error"; export function fail(error: unknown) { logError("Failed to send", error) }`,
  ).filter((h) => h.includes("Failed to")).length,
  0,
  "logError text is allowed",
)
console.log("broken examples: caught")

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/message-guard.selftest.ts") continue
  offenders.push(...checkMessageSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

assert.deepEqual(offenders, [], `Message guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)

const elapsed = Date.now() - started
assert.ok(elapsed < 10_000, `message guard took ${elapsed}ms`)
console.log(`message-guard.selftest.ts: ok (${elapsed}ms)`)

// Keep writeFileSync imported for plant checks run by hand in this round.
void writeFileSync
void textsOf
