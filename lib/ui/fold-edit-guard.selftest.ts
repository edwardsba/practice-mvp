/**
 * Guard (PG-4, PG-9, FM-13, PN-2): one arrow, one panel, one contact field list.
 * Fails by default. No page exceptions. Plants stay in memory.
 * Follows imports all the way from every details page.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  getPageEntry,
  matchRegistryKey,
} from "@/lib/navigation/page-registry"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  parseSource,
  resolveStaticString,
  ts,
  walkRepoFiles,
  type JsxElementInfo,
  type ParsedSource,
} from "@/lib/ui/guard-tools"

const FOLD_WORDS = /^(Expand|Collapse|Show more|Show less)\b/i
const CARDS = new Set(["SectionCard", "FoldingCard"])
const SWAP_CARDS = new Set(["SectionCard", "FoldingCard", "CardGroup"])
const FIELD_PARTS = new Set([
  "input",
  "textarea",
  "select",
  "TextField",
  "LongTextField",
  "TextAreaField",
  "NumberField",
  "SelectField",
  "SingleChoiceField",
  "MultiChoiceField",
  "TickField",
  "DateOfBirthField",
  "ControlledContactDetailsFields",
])
const CONTACT_OWNER = "components/clients/contact-details-form.tsx"
const BUTTONS = new Set(["button", "Button", "CardCornerButton", "CardEditButton"])

function isSelftest(rel: string): boolean {
  return rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")
}

function ancestorNamed(element: JsxElementInfo, names: Set<string>): boolean {
  let parent = element.parent
  while (parent) {
    if (names.has(parent.realName)) return true
    parent = parent.parent
  }
  return false
}

function descendants(parsed: ParsedSource, root: JsxElementInfo): JsxElementInfo[] {
  const start = root.opening?.getStart() ?? -1
  return collectJsxElements(parsed).filter((child) => {
    let parent = child.parent
    while (parent) {
      if ((parent.opening?.getStart() ?? -2) === start) return true
      parent = parent.parent
    }
    return false
  })
}

/** A one-button form that only starts an action has a submit and no fields. */
export function isActionOnlyForm(parsed: ParsedSource, form: JsxElementInfo): boolean {
  const kids = descendants(parsed, form)
  const hasField = kids.some((child) => FIELD_PARTS.has(child.realName))
  if (hasField) return false
  const hasSubmit = kids.some((child) => {
    if (child.realName !== "button" && child.realName !== "Button" && child.realName !== "CardEditButton") {
      return false
    }
    const type = attribute(child, "type")
    return type.status === "known" ? type.value === "submit" : child.realName !== "button"
  })
  return hasSubmit || kids.some((child) => child.realName === "ButtonRow")
}

function stringsFrom(expr: ts.Expression, parsed: ParsedSource): string[] {
  const resolved = resolveStaticString(expr, parsed)
  if (resolved.status === "known") return [resolved.value]
  if (ts.isConditionalExpression(expr)) {
    return [...stringsFrom(expr.whenTrue, parsed), ...stringsFrom(expr.whenFalse, parsed)]
  }
  if (ts.isParenthesizedExpression(expr)) return stringsFrom(expr.expression, parsed)
  if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return [...stringsFrom(expr.left, parsed), ...stringsFrom(expr.right, parsed)]
  }
  return []
}

function buttonWordsOf(parsed: ParsedSource, element: JsxElementInfo): string[] {
  if (!element.opening) return []
  const parent = element.opening.parent
  if (!parent || !ts.isJsxElement(parent)) return []
  const words: string[] = []
  for (const child of parent.children) {
    if (ts.isJsxText(child)) words.push(child.text)
    if (ts.isJsxExpression(child) && child.expression) words.push(...stringsFrom(child.expression, parsed))
  }
  const aria = attribute(element, "aria-label")
  if (aria.status === "known") words.push(aria.value)
  return words.map((word) => word.replace(/\s+/g, " ").trim()).filter(Boolean)
}

function pageLabel(page: string): string | null {
  const key = matchRegistryKey(page)
  if (!key) return null
  return getPageEntry(key).type
}

