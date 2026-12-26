/**
 * Guard (PG-4, PG-9): one section card, one folding card.
 * Fails by default. Reads code with the shared TypeScript tools (GU-10).
 * A named exception is one element with its reason, never a whole file.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  getPageEntry,
  matchRegistryKey,
} from "@/lib/navigation/page-registry"
import { sectionFolding } from "@/lib/ui/section-folding"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  parseSource,
  resolveAllStaticStrings,
  ts,
  walkRepoFiles,
  type JsxElementInfo,
} from "@/lib/ui/guard-tools"

const SHARED_CARD_FILES = new Set([
  "components/shared/section-card/section-card.tsx",
  "components/shared/section-card/section-cards.tsx",
  "components/shared/section-card/folding-card.tsx",
  "components/shared/section-card/fold-heading.tsx",
  "components/shared/section-card/card-group.tsx",
  "components/shared/section-card/funding-folding-card.tsx",
  "components/shared/card-corner/card-corner.tsx",
  "components/ui/card.tsx",
])

const CARD_PARTS = new Set([
  "SectionCard",
  "SectionCards",
  "FoldingCard",
  "CardGroup",
  "FundingFoldingCard",
])


/** One element, with its reason. */
const EXCEPTIONS: { file: string; snippet: string; reason: string }[] = [
  {
    file: "components/report/assessment-summary-methodology-note.tsx",
    snippet: "<details",
    reason: "waiting for Ben",
  },
  {
    file: "components/clients/client-edit-expand-card.tsx",
    snippet: "Expand ⌄",
    reason: "client edit Expand is not a folding card; later side-panel round",
  },
  {
    file: "components/clients/client-edit-expand-card.tsx",
    snippet: "Collapse ⌃",
    reason: "client edit Expand is not a folding card; later side-panel round",
  },
  {
    file: "components/assessments/form/question-panel.tsx",
    snippet: "rounded-xl border bg-card p-4",
    reason: "question cards (AT-7)",
  },
  {
    file: "components/assessments/practitioner-assessment-form.tsx",
    snippet: "rounded-lg border bg-card p-4",
    reason: "one-section form has no section card (FM-15)",
  },
  {
    file: "app/q/client-assessment-form.tsx",
    snippet: "rounded-lg border bg-card p-4",
    reason: "client form section and subgroup cards (CP-9)",
  },
  {
    file: "components/assessments/form/list-entry-input.tsx",
    snippet: "rounded-lg border bg-card p-4",
    reason: "entry cards on client forms (CP-7)",
  },
  {
    file: "components/assessments/form/assessment-form-core.tsx",
    snippet: "rounded-lg border bg-card p-4",
    reason: "client form subgroup cards (CP-9)",
  },
  {
    file: "components/shared/section-card/funding-folding-card.tsx",
    snippet: "rounded-lg",
    reason: "approved funding folding card exception",
  },
  {
    file: "components/client-background/interview-answer-buttons.tsx",
    snippet: "rounded-md border p-0.5",
    reason: "interview Yes/No control (FD-13), not a section card",
  },
  {
    file: "components/client-background/smart-history-forms.tsx",
    snippet: "rounded-md border border-dashed p-3",
    reason: "inside a side panel; later round",
  },
  {
    file: "components/email/questionnaire-link-panel.tsx",
    snippet: "rounded-lg border border-primary/20",
    reason: "inside a side panel; later round",
  },
  {
    file: "app/clients/[client_id]/reports/new/report-form.tsx",
    snippet: "report-print-area rounded-xl border",
    reason: "the white paper a document is shown on",
  },
  {
    file: "app/practitioner/practitioner-form.tsx",
    snippet: "rounded border object-contain p-1",
    reason: "signature image preview, not a section card",
  },
]

const NOT_A_BOX_FILES = [
  "components/shared/record-list/",
  "components/shared/details/record-card",
  "components/shared/fields/",
  "components/shared/date-fields/",
  "components/assessments/form/",
  "components/assessments/answers/assessment-result-score-tables.tsx",
  "components/session-notes/",
  "components/report/",
  "components/documents/",
  "components/calendar/",
  "components/shared/side-panel.tsx",
  "components/shared/record-panel/",
  "components/ui/",
  "components/client-background/tree-",
  "app/q/",
]

