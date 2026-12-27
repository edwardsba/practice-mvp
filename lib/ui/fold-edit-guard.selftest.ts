/**
 * Guard (PG-4, PG-9, FM-13, PN-2): one arrow, one panel, one contact field list.
 * Fails by default. No page exceptions. Plants stay in memory.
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
  collectJsxVisibleText,
  parseSource,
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

function formOpening(element: JsxElementInfo) {
  return element.opening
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

function buttonWords(parsed: ParsedSource, element: JsxElementInfo): string {
  if (!element.opening || !("parent" in element.opening)) return ""
  const parent = element.opening.parent
  if (!parent || !("children" in parent)) return ""
  return collectJsxVisibleText({ ...parsed, sf: parsed.sf })
    .length
    ? ""
    : ""
}

function visibleOf(element: JsxElementInfo): string {
  if (!element.opening) return ""
  const parent = element.opening.parent
  if (!parent || !("children" in parent)) {
    const text = attribute(element, "children")
    return text.status === "known" ? text.value : ""
  }
  const bits: string[] = []
  for (const child of (parent as { children: readonly { kind?: number; text?: string; getText?: () => string }[] }).children ?? []) {
    if (typeof child.text === "string") bits.push(child.text)
  }
  return bits.join("").replace(/\s+/g, " ").trim()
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

function componentDrawsEditingForm(rel: string, seen: Set<string>): boolean {
  if (seen.has(rel)) return false
  seen.add(rel)
  let source: string
  try {
    source = readFileSync(join(REPO_ROOT, rel), "utf8")
  } catch {
    return false
  }
  const parsed = parseSource(rel, source)
  for (const element of collectJsxElements(parsed)) {
    if (element.realName !== "form") continue
    if (ancestorNamed(element, new Set(["SidePanel"]))) continue
    if (!isActionOnlyForm(parsed, element)) return true
  }
  return false
}

export function checkFoldEditSource(
  rel: string,
  source: string,
  options?: { detailsPage?: boolean },
): string[] {
  if (!/\.(ts|tsx)$/.test(rel) || isSelftest(rel)) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const elements = collectJsxElements(parsed)

  for (const element of elements) {
    if (!["button", "Button", "CardCornerButton", "CardEditButton"].includes(element.realName)) {
      continue
    }
    const words = visibleOf(element)
    if (FOLD_WORDS.test(words)) {
      hits.push(`${rel}: fold words on a button`)
    }
  }

  for (const element of elements) {
    if (element.realName === "form" && ancestorNamed(element, CARDS) && !ancestorNamed(element, new Set(["SidePanel"]))) {
      if (options?.detailsPage && !isActionOnlyForm(parsed, element)) {
        hits.push(`${rel}: editing form inside a card`)
      }
    }
  }

  if (options?.detailsPage) {
    const imports = collectImports(parsed)
    for (const element of elements) {
      if (!ancestorNamed(element, CARDS) || ancestorNamed(element, new Set(["SidePanel"]))) continue
      if (["form", "SectionCard", "FoldingCard", "CardGroup", "SidePanel"].includes(element.realName)) continue
      const binding = imports.find((item) => item.local === element.realName)
      if (!binding) continue
      const target = resolveImport(rel, binding.specifier)
      if (target && componentDrawsEditingForm(target, new Set())) {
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
      labels.includes("Date of birth")
    ) {
      hits.push(`${rel}: second list of contact fields`)
    }
  }

  return [...new Set(hits)]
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
    if (
      ts.isConditionalExpression(node) &&
      depth > 0 &&
      /\b(editing|isEditing)\b/.test(node.condition.getText())
    ) {
      const whenTrue = node.whenTrue.getText()
      const whenFalse = node.whenFalse.getText()
      const editor = /Editor|FieldsEditor|<form[\s>]|TextField|SaveRow/
      const details = /ReadOnly|DetailList|DetailLine/
      if (
        (editor.test(whenTrue) && details.test(whenFalse)) ||
        (editor.test(whenFalse) && details.test(whenTrue))
      ) {
        found = true
      }
    }
    ts.forEachChild(node, (child) => visit(child, depth))
  }
  visit(parsed.sf, 0)
  return found
}

void formOpening
void buttonWords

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
]

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkFoldEditSource(plant.rel, plant.source, { detailsPage: plant.detailsPage })
  if (!hits.some((hit) => hit.includes(plant.reason))) {
    missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
  }
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)
console.log(`plants caught: ${PLANTS.length}`)

const actionOnly = checkFoldEditSource(
  "app/clients/[client_id]/page.tsx",
  `import { SectionCard } from "@/components/shared/section-card"\nexport default function Page() { return <SectionCard title="A"><form action="/x"><button type="submit">Add session note</button></form></SectionCard> }`,
  { detailsPage: true },
)
assert.deepEqual(actionOnly, [], "a one-button action form is not an editing form")

const detailsPages = detailsPageFiles()
const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  const hits = checkFoldEditSource(rel, source, { detailsPage: detailsPages.has(rel) })
  offenders.push(...hits)
}

// Components drawn by a details page are checked with that page's label.
for (const page of detailsPages) {
  const source = readFileSync(join(REPO_ROOT, page), "utf8")
  const parsed = parseSource(page, source)
  for (const binding of collectImports(parsed)) {
    const target = resolveImport(page, binding.specifier)
    if (!target || detailsPages.has(target)) continue
    const hits = checkFoldEditSource(target, readFileSync(join(REPO_ROOT, target), "utf8"), {
      detailsPage: true,
    })
    offenders.push(...hits)
  }
}

assert.deepEqual([...new Set(offenders)], [], [...new Set(offenders)].join("\n"))
console.log("fold-edit-guard.selftest.ts: ok")
