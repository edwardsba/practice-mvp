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
  "components/shared/score-table/score-table.tsx": "ScoreTable, for documents (DP-8)",
  "components/report/assessment-summary-methodology-note.tsx": "report methodology table",
  "components/assessments/answers/result-summary-box.tsx": "assessment summary comparison table",
  "components/calendar/calendar-timed-grid.tsx": "calendar time grid",
  "lib/email/templates.ts": "email layout tables",
}

const LIST_PAGE_EXCEPTIONS = new Set(["app/clients/[client_id]/claims/page.tsx"])
/** Hand-built record lists that stay, each with its reason. */
const HAND_BUILT_EXCEPTIONS: Record<string, string> = {
  "components/clients/referral-funding-quick-view.tsx": "decided with cards and sections",
  "components/funding/claims-funding-page.tsx": "the client's claims page keeps its folding cards",
}
const BADGE_STATUS_WORDS = new Set([
  "Active",
  "Inactive",
  "Scheduled",
  "Confirmed",
  "Attended",
  "No-show",
  "Cancelled",
  "Expired",
  "Exhausted",
  "Draft",
  "Finalised",
  "On hold",
  "Discharged",
  "Sent",
  "Completed",
  "Failed",
  "Superseded",
  "Overdue",
  "Not due yet",
  "All complete",
  "In progress",
  "Agreement needed",
  "Accepted",
  "Reliable",
  "Some risk",
  "High risk",
  "New client",
])
const BADGE_STATUS_FILES = new Set([
  "components/ui/status-badge.tsx",
  "components/ui/status-transition-control.tsx",
  "components/ui/badge.tsx",
])
const LOOK = ["className", "style", "size", "variant"]
const BADGES = new Set(["StatusBadge", "PsqStatusBadge", "AsqStatusBadge", "Badge"])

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

const pagesDrawingCache = new Map<string, string[]>()

function pagesDrawing(rel: string, files: Map<string, string>): string[] {
  const cached = pagesDrawingCache.get(rel)
  if (cached) return cached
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
  pagesDrawingCache.set(rel, routes)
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

const FIND_LIST = "components/shared/record-list/find-list.tsx"
const SEARCH_OWNERS = new Set([
  FIND_LIST,
  "components/shared/record-panel/record-panel.tsx",
  "components/assessments/add-assessment-panel.tsx",
])

/** Practice lists too short to look things up in: the settings lists. */
const SHORT_LISTS = /^\/(settings\/|funding\/(claim|approval)-types$)/

/** LS-7: a practice list people look things up in is `FindList`, for its own page. */
export function checkFindListPage(route: string, source: string, registry: string): string[] {
  if (SHORT_LISTS.test(route)) return []
  const name = /<FindList\b/.test(source) ? source.match(/\bfindList\("(\w+)"/)?.[1] : null
  if (!name) return [`app${route}/page.tsx: a practice list without the shared search and Show more`]
  const page = registry.match(new RegExp(`\\b${name}: list\\(\\{\\s*page: "([^"]+)"`))?.[1]
  return page === route ? [] : [`app${route}/page.tsx: draws another page's list`]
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
    if (!ts.isExportDeclaration(stmt)) continue
    const spec = stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier) ? stmt.moduleSpecifier.text : ""
    if (spec === "@/components/ui/table" || spec.endsWith("/components/ui/table")) return true
    if (!stmt.exportClause || !ts.isNamedExports(stmt.exportClause)) continue
    for (const element of stmt.exportClause.elements) {
      const exported = element.propertyName?.text ?? element.name.text
      if (exported === "Table" || element.name.text === "Table") return true
    }
  }
  void rel
  return false
}

function pageDefaultExport(rel: string, files?: Map<string, string>): boolean {
  if (!files) return false
  for (const [page, source] of files) {
    if (!/^app\/.*\/page\.tsx$/.test(page)) continue
    const match = source.match(/export \{ default \} from "([^"]+)"/)
    if (!match) continue
    if (repoFileForImport(page, match[1]!) === rel) return true
  }
  return false
}