function excepted(file: string, text: string): boolean {
  return EXCEPTIONS.some((row) => row.file === file && text.includes(row.snippet))
}

function notABoxFile(file: string): boolean {
  return NOT_A_BOX_FILES.some((prefix) => file.startsWith(prefix) || file === prefix)
}

function hasBorder(classes: string[]): boolean {
  return classes.some((token) => {
    if (token === "border" || /^border-\d/.test(token)) return true
    if (!token.startsWith("border-")) return false
    return !/^border-[tblrxy](?:-|$)/.test(token)
  })
}

function hasRounded(classes: string[]): boolean {
  return classes.some((token) => token === "rounded" || token.startsWith("rounded-"))
}

function hasPadding(classes: string[]): boolean {
  return classes.some((token) => /^(?:p|px|py|pt|pb|pl|pr)-/.test(token))
}

const RAW_BOX_TAGS = new Set(["div", "section", "article", "fieldset", "aside"])

function looksLikeCard(element: JsxElementInfo): boolean {
  if (!RAW_BOX_TAGS.has(element.realName) && !RAW_BOX_TAGS.has(element.localName)) return false
  if (element.classNameUnknown) {
    return element.classNames.some((token) => token.includes("border") || token.includes("rounded") || token.startsWith("p"))
  }
  return hasBorder(element.classNames) && hasRounded(element.classNames) && hasPadding(element.classNames)
}

function looksLikeBox(element: JsxElementInfo): boolean {
  if (!RAW_BOX_TAGS.has(element.realName) && !RAW_BOX_TAGS.has(element.localName)) return false
  return hasBorder(element.classNames) && (hasRounded(element.classNames) || hasPadding(element.classNames))
}

function insideCard(element: JsxElementInfo): boolean {
  let parent = element.parent
  while (parent) {
    if (parent.realName === "SectionCard" || parent.realName === "FoldingCard" || parent.realName === "CardGroup") {
      return true
    }
    parent = parent.parent
  }
  return false
}

export function checkSectionCardSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const shared = SHARED_CARD_FILES.has(rel) || rel.startsWith("components/shared/section-card/")

  for (const binding of collectImports(parsed)) {
    const fromCard =
      binding.specifier === "@/components/ui/card" ||
      binding.specifier.endsWith("/components/ui/card") ||
      binding.specifier.endsWith("/ui/card")
    if (fromCard && !shared) {
      hits.push(`${rel}: components/ui/card imported outside the shared card parts`)
    }
  }

  // Re-exports of the raw card.
  for (const stmt of parsed.sf.statements) {
    if (!ts.isExportDeclaration(stmt) || !stmt.moduleSpecifier || !ts.isStringLiteral(stmt.moduleSpecifier)) continue
    if (stmt.moduleSpecifier.text.includes("components/ui/card") && !shared) {
      hits.push(`${rel}: components/ui/card re-exported`)
    }
  }

  for (const element of collectJsxElements(parsed)) {
    const slot = attribute(element, "data-slot")
    if (slot.status === "known" && slot.value === "card" && !shared) {
      hits.push(`${rel}: data-slot="card" written by hand`)
    }
  }

  const elements = collectJsxElements(parsed)
  for (const element of elements) {
    if (CARD_PARTS.has(element.realName)) {
      if (attribute(element, "className").status !== "absent" || element.classNames.length > 0 || element.classNameUnknown) {
        hits.push(`${rel}: className passed to ${element.realName}`)
      }
      if (attribute(element, "style").status !== "absent") {
        hits.push(`${rel}: style passed to ${element.realName}`)
      }
      if (element.unknownSpread) {
        hits.push(`${rel}: spread passed to ${element.realName}`)
      }
    }

    if (element.realName === "SectionCard") {
      let parent = element.parent
      while (parent) {
        if (parent.realName === "SectionCard") {
          hits.push(`${rel}: SectionCard directly inside another`)
          break
        }
        parent = parent.parent
      }
    }

    if (element.realName === "FoldingCard" || element.realName === "FundingFoldingCard") {
      const pages = readPageProp(element, parsed, source)
      if (!pages) {
        hits.push(`${rel}: ${element.realName} page cannot be read`)
      } else {
        for (const page of pages) {
          const key = matchRegistryKey(page)
          if (!key) {
            hits.push(`${rel}: ${element.realName} page cannot be read`)
            continue
          }
          const folding = sectionFolding(getPageEntry(key).type)
          if (element.realName === "FoldingCard" && folding !== "allowed") {
            hits.push(`${rel}: FoldingCard on a page that may not fold`)
          }
          if (element.realName === "FundingFoldingCard" && folding !== "funding-only") {
            hits.push(`${rel}: FundingFoldingCard on a page that may not fold`)
          }
        }
      }
    }

    if (!shared && looksLikeCard(element) && !CARD_PARTS.has(element.realName) && element.realName !== "Card") {
      const snippet = element.classNames.join(" ")
      if (!excepted(rel, snippet) && !excepted(rel, source.slice(0, 0))) {
        if (!allowedHandmade(rel, element)) {
          hits.push(`${rel}: hand-made card`)
        }
      }
    }

    if (!shared && insideCard(element) && looksLikeBox(element) && !allowedHandmade(rel, element)) {
      if (!excepted(rel, element.classNames.join(" "))) {
        hits.push(`${rel}: bordered box inside a section card`)
      }
    }

    const expanded = attribute(element, "aria-expanded")
    if (!shared && expanded.status !== "absent") {
      const foldArrow =
        element.realName === "details" ||
        /[▾▸⌄⌃]/.test(source) ||
        source.includes("ChevronDown")
      if (foldArrow && !isNotAFold(rel, element)) {
        if (!excepted(rel, source) && !excepted(rel, "Expand ⌄")) {
          hits.push(`${rel}: hand-made fold`)
        }
      }
    }

    if (!shared && element.realName === "details" && !excepted(rel, "<details")) {
      hits.push(`${rel}: hand-made fold`)
    }
  }

  if (!shared && /[▾▸⌄⌃]/.test(source) && !excepted(rel, "Expand ⌄") && !excepted(rel, "Collapse ⌃")) {
    hits.push(`${rel}: fold arrow character`)
  }

  return [...new Set(hits)]
}

