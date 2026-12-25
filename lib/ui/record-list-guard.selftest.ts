/**
 * Guard (LS-1, LS-5, LS-6): record lists use RecordList.
 * Score tables stay named by component, each with its reason.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { listRegistryEntries } from "@/lib/navigation/page-registry"
import { isListType } from "@/lib/navigation/page-types"
import { recordListDesign } from "@/lib/ui/record-list"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  elementHasClassName,
  parseSource,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

/** Score table components, the calendar, and email layout. Named by file, with the reason. */
const TABLE_EXCEPTIONS: Record<string, string> = {
  "components/ui/table.tsx": "the shared table primitive RecordList draws",
  "components/shared/record-list/record-list.tsx": "RecordList itself",
  "components/assessments/answers/assessment-result-page.tsx": "assessment score tables",
  "components/session-notes/ongoing-assessments-table.tsx": "session note ongoing assessment scores",
  "components/session-notes/risk-assessment-table.tsx": "session note risk scores",
  "components/session-notes/btp-targets-table.tsx": "session note BTP scores",
  "components/session-notes/session-note-document.tsx": "session note document tables",
  "components/report/results-table.tsx": "report score tables",
  "components/report/btp-results-table.tsx": "report BTP score tables",
  "components/report/assessment-summary-methodology-note.tsx": "report methodology table",
  "components/assessments/answers/result-summary-box.tsx": "assessment summary comparison table",
  "components/calendar/calendar-timed-grid.tsx": "calendar time grid",
  "lib/email/templates.ts": "email layout tables",
}

const LIST_PAGE_EXCEPTIONS = new Set(["app/clients/[client_id]/claims/page.tsx"])
const LOOK = ["className", "style", "size", "variant"]
const BADGES = new Set(["StatusBadge", "PsqStatusBadge", "AsqStatusBadge", "Badge", "MseStatusBadge"])

function routeForFile(rel: string): string | null {
  const match = rel.match(/^app(\/.*)\/page\.tsx$/)
  return match ? match[1]! : null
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

function pagesDrawing(rel: string, files: Map<string, string>): string[] {
  const routes: string[] = []
  for (const entry of listRegistryEntries()) {
    const page = `app${entry.route}/page.tsx`
    const seen = new Set<string>()
    const stack = [page]
    while (stack.length) {
      const current = stack.pop()!
      if (seen.has(current)) continue
      seen.add(current)
      if (current === rel) {
        routes.push(entry.route)
        break
      }
      const source = files.get(current)
      if (!source) continue
      const parsed = parseSource(current, source)
      for (const binding of collectImports(parsed)) {
        const next = repoFileForImport(current, binding.specifier)
        if (next && (next.startsWith("app/") || next.startsWith("components/"))) stack.push(next)
      }
      // Follow a page re-export.
      const reexport = source.match(/export \{ default \} from "([^"]+)"/)
      if (reexport) {
        const next = repoFileForImport(current, reexport[1]!)
        if (next) stack.push(next)
      }
    }
  }
  return routes
}

function recordListDrawsBadge(parsed: ReturnType<typeof parseSource>): boolean {
  let found = false
  const visitItems = (node: ts.Node) => {
    if (found) return
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText().split(".").pop()
      if (tag === "RecordList") {
        for (const prop of node.attributes.properties) {
          if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== "items") continue
          const init = prop.initializer
          if (!init || !ts.isJsxExpression(init) || !init.expression) continue
          const walk = (inner: ts.Node) => {
            if (found) return
            if (ts.isJsxOpeningElement(inner) || ts.isJsxSelfClosingElement(inner)) {
              const name = inner.tagName.getText().split(".").pop() ?? ""
              if (BADGES.has(name)) found = true
            }
            ts.forEachChild(inner, walk)
          }
          walk(init.expression)
        }
      }
    }
    ts.forEachChild(node, visitItems)
  }
  visitItems(parsed.sf)
  return found
}

