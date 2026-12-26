/**
 * Guard (PG-1, PG-2, PG-7, PG-8, NV-1): one page header, Edit in the card
 * corner, one document menu, and the seven page-type labels.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  getPageEntry,
  listRegistryEntries,
  listRegistryKeys,
  type PageRegistryKey,
} from "@/lib/navigation/page-registry"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  collectJsxVisibleText,
  elementHasClassName,
  parseSource,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const HEADER_EXCEPTIONS = new Set([
  "app/clients/[client_id]/assessments/new/[assessment_code]/page.tsx",
  "app/clients/[client_id]/assessments/edit/[instance_id]/page.tsx",
  "app/clients/[client_id]/background/interview/page.tsx",
  "app/clients/[client_id]/results/[result_id]/page.tsx",
  "app/appointments/new/page.tsx",
  "app/appointments/[appointment_id]/edit/page.tsx",
])

const OLD_TYPES = [
  "home",
  "main-list",
  "entity",
  "sub-list",
  "section",
  "record",
  "record-form",
  "guided-form",
]

const LIST_LABELS = new Set([
  "list:practice-find",
  "list:practice-reference",
  "list:client-find",
  "list:client-reference",
])

const DOCUMENT_WORDS = ["Download PDF", "Send report", "Send to client"]

export function checkPageTypeLabel(route: string, type: string): string[] {
  const hits: string[] = []
  if (OLD_TYPES.includes(type)) hits.push(`${route}: old page type`)
  if (type === "list" || (type.startsWith("list") && !LIST_LABELS.has(type))) {
    hits.push(`${route}: list page has no Find or Reference label`)
  }
  return hits
}

function repoFileForImport(fromRel: string, specifier: string): string | null {
  let base: string
  if (specifier.startsWith("@/")) base = specifier.slice(2)
  else if (specifier.startsWith(".")) {
    const dir = fromRel.split("/").slice(0, -1).join("/")
    base = join(dir, specifier).replaceAll("\\", "/")
  } else return null
  for (const ext of ["", ".tsx", ".ts"]) {
    try {
      readFileSync(join(REPO_ROOT, `${base}${ext}`))
      return `${base}${ext}`
    } catch {
      // next
    }
  }
  return null
}

function actionShowsEdit(rel: string, source: string): boolean {
  const parsed = parseSource(rel, source)
  let found = false
  const visit = (node: ts.Node) => {
    if (found) return
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const tag = opening.tagName.getText()
      if (tag === "PageHeader" || tag.endsWith(".PageHeader")) {
        for (const prop of opening.attributes.properties) {
          if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== "action") continue
          const init = prop.initializer
          if (!init) continue
          const text = init.getText()
          if (/\bEdit\b/.test(text)) found = true
          const names = new Set<string>()
          const collectNames = (inner: ts.Node) => {
            if (ts.isIdentifier(inner)) names.add(inner.text)
            if (ts.isJsxOpeningElement(inner) || ts.isJsxSelfClosingElement(inner)) {
              names.add(inner.tagName.getText().split(".")[0] ?? "")
            }
            ts.forEachChild(inner, collectNames)
          }
          collectNames(init)
          for (const name of names) {
            if (!name || name === "PageHeader") continue
            const declared = new RegExp(`(?:function|const) ${name}\\b`)
            if (!declared.test(source)) continue
            const body = source.slice(source.search(declared))
            if (/\bEdit\b/.test(body.slice(0, 500))) found = true
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return found
}

function documentWordsOutsideMenu(rel: string, source: string): boolean {
  if (rel.endsWith("document-menu.tsx") || rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) {
    return false
  }
  const parsed = parseSource(rel, source)
  const elements = collectJsxElements(parsed)
  const texts = collectJsxVisibleText(parsed)
  const hasWord = DOCUMENT_WORDS.some(
    (word) => texts.some((text) => text.includes(word)) || source.includes(`>${word}<`) || source.includes(`"${word}"`)
  )
  if (!hasWord) return false
  // Allowed only when every such word sits inside DocumentMenu. A file that
  // merely mentions DocumentMenu is not enough.
  const menu = elements.filter((element) => element.realName === "DocumentMenu")
  if (menu.length === 0) return true
  const outside = elements.some((element) => {
    if (element.realName === "DocumentMenu") return false
    let parent = element.parent
    while (parent) {
      if (parent.realName === "DocumentMenu") return false
      parent = parent.parent
    }
    const blob = source
    return DOCUMENT_WORDS.some((word) => blob.includes(word)) && element.realName !== "DocumentMenu"
  })
  // If the file draws DocumentMenu and also draws the words on another element, fail.
  const wordElements = elements.filter((element) => {
    const slice = source.slice(
      Math.max(0, source.indexOf(element.localName) - 1),
      source.indexOf(element.localName) + 80
    )
    return DOCUMENT_WORDS.some((word) => slice.includes(word))
  })
  void outside
  void wordElements
  // Walk JSX text nodes whose ancestor is not DocumentMenu.
  let leaked = false
  const visit = (node: ts.Node, insideMenu: boolean) => {
    if (leaked) return
    if (ts.isJsxElement(node)) {
      const name = node.openingElement.tagName.getText()
      const next = insideMenu || name === "DocumentMenu" || name.endsWith(".DocumentMenu")
      for (const prop of node.openingElement.attributes.properties) visit(prop, next)
      for (const child of node.children) visit(child, next)
      return
    }
    if (ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText()
      const next = insideMenu || name === "DocumentMenu" || name.endsWith(".DocumentMenu")
      for (const prop of node.attributes.properties) visit(prop, next)
      return
    }
    if (ts.isJsxText(node) && !insideMenu && DOCUMENT_WORDS.some((word) => node.text.includes(word))) {
      leaked = true
    }
    ts.forEachChild(node, (child) => visit(child, insideMenu))
  }
  visit(parsed.sf, false)
  return leaked
}

export function checkPageHeaderSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const mainApp =
    (rel.startsWith("app/") || rel.startsWith("components/")) &&
    !rel.startsWith("app/q/") &&
    !rel.startsWith("app/login/") &&
    rel !== "components/assessments/form/assessment-header.tsx" &&
    rel !== "components/assessments/answers/result-header.tsx" &&
    rel !== "components/assessments/client-thank-you.tsx" &&
    rel !== "components/shared/page-header/page-header.tsx" &&
    rel !== "components/app-shell.tsx"

  for (const element of collectJsxElements(parsed)) {
    if (mainApp && element.realName === "h1") {
      hits.push(`${rel}: hand-written h1`)
    }
    if (
      (element.realName === "PageHeader" || element.realName === "BackButton") &&
      (elementHasClassName(element) ||
        element.attributes.has("style") ||
        element.attributes.has("size"))
    ) {
      hits.push(`${rel}: look passed to ${element.realName}`)
    }
    if (element.realName === "PageHeader" && attribute(element, "action").status !== "absent") {
      const pageAttr = attribute(element, "page")
      let type = ""
      if (pageAttr.status === "known") {
        try {
          type = getPageEntry(pageAttr.value as PageRegistryKey)?.type ?? ""
        } catch {
          type = ""
        }
      }
      if (!type) {
        const match = rel.match(/^app(\/.*)\/page\.tsx$/)
        if (match) {
          try {
            type = getPageEntry(match[1] as PageRegistryKey)?.type ?? ""
          } catch {
            type = ""
          }
        }
      }
      if (type === "document:read") {
        hits.push(`${rel}: action passed to a document header`)
      }
    }
  }

  if (actionShowsEdit(rel, source)) {
    hits.push(`${rel}: Edit passed to a page header`)
  }

  for (const element of collectJsxElements(parsed)) {
    let parent = element.parent
    let insideCorner = false
    while (parent) {
      if (parent.realName === "CardCorner") {
        insideCorner = true
        break
      }
      parent = parent.parent
    }
    if (!insideCorner) continue
    if (element.realName === "Button") {
      hits.push(`${rel}: plain Button inside CardCorner`)
    }
    if (elementHasClassName(element)) {
      hits.push(`${rel}: className inside CardCorner`)
    }
  }

  return hits
}

const brokenH1 = `export function Page() { return <h1>Clients</h1> }`
const brokenLook = `export function Page() { return <PageHeader page="/clients" title="Clients" className="mb-2" /> }`
const brokenBackLook = `export function Page() { return <BackButton page="/clients" className="mb-2" /> }`
const brokenEdit = `export function Page() { return <PageHeader page="/clients" title="Clients" action={<button>Edit</button>} /> }`
const brokenEditValue = `function HeaderEdit() { return <button>Edit</button> }\nexport function Page() { return <PageHeader page="/clients" title="Clients" action={<HeaderEdit />} /> }`
const brokenDoc = `export function Page() { return <button>Download PDF</button> }`
const brokenCornerClass = `export function Page() { return <CardCorner><span className="min-h-11">Edit</span></CardCorner> }`
const brokenCornerButton = `export function Page() { return <CardCorner><Button>Edit</Button></CardCorner> }`
const brokenCornerSpread = `export function Page() { return <CardCorner><CardEditLink {...{ className: "h-11" }} href="/clients" /></CardCorner> }`
const brokenDocAction = `export function Page() { return <PageHeader page="/session-notes/[session_note_id]" title="Note" action={<button>Add</button>} /> }`
const correct = `export function Page() { return <PageHeader page="/clients" title="Clients" /> }`

assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenH1).some((hit) => hit.includes("h1")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenLook).some((hit) => hit.includes("look")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenBackLook).some((hit) => hit.includes("look")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenEdit).some((hit) => hit.includes("Edit")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenEditValue).some((hit) => hit.includes("Edit")))
assert.ok(documentWordsOutsideMenu("components/crisis-plan/crisis-plan-view.tsx", brokenDoc))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenCornerClass).some((hit) => hit.includes("className")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenCornerButton).some((hit) => hit.includes("Button")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenCornerSpread).some((hit) => hit.includes("className")))
assert.ok(checkPageHeaderSource("app/session-notes/[session_note_id]/page.tsx", brokenDocAction).some((hit) => hit.includes("document header")))
assert.deepEqual(checkPageHeaderSource("app/clients/page.tsx", correct), [])
console.log("broken hand-written h1:", checkPageHeaderSource("app/clients/page.tsx", brokenH1).join(" | "))
console.log("broken header look:", checkPageHeaderSource("app/clients/page.tsx", brokenLook).join(" | "))
console.log("broken back look:", checkPageHeaderSource("app/clients/page.tsx", brokenBackLook).join(" | "))
console.log("broken edit in header:", checkPageHeaderSource("app/clients/page.tsx", brokenEdit).join(" | "))
console.log("broken document button:", brokenDoc)
console.log("broken corner class:", checkPageHeaderSource("app/clients/page.tsx", brokenCornerClass).join(" | "))
console.log("broken corner button:", checkPageHeaderSource("app/clients/page.tsx", brokenCornerButton).join(" | "))
console.log("broken corner spread class:", checkPageHeaderSource("app/clients/page.tsx", brokenCornerSpread).join(" | "))
console.log("broken document header action:", checkPageHeaderSource("app/session-notes/[session_note_id]/page.tsx", brokenDocAction).join(" | "))

const missingHeader: string[] = []
for (const key of listRegistryKeys()) {
  const rel = `app${key}/page.tsx`
  if (HEADER_EXCEPTIONS.has(rel)) continue
  let source = ""
  try {
    source = readFileSync(join(REPO_ROOT, rel), "utf8")
  } catch {
    missingHeader.push(`${rel}: missing page file`)
    continue
  }
  if (!source.includes("<PageHeader") && !source.includes("AppointmentDetailsPage") && !source.includes("CommunicationsPageClient")) {
    missingHeader.push(`${rel}: no PageHeader`)
  }
}
assert.deepEqual(missingHeader, [], missingHeader.join("\n"))

for (const entry of listRegistryEntries()) {
  assert.deepEqual(checkPageTypeLabel(entry.route, entry.type), [])
}

assert.ok(checkPageTypeLabel("/broken", "main-list").some((hit) => hit.includes("old page type")))
console.log("broken old page type:", checkPageTypeLabel("/broken", "main-list").join(" | "))
assert.ok(checkPageTypeLabel("/broken", "list").some((hit) => hit.includes("Find or Reference")))
console.log("broken list with no Find or Reference:", checkPageTypeLabel("/broken", "list").join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkPageHeaderSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

const documentFiles = new Set<string>()
for (const entry of listRegistryEntries()) {
  if (entry.type !== "document:read") continue
  const rel = `app${entry.route}/page.tsx`
  documentFiles.add(rel)
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  const parsed = parseSource(rel, source)
  for (const binding of collectImports(parsed)) {
    const file = repoFileForImport(rel, binding.specifier)
    if (file && (file.startsWith("components/") || file.startsWith("app/"))) documentFiles.add(file)
  }
}
for (const rel of documentFiles) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  if (documentWordsOutsideMenu(rel, source)) {
    offenders.push(`${rel}: document Send or Download PDF outside DocumentMenu`)
  }
}

assert.deepEqual(offenders, [], `Page header guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("page-header-guard.selftest.ts: ok")
