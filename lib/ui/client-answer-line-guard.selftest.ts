/**
 * Guard (IV-3, MD.1.2): one client-answer box, one wording place, one section rows list.
 * Reads source with the TypeScript parser. No page exceptions.
 * The guard file itself is not a page; its broken examples are strings passed to the checks.
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import ts from "typescript"

const REPO_ROOT = join(import.meta.dirname, "../..")
const SHARED_BOX = "components/client-background/client-answer-line.tsx"
const WORD_PLACE = "lib/client-background/client-answer-colour.ts"
const ROWS_LIST = "components/client-background/interview-section-rows-list.tsx"
const GUARD = "lib/ui/client-answer-line-guard.selftest.ts"

const CLIENT_BUTTONS = new Set([
  "clientUseButtonClass",
  "clientEntryActionButtonClass",
  "clientSuggestionRowClass",
  "clientAnswerOutlineClass",
])

const CARD_USERS = [
  "RecordCard",
  "RecordCardList",
  "TreatingProfessionals",
  "EmergencyContacts",
  "ClientAnswerLine",
  "InterviewSectionRowsList",
]

const WORDS = ["Client: ", "Client skipped", "Client: in person"]

function scriptKind(fileName: string): ts.ScriptKind {
  return fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
}

function parse(fileName: string, source: string): ts.SourceFile {
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, scriptKind(fileName))
}

function inGuardedFolder(rel: string): boolean {
  return rel.startsWith("components/client-background/") || rel.startsWith("lib/client-background/")
}

function textOf(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isJsxText(node)) return node.text
  if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
    return node.text
  }
  return null
}

/** Checks for files in the client-background folders. */
export function checkClientBackgroundSource(rel: string, source: string): string[] {
  if (!inGuardedFolder(rel)) return []
  const sf = parse(rel, source)
  const hits: string[] = []
  const sharedBox = rel === SHARED_BOX
  const wordPlace = rel === WORD_PLACE
  const rowsList = rel === ROWS_LIST

  const visit = (node: ts.Node) => {
    if (!sharedBox && ts.isElementAccessExpression(node)) {
      if (ts.isIdentifier(node.expression) && node.expression.text === "statusColours") {
        hits.push(`${rel}: statusColours lookup is not a fixed name`)
      }
    }
    if (!sharedBox && ts.isPropertyAccessExpression(node)) {
      if (
        ts.isIdentifier(node.expression) &&
        node.expression.text === "statusColours" &&
        (node.name.text === "client" || node.name.text === "done")
      ) {
        hits.push(`${rel}: statusColours.${node.name.text}`)
      }
    }
    if (!sharedBox && ts.isIdentifier(node) && CLIENT_BUTTONS.has(node.text)) {
      hits.push(`${rel}: client button class ${node.text}`)
    }
    if (!wordPlace) {
      const text = textOf(node)
      if (text) {
        for (const words of WORDS) {
          if (text.includes(words)) hits.push(`${rel}: "${words}" outside the one place`)
        }
      }
    }
    if (
      (ts.isPropertySignature(node) ||
        ts.isPropertyDeclaration(node) ||
        ts.isParameter(node) ||
        ts.isPropertyAssignment(node)) &&
      node.name &&
      ts.isIdentifier(node.name) &&
      node.name.text === "tone"
    ) {
      hits.push(`${rel}: colour property ${node.name.text} on a client line`)
    }
    if (
      ts.isTypeAliasDeclaration(node) &&
      (node.name.text === "YnLineTone" || node.name.text === "HistoryEntryTone")
    ) {
      hits.push(`${rel}: colour type ${node.name.text}`)
    }
    if (
      ts.isJsxAttribute(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "tone" &&
      ts.isJsxOpeningLikeElement(node.parent.parent) 
    ) {
      const tag = node.parent.parent.tagName
      const tagName = ts.isIdentifier(tag) ? tag.text : ""
      if (
        tagName === "ClientAnswerLine" ||
        tagName === "ClientAnswerBox" ||
        tagName === "InterviewYnLine" ||
        tagName === "InterviewRelationshipLine" ||
        tagName === "InterviewRelationshipStatusLine" ||
        tagName === "InterviewRelationshipComparisonLine"
      ) {
        hits.push(`${rel}: colour prop tone on a client line`)
      }
    }
    const text = textOf(node)
    if (text && !rowsList && (text.includes("divide-y") || /\bborder-t\b/.test(text))) {
      if (source.includes("InterviewSectionRowView") || source.includes("InterviewSectionRowsList")) {
        hits.push(`${rel}: divide-y or border-t on section rows outside the shared list`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return [...new Set(hits)]
}

/** Whole app: a file that uses the named parts contains no divide-y. */
export function checkWholeAppDivideY(rel: string, source: string): string[] {
  const sf = parse(rel, source)
  let usesNamed = false
  let hasDivide = false
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node) && CARD_USERS.includes(node.text)) usesNamed = true
    const text = textOf(node)
    if (text && text.includes("divide-y")) hasDivide = true
    ts.forEachChild(node, visit)
  }
  visit(sf)
  if (usesNamed && hasDivide) return [`${rel}: divide-y in a file that uses cards or client lines`]
  return []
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
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(full)
  }
  return out
}

const brokenDynamic = `
import { statusColours } from "@/lib/ui/status-colours"
export function Line({ item }: { item: { decided: boolean } }) {
  return <div className={statusColours[item.decided ? "done" : "client"].soft} />
}
`
const brokenHandLine = `
import { ClientAnswerLine } from "@/components/client-background/client-answer-line"
export function Line() {
  return (
    <>
      <ClientAnswerLine state="waiting" text="shared" />
      <p>{"Client: Sam"}</p>
    </>
  )
}
`
const brokenRowsDivide = `
import { InterviewSectionRowView } from "@/components/client-background/interview-section-row"
export function Section() {
  return <div className="divide-y"><InterviewSectionRowView row={row} /></div>
}
`
const brokenCardsDivide = `
import { RecordCard } from "@/components/shared/details/record-card"
export function Section() {
  return <div className="divide-y"><RecordCard name="Sam" /></div>
}
`
const brokenDone = `
import { statusColours } from "@/lib/ui/status-colours"
export const cls = statusColours.done.soft
`
const brokenTone = `
export type Line = { tone: "client" | "done" }
`
const correct = `
import { ClientAnswerLine } from "@/components/client-background/client-answer-line"
import { clientAnswerText } from "@/lib/client-background/client-answer-colour"
export function Line() {
  return <ClientAnswerLine state="waiting" text={clientAnswerText("Sam")} />
}
`

const fake = "components/client-background/broken-example.tsx"
const dynamicHits = checkClientBackgroundSource(fake, brokenDynamic)
const handLineHits = checkClientBackgroundSource(fake, brokenHandLine)
const rowsDivideHits = checkClientBackgroundSource(fake, brokenRowsDivide)
const cardsDivideHits = checkWholeAppDivideY("components/example.tsx", brokenCardsDivide)
console.log("broken dynamic lookup:", dynamicHits.join(" | "))
console.log("broken hand-made Client line:", handLineHits.join(" | "))
console.log("broken section rows in divide-y:", rowsDivideHits.join(" | "))
console.log("broken cards in divide-y:", cardsDivideHits.join(" | "))
assert.ok(
  dynamicHits.some((hit) => hit.includes("not a fixed name")),
  "dynamic statusColours lookup must be reported"
)
assert.ok(
  handLineHits.some((hit) => hit.includes('"Client: "')),
  "hand-made Client line must be reported even when the file also uses the shared line"
)
assert.ok(
  rowsDivideHits.some((hit) => hit.includes("divide-y")),
  "section rows inside divide-y must be reported"
)
assert.ok(
  cardsDivideHits.some((hit) => hit.includes("divide-y")),
  "cards inside divide-y must be reported"
)
assert.ok(
  checkClientBackgroundSource(fake, brokenDone).some((hit) => hit.includes("statusColours.done")),
  "statusColours.done outside the shared box must be reported"
)
assert.ok(
  checkClientBackgroundSource(fake, brokenTone).some((hit) => hit.includes("colour property")),
  "a colour property on a client line must be reported"
)
assert.deepEqual(checkClientBackgroundSource(fake, correct), [], "a correct example must pass")
assert.deepEqual(
  checkWholeAppDivideY("components/example.tsx", correct),
  [],
  "a correct example must pass the whole-app divide-y check"
)

const files = [
  ...walk(join(REPO_ROOT, "app")),
  ...walk(join(REPO_ROOT, "components")),
  ...walk(join(REPO_ROOT, "lib")),
]

const offenders: string[] = []
for (const file of files) {
  const rel = relative(REPO_ROOT, file).replaceAll("\\", "/")
  if (rel === GUARD) continue
  const source = readFileSync(file, "utf8")
  offenders.push(...checkClientBackgroundSource(rel, source))
  offenders.push(...checkWholeAppDivideY(rel, source))
}

assert.deepEqual(offenders, [], `client answer guard failed:\n${offenders.join("\n")}`)
console.log("client-answer-line-guard.selftest.ts: ok")