function writesStatusMap(parsed: ReturnType<typeof parseSource>): boolean {
  let found = false
  const visit = (node: ts.Node) => {
    if (found) return
    if (ts.isObjectLiteralExpression(node)) {
      const statusValues = node.properties.filter((prop) => {
        if (!ts.isPropertyAssignment(prop) || !ts.isObjectLiteralExpression(prop.initializer)) return false
        const keys = prop.initializer.properties.flatMap((inner) =>
          ts.isPropertyAssignment(inner) && ts.isIdentifier(inner.name) ? [inner.name.text] : []
        )
        return keys.includes("label") && keys.includes("variant")
      })
      if (statusValues.length > 0) found = true
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return found
}

const BADGE_TEXT_NOT_STATUS: Record<string, string> = {
  "components/assessments/answers/result-summary-box.tsx": "results alerts, which are not a status",
}

function badgeTextWrittenInPlace(expr: ts.Expression): boolean {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return true
  if (ts.isConditionalExpression(expr)) {
    return badgeTextWrittenInPlace(expr.whenTrue) && badgeTextWrittenInPlace(expr.whenFalse)
  }
  if (ts.isParenthesizedExpression(expr)) return badgeTextWrittenInPlace(expr.expression)
  return false
}

function badgeShowsStatusWord(rel: string, parsed: ReturnType<typeof parseSource>): boolean {
  if (BADGE_STATUS_FILES.has(rel)) return false
  const consts = new Map<string, ts.Expression>()
  const collect = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      consts.set(node.name.text, node.initializer)
    }
    ts.forEachChild(node, collect)
  }
  collect(parsed.sf)
  let found = false
  const visit = (node: ts.Node) => {
    if (found) return
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText().split(".").pop() === "Badge") {
      for (const child of node.children) {
        if (ts.isJsxText(child) && BADGE_STATUS_WORDS.has(child.text.trim())) found = true
        if (ts.isJsxExpression(child) && child.expression) {
          const text = child.expression.getText()
          if ([...BADGE_STATUS_WORDS].some((word) => text.includes(`"${word}"`) || text.includes(`'${word}'`))) found = true
          if (ts.isIdentifier(child.expression)) {
            const value = consts.get(child.expression.text)
            if (value) {
              const valueText = value.getText()
              if ([...BADGE_STATUS_WORDS].some((word) => valueText.includes(`"${word}"`) || valueText.includes(`'${word}'`))) {
                found = true
              }
            }
          }
          if (!badgeTextWrittenInPlace(child.expression) && !BADGE_TEXT_NOT_STATUS[rel]) {
            found = true
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return found
}

function listCellForced(parsed: ReturnType<typeof parseSource>): boolean {
  let found = false
  const visitItems = (node: ts.Node) => {
    if (found) return
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (node.tagName.getText().split(".").pop() === "RecordList") {
        for (const prop of node.attributes.properties) {
          if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== "items") continue
          const init = prop.initializer
          if (!init || !ts.isJsxExpression(init) || !init.expression) continue
          const walk = (inner: ts.Node) => {
            if (found) return
            if (ts.isAsExpression(inner) && (inner.type.getText() === "any" || inner.type.getText() === "never")) found = true
            if (ts.isSpreadAssignment(inner) || ts.isSpreadElement(inner)) found = true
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

function cardGivesStatusToPlainColumn(rel: string, source: string, files?: Map<string, string>): boolean {
  if (!source.includes("<RecordList")) return false
  const parsed = parseSource(rel, source)
  const columns = columnParts(rel, source)
  if (columns.unread) return false
  let card = false
  const route = routeForFile(rel)
  const routes = route ? [route] : files ? pagesDrawing(rel, files) : []
  for (const item of routes) {
    const entry = listRegistryEntries().find((row) => row.route === item)
    const design = entry ? recordListDesign(entry.type) : null
    if (design?.phone === "cards") card = true
  }
  if (!card && !source.includes('page="/funding/approvals/')) return false
  const plain = new Set<string>()
  const visitColumns = (node: ts.Node) => {
    if (ts.isObjectLiteralExpression(node)) {
      let id = ""
      let part = ""
      for (const prop of node.properties) {
        if (!ts.isPropertyAssignment(prop) || !ts.isIdentifier(prop.name)) continue
        const init = ts.isAsExpression(prop.initializer) ? prop.initializer.expression : prop.initializer
        if (!ts.isStringLiteral(init)) continue
        if (prop.name.text === "id") id = init.text
        if (prop.name.text === "part") part = init.text
      }
      if (id && (part === "fact" || part === "name" || part === "hidden")) plain.add(id)
    }
    ts.forEachChild(node, visitColumns)
  }
  visitColumns(parsed.sf)
  let found = false
  const visitItems = (node: ts.Node) => {
    if (found) return
    if (ts.isPropertyAssignment(node)) {
      const key = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : ""
      if (plain.has(key) && node.initializer.getText().includes("statusMap")) found = true
    }
    ts.forEachChild(node, visitItems)
  }
  visitItems(parsed.sf)
  return found
}

function handBuiltRecordList(rel: string, source: string): boolean {
  if (HAND_BUILT_EXCEPTIONS[rel]) return false
  if (source.includes("<RecordList")) return false
  const parsed = parseSource(rel, source)
  let found = false
  const visit = (node: ts.Node) => {
    if (found) return
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "map"
    ) {
      const body = node.arguments[0]?.getText() ?? ""
      const callee = node.expression.expression.getText()
      if (/version/i.test(callee) || /version/i.test(body)) return
      if (
        (/<Link\b/.test(body) || /<a\b/.test(body)) &&
        /\/(clients|appointments|funding|session-notes|contacts)\//.test(body)
      ) {
        found = true
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return found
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
  if (TABLE_EXCEPTIONS[rel] && ((rel.startsWith("app/") && rel.endsWith("/page.tsx")) || pageDefaultExport(rel, files))) {
    hits.push(`${rel}: a table exception is a page`)
  }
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

  if (recordListDrawsBadge(parsed) || listCellForced(parsed)) {
    hits.push(`${rel}: a list cell contains a badge`)
  }
  if (cardGivesStatusToPlainColumn(rel, source, files)) {
    hits.push(`${rel}: a card fact, name or hidden column is given a status`)
  }
  if ((rel.startsWith("app/") || rel.startsWith("components/")) && writesStatusMap(parsed)) {
    hits.push(`${rel}: status map written outside lib/status`)
  }
  if ((rel.startsWith("app/") || rel.startsWith("components/")) && badgeShowsStatusWord(rel, parsed)) {
    hits.push(`${rel}: a Badge shows a status word`)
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

  // Every page a list is drawn on, or handed to a shared screen as, has a design.
  for (const [, page] of source.matchAll(/\b(?:page|listPage)="(\/[^"]*)"/g)) {
    const onList = source.includes(`listPage="${page}"`) || new RegExp(`<RecordList[^>]*page="${page!.replace(/[[\]]/g, "\\$&")}"`).test(source)
    const entry = listRegistryEntries().find((item) => item.route === page)
    if (onList && (!entry || !recordListDesign(entry.type))) hits.push(`${rel}: a list can't be drawn on ${page}`)
  }

  // LS-9, LS-11: a list people look things up in keeps every row the same size.
  if (elements.some((element) => element.realName === "RecordList") && /\bparts\s*:/.test(source)) {
    for (const [, page] of source.matchAll(/\bpage="(\/[^"]*)"/g)) {
      const entry = listRegistryEntries().find((item) => item.route === page)
      if (entry && recordListDesign(entry.type)?.phone === "slim") hits.push(`${rel}: parts in a list that keeps one size`)
    }
  }

  // LS-7: one search over a list. The other is the picker's, in the panel.
  if (elements.some((element) => element.realName === "SearchField") && !SEARCH_OWNERS.has(rel)) {
    hits.push(`${rel}: a search of its own`)
  }

  // `FindList` is handed its columns by lib/lists/find-lists.ts, where their type checks them.
  if (rel !== FIND_LIST && elements.some((element) => element.realName === "RecordList")) {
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

  // A hand-built record list: a repeated item that links to a record.
  // Version lists, menus, trees and forms are not record lists.
  const listRoute = routeForFile(rel)
  const listEntry = listRoute
    ? listRegistryEntries().find((entry) => entry.route === listRoute)
    : null
  if (
    listEntry &&
    isListType(listEntry.type) &&
    listEntry.route !== "/clients/[client_id]/claims" &&
    handBuiltRecordList(rel, source)
  ) {
    hits.push(`${rel}: a record list is built by hand`)
  }
  if (rel.startsWith("components/") && handBuiltRecordList(rel, source)) {
    hits.push(`${rel}: a record list is built by hand`)
  }
  if (
    rel.startsWith("app/") &&
    !rel.endsWith("/page.tsx") &&
    handBuiltRecordList(rel, source)
  ) {
    hits.push(`${rel}: a record list is built by hand`)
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
const brokenOwnMap = `const tones = { active: { label: "Active", variant: "success" } }\nexport function Pill() { return null }`
const brokenOwnBadge = `export function Pill() { const word = "Active"; return <Badge variant="success">{word}</Badge> }`
const brokenStar = `export * from "@/components/ui/table"`
const brokenCast = `export function Page() { return <RecordList page="/clients" columns={[{ id: "n", label: "Name", part: "name" }]} items={[{ key: "1", cells: { n: (<span>A</span>) as never } }]} empty="x" /> }`
const brokenHandComponent = `import Link from "next/link"\nexport function Rows({ rows }) { return <ul>{rows.map((row) => <li key={row.id}><Link href={"/clients/" + row.id}>{row.name}</Link></li>)}</ul> }`
const brokenHandAppFile = `import Link from "next/link"\nexport function SomeList({ rows }) { return <ul>{rows.map((row) => <li key={row.id}><Link href={"/clients/" + row.id}>{row.name}</Link></li>)}</ul> }`
const brokenBadgeCondition = `export function Pill({ active }) { const w = active ? "Active" : "Inactive"; return <Badge>{w}</Badge> }`
const brokenCardStatus = `export function Page() { return <RecordList page="/funding/approvals/[approval_id]" columns={[{ id: "no", label: "No.", part: "name" }, { id: "psq", label: "PSQ", part: "fact" }]} items={[{ key: "1", href: "/appointments/sample", cells: { no: "1", psq: { status: "completed", statusMap: {} } } }]} empty="x" /> }`
const correct = `export function Page() { return <RecordList page="/clients" items={[]} columns={[]} empty={emptyList("clients")} /> }`

const brokenParts = `export function Page() { return <RecordList page="/clients" items={[{ key: "1", cells: { n: "A" }, parts: [{ label: "B", value: "1" }] }]} columns={[{ id: "n", label: "Name", part: "name" }]} empty="x" /> }`
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenParts).some((hit) => hit.includes("keeps one size")))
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
    "app/clients/[client_id]/assessments/assessments-table.tsx",
    brokenOtherPage,
    new Map([
      ["app/clients/[client_id]/assessments/page.tsx", `import { ClientsTable } from "@/app/clients/[client_id]/assessments/assessments-table"`],
      ["app/clients/[client_id]/assessments/assessments-table.tsx", brokenOtherPage],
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
assert.ok(
  checkRecordListSource("app/x/page.tsx", `export function Page() { return <Screen listPage="/clients/[client_id]/assessments/new/[assessment_code]" /> }`).some((hit) =>
    hit.includes("can't be drawn")
  )
)
assert.ok(checkRecordListSource("components/funding/claim-pill.tsx", brokenOwnMap).some((hit) => hit.includes("status map")))
assert.ok(checkRecordListSource("components/funding/claim-pill.tsx", brokenOwnBadge).some((hit) => hit.includes("Badge")))
assert.ok(checkRecordListSource("components/grid.tsx", brokenStar).some((hit) => hit.includes("table")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenCast).some((hit) => hit.includes("badge")))
assert.ok(checkRecordListSource("components/rows.tsx", brokenHandComponent).some((hit) => hit.includes("by hand")))
assert.ok(checkRecordListSource("app/clients/some-list.tsx", brokenHandAppFile).some((hit) => hit.includes("by hand")))
assert.ok(checkRecordListSource("components/funding/claim-pill.tsx", brokenBadgeCondition).some((hit) => hit.includes("Badge")))
assert.ok(
  checkRecordListSource("app/funding/approvals/[approval_id]/page.tsx", brokenCardStatus).some((hit) =>
    hit.includes("given a status")
  )
)
assert.ok(
  checkRecordListSource(
    "components/shared/score-table/score-table.tsx",
    "export default function TableView() { return null }",
    new Map([
      [
        "app/session-notes/[session_note_id]/page.tsx",
        `export { default } from "@/components/shared/score-table/score-table"`,
      ],
    ])
  ).some((hit) => hit.includes("page"))
)
console.log("broken table outside RecordList:", checkRecordListSource("app/clients/page.tsx", brokenTable).join(" | "))
console.log("broken hand-built record list:", checkRecordListSource("app/clients/page.tsx", brokenHand).join(" | "))
console.log("broken role table:", checkRecordListSource("app/clients/page.tsx", brokenRole).join(" | "))
console.log("broken Table re-export:", checkRecordListSource("components/grid.tsx", brokenReexport).join(" | "))
console.log(
  "broken other page address:",
  checkRecordListSource(
    "app/clients/[client_id]/assessments/assessments-table.tsx",
    brokenOtherPage,
    new Map([
      ["app/clients/[client_id]/assessments/page.tsx", `import { ClientsTable } from "@/app/clients/[client_id]/assessments/assessments-table"`],
      ["app/clients/[client_id]/assessments/assessments-table.tsx", brokenOtherPage],
    ])
  ).join(" | ")
)
console.log(
  "broken table on a results page:",
  checkRecordListSource("app/clients/[client_id]/results/[result_id]/page.tsx", brokenTable).join(" | ")
)
console.log("broken unread columns:", checkRecordListSource("app/clients/page.tsx", brokenUnread).join(" | "))
console.log("broken badge in a list cell:", checkRecordListSource("app/clients/page.tsx", brokenBadge).join(" | "))

const plantedRegistry = `clients: list({\n    page: "/clients",`
const brokenNoSearch = checkFindListPage("/clients", `export default function P() { return <RecordList page="/clients" /> }`, plantedRegistry)
const brokenWrongList = checkFindListPage("/reports", `<FindList first={await findList("clients", ask)} />`, plantedRegistry)
const brokenOwnSearch = checkRecordListSource("app/clients/page.tsx", `export function P() { return <SearchField id="s" /> }`)
assert.equal(brokenNoSearch.length, 1)
assert.equal(brokenWrongList.length, 1)
assert.ok(brokenOwnSearch.some((hit) => hit.includes("search of its own")))
assert.deepEqual(checkFindListPage("/clients", `<FindList first={await findList("clients", ask)} />`, plantedRegistry), [])
console.log("broken list with no search:", brokenNoSearch.join(" | "))
console.log("broken list of another page:", brokenWrongList.join(" | "))
console.log("broken second search:", brokenOwnSearch.join(" | "))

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
    if (text.includes("<RecordList") || text.includes("<FindList")) draws = true
    const parsed = parseSource(current, text)
    for (const binding of collectImports(parsed)) {
      const next = repoFileForImport(current, binding.specifier)
      if (next) stack.push(next)
    }
  }
  if (!draws) offenders.push(`${rel}: list page does not use RecordList`)
  if (entry.type === "list:practice-find") {
    offenders.push(...checkFindListPage(entry.route, source, files.get("lib/lists/find-lists.ts") ?? ""))
  }
}

assert.deepEqual(offenders, [], `Record list guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("record-list-guard.selftest.ts: ok")
