/**
 * Guard (IV-3, MD.1.2): one client-answer box, one wording place, one section rows list.
 * Reads source with the TypeScript parser. No page exceptions.
 * The guard file itself is not a page; its broken examples are strings passed to the checks.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectImports,
  collectJsxVisibleText,
  collectTexts,
  parseSource,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"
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
  const parsed = parseSource(rel, source)
  const sf = parsed.sf
  const hits: string[] = []
  const sharedBox = rel === SHARED_BOX
  const wordPlace = rel === WORD_PLACE
  const rowsList = rel === ROWS_LIST
  const colourLocals = new Set(
    collectImports(parsed)
      .filter((binding) => binding.imported === "statusColours" || binding.local === "statusColours")
      .map((binding) => binding.local)
  )
  if (colourLocals.size === 0) colourLocals.add("statusColours")

  const visit = (node: ts.Node) => {
    if (!sharedBox && ts.isElementAccessExpression(node)) {
      if (ts.isIdentifier(node.expression) && colourLocals.has(node.expression.text)) {
        hits.push(`${rel}: statusColours lookup is not a fixed name`)
      }
    }
    if (!sharedBox && ts.isPropertyAccessExpression(node)) {
      if (
        ts.isIdentifier(node.expression) &&
        colourLocals.has(node.expression.text) &&
        (node.name.text === "client" || node.name.text === "done")
      ) {
        hits.push(`${rel}: statusColours.${node.name.text}`)
      }
    }
    if (
      !sharedBox &&
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isIdentifier(node.initializer) &&
      colourLocals.has(node.initializer.text) &&
      ts.isObjectBindingPattern(node.name)
    ) {
      for (const element of node.name.elements) {
        const name = element.propertyName && ts.isIdentifier(element.propertyName)
          ? element.propertyName.text
          : ts.isIdentifier(element.name)
            ? element.name.text
            : ""
        if (name === "client" || name === "done") {
          hits.push(`${rel}: statusColours.${name}`)
        }
      }
    }
    if (!sharedBox && ts.isIdentifier(node) && CLIENT_BUTTONS.has(node.text)) {
      hits.push(`${rel}: client button class ${node.text}`)
    }
    if (
      !sharedBox &&
      !rel.endsWith(".selftest.ts") &&
      ts.isIdentifier(node) &&
      node.text === "doneChipClass"
    ) {
      hits.push(`${rel}: green class under another name`)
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
  if (!wordPlace) {
    for (const text of collectJsxVisibleText(parsed)) {
      for (const words of WORDS) {
        if (text.includes(words)) hits.push(`${rel}: "${words}" outside the one place`)
      }
    }
    if (collectJsxVisibleText(parsed).some((text) => /Client:\s/.test(text) || text.includes("Client:"))) {
      if (collectJsxVisibleText(parsed).some((text) => text.includes("Client:"))) {
        hits.push(`${rel}: "Client:" outside the one place`)
      }
    }
  }
  void collectTexts
  return [...new Set(hits)]
}

/** Whole app: a file that uses the named parts contains no divide-y. */
export function checkWholeAppDivideY(rel: string, source: string): string[] {
  const sf = parseSource(rel, source).sf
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
const brokenAlias = `
import { statusColours as sc } from "@/lib/ui/status-colours"
export const cls = sc.client.soft
`
const brokenDestructure = `
import { statusColours } from "@/lib/ui/status-colours"
const { client } = statusColours
export const cls = client.soft
`
const brokenDoneChip = `
import { doneChipClass } from "@/lib/ui/status-colours"
export const cls = doneChipClass
`
const brokenClientSpace = `
export function Line() {
  return <p>Client:{" "}Sam</p>
}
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
assert.ok(
  checkClientBackgroundSource(fake, brokenAlias).some((hit) => hit.includes("statusColours.client")),
  "statusColours imported under another name must be reported"
)
assert.ok(
  checkClientBackgroundSource(fake, brokenDestructure).some((hit) => hit.includes("statusColours.client")),
  "destructured statusColours.client must be reported"
)
assert.ok(
  checkClientBackgroundSource(fake, brokenDoneChip).some((hit) => hit.includes("green class")),
  "a green class under another name must be reported"
)
assert.ok(
  checkClientBackgroundSource(fake, brokenClientSpace).some((hit) => hit.includes("Client:")),
  "Client: with the space in braces must be reported"
)
console.log("broken statusColours alias:", checkClientBackgroundSource(fake, brokenAlias).join(" | "))
console.log("broken statusColours destructure:", checkClientBackgroundSource(fake, brokenDestructure).join(" | "))
console.log("broken doneChipClass:", checkClientBackgroundSource(fake, brokenDoneChip).join(" | "))
console.log("broken Client space in braces:", checkClientBackgroundSource(fake, brokenClientSpace).join(" | "))
assert.deepEqual(checkClientBackgroundSource(fake, correct), [], "a correct example must pass")
assert.deepEqual(
  checkWholeAppDivideY("components/example.tsx", correct),
  [],
  "a correct example must pass the whole-app divide-y check"
)

const files = walkRepoFiles(["app", "components", "lib"])

const offenders: string[] = []
for (const rel of files) {
  if (rel === GUARD) continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  offenders.push(...checkClientBackgroundSource(rel, source))
  offenders.push(...checkWholeAppDivideY(rel, source))
}

assert.deepEqual(offenders, [], `client answer guard failed:\n${offenders.join("\n")}`)
console.log("client-answer-line-guard.selftest.ts: ok")
