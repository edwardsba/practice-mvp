/**
 * Guard: the menu, the small headings and an empty detail are each built once.
 * LS-8 one menu. TX-7 two small headings. DP-2 a detail line says "Not recorded" itself.
 * PG-10 the pages for not found, failed and loading. AS-7 one way to add an assessment.
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { REPO_ROOT, collectAllStringParts, collectImports, collectJsxElements, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const MENU = "components/shared/menu/menu.tsx"

/** Where a heading below the page's own is drawn, and what it is. */
const HEADING_OWNERS: Record<string, string> = {
  "components/shared/section-card/headings.tsx": "the two small headings",
  "components/shared/section-card/section-card.tsx": "a card's title",
  "components/shared/section-card/fold-heading.tsx": "a folding card's title",
  "components/shared/overlay-header.tsx": "a panel's or a dialog's title",
  "components/shared/document/document-sections.tsx": "inside a document",
  "components/shared/score-table/score-table.tsx": "the name of a score table",
  "components/report/report-document.tsx": "inside a document",
  "components/report/sage-sr-diagnostic-report-content-view.tsx": "inside a document",
  "app/clients/[client_id]/reports/sage-sr/[report_id]/sage-sr-diagnostic-report-editor.tsx": "inside a document",
  "components/agreement/agreement-body.tsx": "inside a document",
  "components/client-background/history-tree-section.tsx": "the first level of a tree",
  "components/client-background/relationship-tree-section.tsx": "the first level of a tree",
}

/**
 * AS-7: an assessment is added in one panel. What it is made of, and who may use each part.
 * The session note and the interview still start their own MSE and LRAMP (known gaps).
 */
const ADDING_OWNERS: Record<string, string[]> = {
  startBackgroundInterviewAction: ["components/assessments/add-assessment-panel.tsx"],
  buildPractitionerStartHref: [
    "lib/assessments/add-assessment-rows.ts",
    "components/session-notes/session-note-screen.tsx",
    "app/clients/[client_id]/background/interview/page.tsx",
  ],
  buildSendAssessmentChips: ["lib/email/client-send-setup.ts"],
  AddAssessmentPanel: [],
  ImportSageSrPanel: ["components/assessments/add-assessment-panel.tsx"],
}
const ADDRESS_OWNERS = [
  "lib/navigation/panel-url.ts",
  "lib/navigation/moved-forms.ts",
  "lib/navigation/page-registry.ts",
  "lib/audit/page-views.ts",
  "lib/assessments/practitioner-routes.ts",
]