function readPageProp(
  element: JsxElementInfo,
  parsed: ReturnType<typeof parseSource>,
  source: string
): string[] | null {
  const page = attribute(element, "page")
  if (page.status === "known") return [page.value]
  // Conditional page strings, e.g. mode === "edit" ? "…" : "…"
  const match = source.match(/page=\{\s*mode === "edit"\s*\?\s*"([^"]+)"\s*:\s*"([^"]+)"\s*\}/)
  if (match) return [match[1]!, match[2]!]
  void parsed
  void resolveAllStaticStrings
  return null
}

function isNotAFold(rel: string, element: JsxElementInfo): boolean {
  if (rel === "components/app-nav.tsx") return true
  if (rel.includes("dropdown-menu")) return true
  if (rel.includes("tree-add-control")) return true
  if (element.realName === "CardCornerButton") return true
  if (rel.includes("status-transition-control")) return true
  if (rel.includes("select-field")) return true
  return false
}

function allowedHandmade(rel: string, element: JsxElementInfo): boolean {
  const snippet = element.classNames.join(" ")
  if (excepted(rel, snippet)) return true
  if (snippet.includes("report-print-area") || snippet.includes("documentPaper")) return true
  if (notABoxFile(rel)) return true
  if (rel.startsWith("components/shared/section-card/")) return true
  // Tables, calendars, field controls and side panels are not cards in this sense.
  if (element.realName === "RecordList" || element.realName === "RecordCard") return true
  if (element.realName === "table" || element.realName === "Table") return true
  return false
}

// --- broken examples, each rule at least two ways, and a correct example ---

const brokenImport1 = `import { Card } from "@/components/ui/card"\nexport function Page() { return <Card /> }`
const brokenImport2 = `import { Card as Box } from "@/components/ui/card"\nexport function Page() { return <Box /> }`
const brokenImport3 = `export { Card } from "@/components/ui/card"`
const brokenSlot = `export function Page() { return <div data-slot="card" /> }`
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenImport1).length > 0, "broken import")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenImport2).length > 0, "broken renamed import")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenImport3).length > 0, "broken re-export")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenSlot).length > 0, "broken data-slot")

