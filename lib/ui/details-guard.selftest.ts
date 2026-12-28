/**
 * Guard (DP): saved details use the shared templates.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  attribute,
  collectJsxElements,
  collectJsxVisibleText,
  collectTexts,
  parseSource,
  walkRepo,
  type JsxElementInfo,
} from "@/lib/ui/guard-tools"

const DETAILS = new Set([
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
])

const OLD_COMPONENTS = new Set([
  "ClientPanelField",
  "ClientPanelFields",
  "ReadOnlyField",
  "LinedValue",
  "TappableContactCard",
  "InterviewLinedRow",
  "PersonCard",
  "Facts",
])

const RESULTS_VIEW = "components/assessments/answers/answer-sections.tsx"
const TREATING_PROFESSIONALS = "components/medical-contacts/treating-professionals.tsx"
const EMERGENCY_CONTACTS = "components/emergency-contacts/emergency-contacts.tsx"

function layoutProp(element: JsxElementInfo): boolean {
  return (
    attribute(element, "className").status !== "absent" ||
    attribute(element, "style").status !== "absent" ||
    attribute(element, "width").status !== "absent"
  )
}

export function checkDetailsSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.startsWith("components/shared/details/")) return []
  if (rel === "lib/ui/details-guard.selftest.ts") return []
  if (rel.startsWith("docs/") || rel.startsWith("db/")) return []

  const parsed = parseSource(rel, source)
  const elements = collectJsxElements(parsed)
  const texts = [...collectTexts(parsed), ...collectJsxVisibleText(parsed)]
  const hits: string[] = []
  const inPageOrComponent = rel.startsWith("app/") || rel.startsWith("components/")

  if (inPageOrComponent && elements.some((element) => element.realName === "dt" || element.realName === "dd")) {
    hits.push(`${rel}: <dt> or <dd> outside components/shared/details/`)
  }
  if (
    inPageOrComponent &&
    texts.some((text) => text.includes("Not recorded") || text.includes("None recorded"))
  ) {
    hits.push(`${rel}: hand-written empty wording`)
  }
  if (inPageOrComponent && rel.endsWith("-view.tsx") && collectTexts(parsed).some((text) => text.includes("list-inside"))) {
    hits.push(`${rel}: list-inside in a view`)
  }
  if (inPageOrComponent && elements.some((element) => OLD_COMPONENTS.has(element.realName))) {
    hits.push(`${rel}: old details component`)
  }
  if (
    rel !== TREATING_PROFESSIONALS &&
    (rel.startsWith("app/") || rel.startsWith("components/") || rel.startsWith("lib/")) &&
    texts.some((text) => /Main GP|Prescribing doctor|Other professional/.test(text))
  ) {
    hits.push(`${rel}: a saved person's role is written outside the shared professionals component`)
  }

  if (inPageOrComponent && elements.some((element) => element.realName === "RecordCard")) {
    // A small card outside a list would stand on its own as a page's panel,
    // with less space than the panels beside it (DP-6). Walk JSX parents.
    for (const element of elements) {
      if (element.realName !== "RecordCard") continue
      let parent = element.parent
      let inList = false
      while (parent) {
        if (parent.realName === "RecordCardList") inList = true
        parent = parent.parent
      }
      if (!inList) {
        hits.push(`${rel}: RecordCard is used outside RecordCardList`)
        break
      }
    }
  }
  if (
    rel !== EMERGENCY_CONTACTS &&
    inPageOrComponent &&
    elements.some((element) => element.realName === "RecordCard") &&
    /EmergencyContact/.test(source)
  ) {
    hits.push(`${rel}: an emergency contact card is built outside the shared emergency contacts component`)
  }
  if (inPageOrComponent) {
    for (const element of elements) {
      if (element.realName !== "SectionCard" && element.realName !== "FoldingCard") continue
      const inside = elements.filter((child) => {
        let parent = child.parent
        while (parent) {
          if (parent === element) return true
          parent = parent.parent
        }
        return false
      })
      const hasCardList = inside.some((child) =>
        ["RecordCardList", "TreatingProfessionals", "EmergencyContacts"].includes(child.realName)
      )
      const hasDetailList = inside.some((child) => child.realName === "DetailList")
      const hasStack = inside.some((child) => child.realName === "DetailStack")
      if (hasCardList && hasDetailList && !hasStack) {
        hits.push(`${rel}: a card list and a DetailList share a card without DetailStack`)
        break
      }
    }
  }

  for (const element of elements) {
    if (!DETAILS.has(element.realName)) continue
    if (element.unknownSpread) {
      hits.push(`${rel}: ${element.realName} takes a spread that could not be read`)
    }
    if (layoutProp(element)) {
      hits.push(`${rel}: ${element.realName} was given a layout or look setting`)
    }
    if (attribute(element, "wideLabel").status !== "absent" && rel !== RESULTS_VIEW) {
      hits.push(`${rel}: wideLabel outside the results view`)
    }
    if (attribute(element, "indent").status !== "absent" && rel !== RESULTS_VIEW) {
      hits.push(`${rel}: indent outside the results view`)
    }
    if (element.realName === "DetailLine") {
      const value = attribute(element, "value")
      const valueText = value.status === "known" ? value.value : ""
      // Value is usually JSX, so inspect descendants.
      const descendants = elements.filter((child) => {
        let parent = child.parent
        while (parent) {
          if (parent === element) return true
          parent = parent.parent
        }
        return false
      })
      if (descendants.some((child) => child.realName === "Button" || child.realName === "button" || child.realName === "form")) {
        hits.push(`${rel}: a button or form is in a DetailLine value`)
      }
      const statuses = descendants.filter((child) =>
        /StatusBadge$|StatusControl$/.test(child.realName) || child.realName === "StatusBadge"
      )
      if (statuses.length > 1) hits.push(`${rel}: a DetailLine value holds more than one status`)
      if (/\bflex\b|\bgrid\b|gap-|nowrap|\bw-|\bmin-w-/.test(valueText)) {
        hits.push(`${rel}: a DetailLine value sets its own layout`)
      }
      for (const child of descendants) {
        if (child.classNames.some((name) => /^(flex|grid|gap-|whitespace-nowrap|w-|min-w-)/.test(name) || name === "flex" || name === "grid")) {
          hits.push(`${rel}: a DetailLine value sets its own layout`)
        }
      }
    }
  }

  return [...new Set(hits)]
}

const brokenAlias = `
import { DetailLine as DL } from "@/components/shared/details"
export function Line() { return <DL className="w-1/2" label="Phone" value="x" /> }
`
const brokenSpread = `
import { DetailLine } from "@/components/shared/details"
export function Line() { return <DetailLine {...{ className: "w-1/2" }} label="Phone" value="x" /> }
`
const brokenEmpty = `export function Line() { return <p>{"Phone: Not recorded"}</p> }`
const brokenAlone = `
import { RecordCard } from "@/components/shared/details"
export function Details() { return <div><RecordCard name="Sam" /></div> }
`
const correct = `
import { DetailLine, DetailList } from "@/components/shared/details"
export function Line() { return <DetailList><DetailLine label="Phone" value="x" /></DetailList> }
`

assert.ok(checkDetailsSource("components/broken.tsx", brokenAlias).some((h) => h.includes("layout")))
assert.ok(checkDetailsSource("components/broken.tsx", brokenSpread).some((h) => h.includes("layout")))
assert.ok(checkDetailsSource("components/broken.tsx", brokenEmpty).some((h) => h.includes("empty wording")))
assert.ok(checkDetailsSource("components/broken.tsx", brokenAlone).some((h) => h.includes("outside RecordCardList")))
console.log("broken lone record card:", checkDetailsSource("components/broken.tsx", brokenAlone).join(" | "))
assert.deepEqual(checkDetailsSource("components/ok.tsx", correct), [])
console.log("broken DetailLine alias:", checkDetailsSource("components/broken.tsx", brokenAlias).join(" | "))
console.log("broken DetailLine spread:", checkDetailsSource("components/broken.tsx", brokenSpread).join(" | "))
console.log("broken empty wording in longer text:", checkDetailsSource("components/broken.tsx", brokenEmpty).join(" | "))

const offenders: string[] = []
for (const rel of walkRepo()) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  offenders.push(...checkDetailsSource(rel, source))
}

assert.deepEqual(offenders, [], `Details guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("details-guard.selftest.ts: ok")