function columnParts(rel: string, source: string): { parts: string[]; unread: boolean } {
  const parsed = parseSource(rel, source)
  const parts: string[] = []
  let unread = false
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === "columns") {
      const init = node.initializer
      if (!init || !ts.isJsxExpression(init) || !init.expression) {
        unread = true
      } else {
        let expr: ts.Expression = init.expression
        if (ts.isIdentifier(expr)) {
          const found = findConst(parsed.sf, expr.text)
          if (!found) unread = true
          else expr = found
        }
        if (ts.isArrayLiteralExpression(expr)) {
          for (const element of expr.elements) {
            if (!ts.isObjectLiteralExpression(element)) {
              unread = true
              continue
            }
            const part = element.properties.find(
              (prop) =>
                ts.isPropertyAssignment(prop) &&
                ts.isIdentifier(prop.name) &&
                prop.name.text === "part"
            )
            const init = part && ts.isPropertyAssignment(part) ? part.initializer : null
            const literal =
              init && ts.isAsExpression(init) && ts.isStringLiteral(init.expression)
                ? init.expression
                : init && ts.isStringLiteral(init)
                  ? init
                  : null
            if (!literal) unread = true
            else parts.push(literal.text)
          }
        } else {
          unread = true
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return { parts, unread }
}

function findConst(sf: ts.SourceFile, name: string): ts.Expression | null {
  let found: ts.Expression | null = null
  const visit = (node: ts.Node) => {
    if (found) return
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && node.initializer) {
      found = node.initializer
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

function reexportedTable(rel: string, source: string): boolean {
  const parsed = parseSource(rel, source)
  for (const stmt of parsed.sf.statements) {
    if (!ts.isExportDeclaration(stmt) || !stmt.exportClause || !ts.isNamedExports(stmt.exportClause)) continue
    for (const element of stmt.exportClause.elements) {
      const exported = element.propertyName?.text ?? element.name.text
      if (exported === "Table" || element.name.text === "Table") return true
    }
  }
  void rel
  return false
}

export function checkRecordListSource(
  rel: string,
  source: string,
  files?: Map<string, string>
): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const elements = collectJsxElements(parsed)

  const usesTable =
    elements.some((element) =>
      ["Table", "table", "TableRow", "TableCell", "TableHead"].includes(element.realName)
    ) ||
    collectImports(parsed).some(
      (binding) =>
        binding.specifier === "@/components/ui/table" ||
        binding.imported === "Table"
    ) ||
    reexportedTable(rel, source)
  if (usesTable && !TABLE_EXCEPTIONS[rel]) {
    hits.push(`${rel}: table outside RecordList`)
  }

  for (const element of elements) {
    const role = attribute(element, "role")
    if (role.status === "known" && ["table", "row", "grid"].includes(role.value)) {
      hits.push(`${rel}: role ${role.value} draws a table by hand`)
    }
  }

  for (const binding of collectImports(parsed)) {
    if (binding.imported === "RecordList" && binding.local !== "RecordList") {
      hits.push(`${rel}: RecordList renamed`)
    }
  }

  if (
    rel !== "components/shared/record-list/record-list.tsx" &&
    /function RecordList\b|const RecordList\b/.test(source) &&
    /data-record-list/.test(source)
  ) {
    hits.push(`${rel}: a second list copies RecordList`)
  }

  if (recordListDrawsBadge(parsed)) {
    hits.push(`${rel}: a list cell contains a badge`)
  }

  for (const element of elements) {
    if (element.realName !== "RecordList") continue
    if (element.unknownSpread) hits.push(`${rel}: RecordList takes a spread that could not be read`)
    if (LOOK.some((name) => attribute(element, name).status !== "absent") || elementHasClassName(element)) {
      hits.push(`${rel}: look passed to RecordList`)
    }
    const pageAttr = attribute(element, "page")
    const route = routeForFile(rel)
    if (pageAttr.status === "known") {
      if (route && pageAttr.value !== route) {
        hits.push(`${rel}: RecordList page is not this page`)
      } else if (!route && files) {
        const drawers = pagesDrawing(rel, files)
        if (drawers.length > 1) {
          hits.push(`${rel}: a component drawn by several pages takes page from its page`)
        } else if (drawers.length > 0 && !drawers.includes(pageAttr.value)) {
          hits.push(`${rel}: RecordList page is not this page`)
        }
      }
    }
  }

  if (elements.some((element) => element.realName === "RecordList")) {
    const columns = columnParts(rel, source)
    if (columns.unread) hits.push(`${rel}: RecordList columns could not be read`)
    if (columns.parts.includes("hidden") || columns.parts.includes("action")) {
      const opens = /\bhref\b/.test(source) || /\bonOpen\b/.test(source)
      if (!opens) hits.push(`${rel}: a list hides a detail but opens nothing`)
    }
    if (columns.parts.includes("hidden")) {
      const pageMatch = [...source.matchAll(/page="([^"]+)"/g)].map((match) => match[1]!)
      for (const page of pageMatch) {
        const entry = listRegistryEntries().find((item) => item.route === page)
        const design = entry ? recordListDesign(entry.type) : null
        if (design?.phone === "cards") hits.push(`${rel}: a card hides a detail`)
      }
    }
  }

  // A hand-built record list on a list page: a repeated item that links to a record.
  // Version lists, menus, trees and forms are not record lists.
  const listRoute = routeForFile(rel)
  const listEntry = listRoute
    ? listRegistryEntries().find((entry) => entry.route === listRoute)
    : null
  if (
    listEntry &&
    isListType(listEntry.type) &&
    listEntry.route !== "/clients/[client_id]/claims" &&
    /\.map\(/.test(source) &&
    !source.includes("<RecordList")
  ) {
    const recordLink = elements.some((element) => element.realName === "Link" || element.realName === "a")
    if (recordLink) hits.push(`${rel}: a record list is built by hand`)
  }

  return hits
}

const brokenTable = `import { Table } from "@/components/ui/table"\nexport function Page() { return <Table /> }`
const brokenLook = `export function Page() { return <RecordList page="/clients" items={[]} columns={[]} empty="x" className="p-2" /> }`
const brokenSpread = `export function Page() { return <RecordList {...{ className: "p-2" }} page="/clients" items={[]} columns={[]} empty="x" /> }`
const brokenRename = `import { RecordList as RL } from "@/components/shared/record-list"\nexport function Page() { return <RL page="/clients" items={[]} columns={[]} empty="x" /> }`
const brokenPage = `export function Page() { return <RecordList page="/appointments" items={[]} columns={[]} empty="x" /> }`
const brokenHide = `export function Page() { return <RecordList page="/settings/professions" columns={[{ id: "a", label: "A", part: "hidden" }]} items={[{ cells: {} }]} empty="x" /> }`
const brokenCopy = `function RecordList() { return <div data-record-list="slim" /> }`
const brokenHand = `import Link from "next/link"\nexport function Page({ rows }) { return <ul>{rows.map((row) => <li key={row.id}><Link href={"/clients/" + row.id}>{row.name}</Link></li>)}</ul> }`
const brokenRole = `export function Page() { return <div role="table"><div role="row">A</div></div> }`
const brokenReexport = `export { Table as Grid } from "@/components/ui/table"`
const brokenBadge = `export function Page() { return <RecordList page="/clients" columns={[{ id: "s", label: "Status", part: "status" }]} items={[{ key: "1", cells: { s: <StatusBadge status="active" statusMap={{}} /> } }]} empty="x" /> }`
const brokenUnread = `const columns = makeColumns()\nexport function Page() { return <RecordList page="/clients" columns={columns} items={[]} empty="x" /> }`
const brokenOtherPage = `export function ClientsTable() { return <RecordList page="/appointments" columns={[]} items={[]} empty="x" /> }`
const brokenOwnMap = `const CLAIM_STATUS_CONFIG = { active: { label: "Active", variant: "success" } }`
const brokenOwnBadge = `export function Pill() { return <Badge variant="success">Active</Badge> }`
const correct = `export function Page() { return <RecordList page="/clients" items={[]} columns={[]} empty="No clients yet." /> }`

assert.ok(checkRecordListSource("app/clients/page.tsx", brokenTable).some((hit) => hit.includes("table")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenLook).some((hit) => hit.includes("look")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenSpread).some((hit) => hit.includes("look") || hit.includes("spread")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenRename).some((hit) => hit.includes("renamed")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenPage).some((hit) => hit.includes("not this page")))
assert.ok(checkRecordListSource("app/settings/professions/page.tsx", brokenHide).some((hit) => hit.includes("opens nothing") || hit.includes("card hides")))
assert.ok(checkRecordListSource("components/broken-list.tsx", brokenCopy).some((hit) => hit.includes("copies")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenHand).some((hit) => hit.includes("by hand")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenRole).some((hit) => hit.includes("role")))
assert.ok(checkRecordListSource("components/grid.tsx", brokenReexport).some((hit) => hit.includes("table")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenBadge).some((hit) => hit.includes("badge")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenUnread).some((hit) => hit.includes("could not be read")))
assert.ok(
  checkRecordListSource(
    "app/clients/clients-table.tsx",
    brokenOtherPage,
    new Map([
      ["app/clients/page.tsx", `import { ClientsTable } from "@/app/clients/clients-table"`],
      ["app/clients/clients-table.tsx", brokenOtherPage],
    ])
  ).some((hit) => hit.includes("not this page"))
)
assert.ok(
  checkRecordListSource(
    "app/clients/[client_id]/results/[result_id]/page.tsx",
    brokenTable
  ).some((hit) => hit.includes("table"))
)
assert.ok(
  checkRecordListSource(
    "app/session-notes/[session_note_id]/page.tsx",
    brokenTable
  ).some((hit) => hit.includes("table"))
)
assert.deepEqual(checkRecordListSource("app/clients/page.tsx", correct), [])
assert.ok(/const \w*STATUS\w*CONFIG\s*=/.test(brokenOwnMap))
assert.ok(/<Badge\b[^>]*>\s*(Active|Inactive)\s*</.test(brokenOwnBadge))
console.log("broken table outside RecordList:", checkRecordListSource("app/clients/page.tsx", brokenTable).join(" | "))
console.log("broken hand-built record list:", checkRecordListSource("app/clients/page.tsx", brokenHand).join(" | "))
console.log("broken role table:", checkRecordListSource("app/clients/page.tsx", brokenRole).join(" | "))
console.log("broken Table re-export:", checkRecordListSource("components/grid.tsx", brokenReexport).join(" | "))
console.log(
  "broken other page address:",
  checkRecordListSource(
    "app/clients/clients-table.tsx",
    brokenOtherPage,
    new Map([
      ["app/clients/page.tsx", `import { ClientsTable } from "@/app/clients/clients-table"`],
      ["app/clients/clients-table.tsx", brokenOtherPage],
    ])
  ).join(" | ")
)
console.log(
  "broken table on a results page:",
  checkRecordListSource("app/clients/[client_id]/results/[result_id]/page.tsx", brokenTable).join(" | ")
)
console.log("broken unread columns:", checkRecordListSource("app/clients/page.tsx", brokenUnread).join(" | "))
console.log("broken badge in a list cell:", checkRecordListSource("app/clients/page.tsx", brokenBadge).join(" | "))

const files = new Map<string, string>()
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  files.set(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
}

const offenders: string[] = []
for (const [rel, source] of files) {
  offenders.push(...checkRecordListSource(rel, source, files))
}

for (const entry of listRegistryEntries()) {
  if (!isListType(entry.type)) continue
  const rel = `app${entry.route}/page.tsx`
  if (LIST_PAGE_EXCEPTIONS.has(rel)) continue
  const source = files.get(rel)
  if (!source) {
    offenders.push(`${rel}: missing list page`)
    continue
  }
  const seen = new Set<string>()
  const stack = [rel]
  let draws = false
  while (stack.length) {
    const current = stack.pop()!
    if (seen.has(current)) continue
    seen.add(current)
    const text = files.get(current) ?? ""
    if (text.includes("<RecordList")) draws = true
    const parsed = parseSource(current, text)
    for (const binding of collectImports(parsed)) {
      const next = repoFileForImport(current, binding.specifier)
      if (next) stack.push(next)
    }
  }
  if (!draws) offenders.push(`${rel}: list page does not use RecordList`)
}

for (const [rel, source] of files) {
  if (!rel.startsWith("app/") && !rel.startsWith("components/")) continue
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) continue
  if (/const \w*STATUS\w*CONFIG\s*=/.test(source) || /statusMap=\{\{/.test(source)) {
    offenders.push(`${rel}: status map written outside lib/status`)
  }
  if (/<Badge\b[^>]*>\s*(Active|Inactive)\s*</.test(source)) {
    offenders.push(`${rel}: Active or Inactive shown as its own badge`)
  }
  if (rel !== "components/ui/status-badge.tsx" && /<Badge\b[^>]*>\s*\{[^}]*Active/.test(source)) {
    offenders.push(`${rel}: Active or Inactive shown as its own badge`)
  }
}

assert.deepEqual(offenders, [], `Record list guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("record-list-guard.selftest.ts: ok")