export function checkAddingSource(rel: string, source: string): string[] {
  if (/\.selftest\.tsx?$/.test(rel)) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  for (const { imported } of collectImports(parsed)) {
    if (imported && ADDING_OWNERS[imported] && !ADDING_OWNERS[imported].includes(rel)) {
      hits.push(`${rel}: ${imported}, its own way to add an assessment`)
    }
  }
  const address = collectAllStringParts(parsed).some((part) =>
    /panel=add-assessment|\/assessments\/(start(?![-\w])|new\/(?!\[))/.test(part)
  )
  if (address && !ADDRESS_OWNERS.includes(rel)) hits.push(`${rel}: writes the address of an assessment to add`)
  return hits
}

export function checkOnePartSource(rel: string, source: string): string[] {
  if (!/\.tsx$/.test(rel) || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  if (rel !== MENU && collectImports(parsed).some((item) => /ui\/dropdown-menu$/.test(item.specifier))) {
    hits.push(`${rel}: a menu of its own`)
  }
  for (const element of collectJsxElements(parsed)) {
    if (/^h[2-6]$/.test(element.realName) && !HEADING_OWNERS[rel]) hits.push(`${rel}: a heading of its own`)
  }
  // `function shown(value) { … <EmptyValue /> }`: DetailLine does this.
  visit(parsed.sf, (node) => {
    if (!ts.isFunctionDeclaration(node) || !node.name || !/^shown/.test(node.name.text)) return
    if (node.getText().includes("<EmptyValue")) hits.push(`${rel}: its own "Not recorded"`)
  })
  return [...new Set(hits)]
}

const PLANTS = [
  ["menu", `import { DropdownMenu } from "@/components/ui/dropdown-menu"\nexport const P = DropdownMenu`, "a menu of its own"],
  ["small heading", `export function P() { return <h3 className="text-sm">Calendar</h3> }`, "a heading of its own"],
  ["empty value", `function shown(v) { return v ? v : <EmptyValue /> }\nexport const p = shown`, "Not recorded"],
] as const
for (const [name, source, reason] of PLANTS) {
  const hits = checkOnePartSource("components/broken.tsx", source)
  assert.ok(hits.some((hit) => hit.includes(reason)), `broken ${name} was not caught`)
  console.log(`broken ${name}:`, hits.join(" | "))
}
for (const [name, source, reason] of [
  ["start", `import { buildPractitionerStartHref } from "@/lib/assessments/practitioner-routes"`, "its own way"],
  ["start address", "export const a = (id: string) => `/clients/${id}/assessments/new/mse`", "writes the address"],
  ["old start page", "export const a = (id: string) => `/clients/${id}/assessments/start?preselect=mse`", "writes the address"],
] as const) {
  const hits = checkAddingSource("components/broken.tsx", source)
  assert.ok(hits.some((hit) => hit.includes(reason)), `broken ${name} was not caught`)
  console.log(`broken ${name}:`, hits.join(" | "))
}

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (/\.tsx?$/.test(rel)) offenders.push(...checkAddingSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkOnePartSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
for (const rel of Object.keys(HEADING_OWNERS)) {
  const drawn = existsSync(join(REPO_ROOT, rel)) && /<h[2-6]\b/.test(readFileSync(join(REPO_ROOT, rel), "utf8"))
  if (!drawn) offenders.push(`${rel}: named as drawing a heading, and doesn't`)
}
for (const [file, part] of [
  ["not-found", "PageNotFound"],
  ["error", "PageFailed"],
  ["global-error", "PageFailed"],
  ["loading", "PageLoading"],
]) {
  const rel = `app/${file}.tsx`
  if (!existsSync(join(REPO_ROOT, rel)) || !readFileSync(join(REPO_ROOT, rel), "utf8").includes(`<${part} `)) {
    offenders.push(`${rel}: doesn't draw ${part}`)
  }
}
/**
 * A move between two pages shows the loading page only when a folder both are in has one, so
 * every folder with pages below it has one: the same one. Not a client's link, or sign-in.
 */
export function loadingMissing(pages: string[], loading: Map<string, string>): string[] {
  const folders = new Set<string>()
  for (const page of pages) {
    if (/^app\/(q|login|api)\//.test(page)) continue
    for (let folder = dirname(dirname(page)); folder.startsWith("app/"); folder = dirname(folder)) folders.add(folder)
  }
  return [...folders]
    .filter((folder) => loading.get(`${folder}/loading.tsx`)?.trim() !== `export { default } from "@/app/loading"`)
    .map((folder) => `${folder}: pages below it, and no shared loading page`)
}
const brokenLoading = loadingMissing(["app/clients/[client_id]/page.tsx"], new Map())
assert.equal(brokenLoading.length, 1)
console.log("broken loading:", brokenLoading.join(" | "))
const appFiles = walkRepoFiles(["app"])
offenders.push(
  ...loadingMissing(
    appFiles.filter((rel) => rel.endsWith("/page.tsx")),
    new Map(
      appFiles
        .filter((rel) => rel.endsWith("/loading.tsx"))
        .map((rel) => [rel, readFileSync(join(REPO_ROOT, rel), "utf8")])
    )
  )
)
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log("one-part-guard.selftest.ts: ok")