function detailsPageFiles(): Set<string> {
  const files = new Set<string>()
  for (const rel of walkRepoFiles(["app"])) {
    if (!rel.endsWith("/page.tsx") && rel !== "app/page.tsx") continue
    const source = readFileSync(join(REPO_ROOT, rel), "utf8")
    const match = /page="([^"]+)"/.exec(source)
    if (!match) continue
    const type = pageLabel(match[1]!)
    if (type?.startsWith("details:")) files.add(rel)
  }
  return files
}

function resolveImport(from: string, specifier: string): string | null {
  if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return null
  const base = specifier.startsWith("@/")
    ? specifier.slice(2)
    : join(from, "..", specifier).replaceAll("\\", "/")
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    const candidate = `${base}${ext}`.replace(/^\.\//, "")
    try {
      readFileSync(join(REPO_ROOT, candidate))
      return candidate
    } catch {
      continue
    }
  }
  return null
}

function readRepo(rel: string, files?: Map<string, string>): string | null {
  if (files?.has(rel)) return files.get(rel) ?? null
  try {
    return readFileSync(join(REPO_ROOT, rel), "utf8")
  } catch {
    return null
  }
}

function fieldShown(text: string): boolean {
  return /Editor|FieldsEditor|<form[\s>]|TextField|SaveRow|LongTextField|SelectField|TickField|DateOfBirthField|<input|<textarea|<select|ControlledContactDetailsFields/.test(text)
}

function detailsShown(text: string): boolean {
  return /ReadOnly|DetailList|DetailLine|<p[\s>]/.test(text)
}

function tagName(node: ts.JsxOpeningLikeElement | ts.JsxOpeningElement): string {
  const text = node.tagName.getText()
  return text.includes(".") ? text.split(".").pop()! : text
}