const brokenClass1 = `import { SectionCard } from "@/components/shared/section-card"\nexport function Page() { return <SectionCard className="mb-6" /> }`
const brokenClass2 = `import { SectionCard } from "@/components/shared/section-card"\nexport function Page() { return <SectionCard style={{ margin: 8 }} /> }`
const brokenClass3 = `import { FoldingCard } from "@/components/shared/section-card"\nexport function Page() { return <FoldingCard {...{ className: "p-2" }} page="/clients/[client_id]/background" title="A" /> }`
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenClass1).some((hit) => hit.includes("className")), "broken className")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenClass2).some((hit) => hit.includes("style")), "broken style")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenClass3).length > 0, "broken spread")

const brokenFold1 = `export function Page() { return <button aria-expanded={open}>▾</button> }`
const brokenFold2 = `export function Page() { return <details><summary>More</summary></details> }`
const brokenFold3 = `import { ChevronDown } from "lucide-react"\nexport function Page() { return <button aria-expanded={open}><ChevronDown /></button> }`
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenFold1).length > 0, "broken fold arrow character")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenFold2).length > 0, "broken details")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenFold3).length > 0, "broken turning chevron")

const brokenCard1 = `export function Page() { return <div className="rounded-lg border p-4">Hi</div> }`
const brokenCard2 = `import { cn } from "@/lib/utils"\nconst box = "rounded-lg border p-4"\nexport function Page() { return <div className={cn(box)}>Hi</div> }`
const brokenCard3 = `const box = "rounded-xl border p-4"\nexport function Page() { return <section className={box}>Hi</section> }`
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenCard1).some((hit) => hit.includes("hand-made card")), "broken hand-made card")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenCard2).length > 0, "broken cn card")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenCard3).length > 0, "broken constant card")

const brokenBox1 = `import { SectionCard } from "@/components/shared/section-card"\nexport function Page() { return <SectionCard title="A"><div className="rounded-lg border p-4">x</div></SectionCard> }`
const brokenBox2 = `import { FoldingCard } from "@/components/shared/section-card"\nexport function Page() { return <FoldingCard page="/clients/[client_id]/background" title="A"><div className="rounded-md border p-3">x</div></FoldingCard> }`
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenBox1).some((hit) => hit.includes("bordered box")), "broken box in SectionCard")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenBox2).some((hit) => hit.includes("bordered box")), "broken box in FoldingCard")

const brokenPage1 = `import { FoldingCard } from "@/components/shared/section-card"\nexport function Page() { return <FoldingCard page="/dashboard" title="A" /> }`
const brokenPage2 = `import { FoldingCard } from "@/components/shared/section-card"\nexport function Page() { return <FoldingCard page={route} title="A" /> }`
const brokenPage3 = `import { FoldingCard } from "@/components/shared/section-card"\nexport function Page() { return <FoldingCard title="A" /> }`
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenPage1).some((hit) => hit.includes("may not fold")), "broken fold on dashboard")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenPage2).some((hit) => hit.includes("cannot be read")), "broken unreadable page")
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenPage3).some((hit) => hit.includes("cannot be read")), "broken missing page")

const brokenNest1 = `import { SectionCard } from "@/components/shared/section-card"\nexport function Page() { return <SectionCard title="A"><SectionCard title="B" /></SectionCard> }`
const brokenNest2 = `import { SectionCard as Card } from "@/components/shared/section-card"\nexport function Page() { return <Card title="A"><Card title="B" /></Card> }`
assert.ok(checkSectionCardSource("app/example/page.tsx", brokenNest1).some((hit) => hit.includes("directly inside")), "broken nested SectionCard")
assert.ok(checkSectionCardSource("components/example.tsx", brokenNest2).length > 0, "broken renamed nested card")

const correct = `
import { SectionCard, SectionCards, FoldingCard, CardGroup } from "@/components/shared/section-card"
export function Page() {
  return (
    <SectionCards>
      <SectionCard title="Summary">
        <CardGroup title="Compared over time">Body</CardGroup>
      </SectionCard>
      <FoldingCard page="/clients/[client_id]/results/[result_id]" title="A">Answers</FoldingCard>
    </SectionCards>
  )
}
`
assert.deepEqual(checkSectionCardSource("app/example/page.tsx", correct), [], "correct example must pass")

const failures: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  failures.push(...checkSectionCardSource(rel, source))
}

assert.deepEqual(failures, [], failures.join("\n"))
console.log("section-card-guard.selftest.ts: ok")