function swapInsideCard(parsed: ParsedSource): boolean {
  let found = false
  const visit = (node: ts.Node, cardDepth: number) => {
    let depth = cardDepth
    if (ts.isJsxElement(node) && SWAP_CARDS.has(tagName(node.openingElement))) {
      depth += 1
    }
    if (ts.isConditionalExpression(node) && depth > 0) {
      const condition = node.condition.getText()
      const swapCondition = /\b(editing|isEditing|open)\b/.test(condition) || /mode\s*===\s*["']edit["']/.test(condition)
      const whenTrue = node.whenTrue.getText()
      const whenFalse = node.whenFalse.getText()
      if (
        swapCondition &&
        ((fieldShown(whenTrue) && detailsShown(whenFalse)) ||
          (fieldShown(whenFalse) && detailsShown(whenTrue)))
      ) {
        found = true
      }
    }
    if (ts.isBinaryExpression(node) && depth > 0 && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
      if (fieldShown(node.right.getText()) || detailsShown(node.right.getText())) {
        // paired later
      }
    }
    ts.forEachChild(node, (child) => visit(child, depth))
  }
  visit(parsed.sf, 0)
  if (found) return true

  // {open && <TextField />}{!open && <p />}
  const source = parsed.source
  if (
    /\{[^}]*&&\s*<[^>]*(TextField|input|textarea|select)/.test(source) &&
    /\{[^}]*&&\s*<(p|DetailList|DetailLine)/.test(source)
  ) {
    const parsedAgain = parsed
    let depthHit = false
    const walk = (node: ts.Node, cardDepth: number) => {
      let depth = cardDepth
      if (ts.isJsxElement(node) && SWAP_CARDS.has(tagName(node.openingElement))) depth += 1
      if (depth > 0 && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        depthHit = true
      }
      ts.forEachChild(node, (child) => walk(child, depth))
    }
    walk(parsedAgain.sf, 0)
    if (depthHit) return true
  }
  return found
}

export function checkFoldEditSource(
  rel: string,
  source: string,
  options?: { detailsPage?: boolean; files?: Map<string, string> },
): string[] {
  if (!/\.(ts|tsx)$/.test(rel) || isSelftest(rel) || rel === "components/shared/save-form.tsx") return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const elements = collectJsxElements(parsed)

  for (const element of elements) {
    if (!BUTTONS.has(element.realName)) continue
    // LS-7: "Show more" brings the next 50 rows of a list. It folds nothing.
    if (rel === "components/shared/record-list/list-more.tsx") continue
    if (buttonWordsOf(parsed, element).some((word) => FOLD_WORDS.test(word))) {
      hits.push(`${rel}: fold words on a button`)
    }
  }

  for (const element of elements) {
    if (
      (element.realName === "form" || element.realName === "SaveForm") &&
      ancestorNamed(element, CARDS) &&
      !ancestorNamed(element, new Set(["SidePanel"]))
    ) {
      if (options?.detailsPage && !isActionOnlyForm(parsed, element)) {
        hits.push(`${rel}: editing form inside a card`)
      }
    }
  }


  if (swapInsideCard(parsed)) {
    hits.push(`${rel}: card swaps details for fields`)
  }

  if (rel !== CONTACT_OWNER) {
    const labels = elements
      .filter((element) => element.realName === "TextField")
      .map((element) => {
        const label = attribute(element, "label")
        return label.status === "known" ? label.value : ""
      })
    if (
      labels.includes("First name") &&
      labels.includes("Last name") &&
      labels.includes("Preferred name") &&
      (labels.includes("Date of birth") || labels.includes("Address"))
    ) {
      hits.push(`${rel}: second list of contact fields`)
    }
  }

  return [...new Set(hits)]
}

const PLANTS: { name: string; rel: string; source: string; reason: string; detailsPage?: boolean }[] = [
  {
    name: "expand button",
    rel: "components/broken.tsx",
    source: `export function P() { return <button>Expand</button> }`,
    reason: "fold words on a button",
  },
  {
    name: "collapse button",
    rel: "components/broken.tsx",
    source: `export function P() { return <button>Collapse ⌃</button> }`,
    reason: "fold words on a button",
  },
  {
    name: "show more button",
    rel: "components/broken.tsx",
    source: `export function P() { return <Button>Show more</Button> }`,
    reason: "fold words on a button",
  },
  {
    name: "show less button",
    rel: "components/broken.tsx",
    source: `export function P() { return <CardCornerButton>Show less</CardCornerButton> }`,
    reason: "fold words on a button",
  },
  {
    name: "form in details card",
    rel: "app/clients/[client_id]/page.tsx",
    source: `import { SectionCard } from "@/components/shared/section-card"\nexport default function Page() { return <SectionCard title="A"><form><input name="x" /><button type="submit">Save</button></form></SectionCard> }`,
    reason: "editing form inside a card",
    detailsPage: true,
  },
  {
    name: "swap details for fields",
    rel: "components/broken.tsx",
    source: `import { CardGroup } from "@/components/shared/section-card"\nexport function P({ editing }: { editing: boolean }) { return <CardGroup>{editing ? <Editor /> : <ReadOnly />}</CardGroup> }\nfunction Editor() { return null }\nfunction ReadOnly() { return null }`,
    reason: "card swaps details for fields",
  },
  {
    name: "second contact list",
    rel: "components/broken-contact.tsx",
    source: `import { TextField } from "@/components/shared/fields"\nexport function P() { return <><TextField id="a" label="First name" /><TextField id="b" label="Last name" /><TextField id="c" label="Preferred name" /><TextField id="d" label="Date of birth" /></> }`,
    reason: "second list of contact fields",
  },
  {
    name: "collapse ternary button",
    rel: "components/broken.tsx",
    source: `export function P({ open }: { open: boolean }) { return <Button>{open ? "Collapse" : "Expand"}</Button> }`,
    reason: "fold words on a button",
  },
  {
    name: "collapse word in a variable",
    rel: "components/broken.tsx",
    source: `export function P() { const w = "Collapse"; return <Button>{w}</Button> }`,
    reason: "fold words on a button",
  },
  {
    name: "text field swap in card group",
    rel: "components/broken.tsx",
    source: `import { CardGroup } from "@/components/shared/section-card"\nimport { TextField } from "@/components/shared/fields"\nexport function P({ editing }: { editing: boolean }) { return <CardGroup>{editing ? <TextField id="a" label="A" /> : <p>Shown</p>}</CardGroup> }`,
    reason: "card swaps details for fields",
  },
  {
    name: "mode edit swap in section card",
    rel: "components/broken.tsx",
    source: `import { SectionCard } from "@/components/shared/section-card"\nimport { TextField } from "@/components/shared/fields"\nexport function P({ mode }: { mode: string }) { return <SectionCard title="A">{mode === "edit" ? <TextField id="a" label="A" /> : <p>Shown</p>}</SectionCard> }`,
    reason: "card swaps details for fields",
  },
  {
    name: "open and not open",
    rel: "components/broken.tsx",
    source: `import { CardGroup } from "@/components/shared/section-card"\nimport { TextField } from "@/components/shared/fields"\nexport function P({ open }: { open: boolean }) { return <CardGroup>{open && <TextField id="a" label="A" />}{!open && <p>Shown</p>}</CardGroup> }`,
    reason: "card swaps details for fields",
  },
  {
    name: "second contact list without date of birth",
    rel: "components/broken-contact.tsx",
    source: `import { TextField } from "@/components/shared/fields"\nexport function P() { return <><TextField id="a" label="First name" /><TextField id="b" label="Last name" /><TextField id="c" label="Preferred name" /><TextField id="d" label="Phone" /><TextField id="e" label="Address" /></> }`,
    reason: "second list of contact fields",
  },
  {
    name: "show more in a variable",
    rel: "components/broken.tsx",
    source: `export function P() { const label = "Show more"; return <CardEditButton>{label}</CardEditButton> }`,
    reason: "fold words on a button",
  },
  {
    name: "aria expand",
    rel: "components/broken.tsx",
    source: `export function P() { return <Button aria-label="Expand">Open</Button> }`,
    reason: "fold words on a button",
  },
]

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkFoldEditSource(plant.rel, plant.source, { detailsPage: plant.detailsPage })
  if (!hits.some((hit) => hit.includes(plant.reason))) {
    missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
  }
}

const graph = new Map<string, string>([
  [
    "app/clients/[client_id]/page.tsx",
    `import { ClientCards } from "@/components/clients/client-cards"\nexport default function Page() { return <ClientCards /> }`,
  ],
  [
    "components/clients/client-cards.tsx",
    `import { FoldingCard } from "@/components/shared/section-card"\nimport { TextField } from "@/components/shared/fields"\nexport function ClientCards() { return <FoldingCard page="/clients/[client_id]" title="A"><form><TextField id="n" label="Name" /><button type="submit">Save</button></form></FoldingCard> }`,
  ],
])
const graphHits = checkFoldEditSource(
  "app/clients/[client_id]/page.tsx",
  graph.get("app/clients/[client_id]/page.tsx")!,
  { detailsPage: true, files: graph },
)
const cardHits = checkFoldEditSource(
  "components/clients/client-cards.tsx",
  graph.get("components/clients/client-cards.tsx")!,
  { detailsPage: true, files: graph },
)
if (![...graphHits, ...cardHits].some((hit) => hit.includes("editing form inside a card"))) {
  missed.push(`form in imported folding card: ${[...graphHits, ...cardHits].join(" | ") || "no hit"}`)
}

assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)
console.log(`plants caught: ${PLANTS.length + 1}`)

const actionOnly = checkFoldEditSource(
  "app/clients/[client_id]/page.tsx",
  `import { SectionCard } from "@/components/shared/section-card"\nexport default function Page() { return <SectionCard title="A"><form action="/x"><button type="submit">Add session note</button></form></SectionCard> }`,
  { detailsPage: true },
)
assert.deepEqual(actionOnly, [], "a one-button action form is not an editing form")

const detailsPages = detailsPageFiles()
const offenders: string[] = []
const reached = new Set<string>()

function follow(rel: string) {
  if (reached.has(rel)) return
  reached.add(rel)
  const source = readRepo(rel)
  if (!source) return
  offenders.push(...checkFoldEditSource(rel, source, { detailsPage: true }))
  const parsed = parseSource(rel, source)
  for (const binding of collectImports(parsed)) {
    const target = resolveImport(rel, binding.specifier)
    if (target) follow(target)
  }
}

for (const rel of walkRepoFiles(["app", "components"])) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  offenders.push(...checkFoldEditSource(rel, source, { detailsPage: detailsPages.has(rel) }))
}

for (const page of detailsPages) follow(page)

assert.deepEqual([...new Set(offenders)], [], [...new Set(offenders)].join("\n"))
console.log("fold-edit-guard.selftest.ts: ok")
