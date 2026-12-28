/**
 * Guard (PG-7): a card corner button holds a few short words. Longer ones would
 * push the heading off a phone. Reads code with the shared tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { cardCornerLook } from "@/lib/ui/button-look"
import {
  collectImports,
  parseSource,
  REPO_ROOT,
  resolveAllStaticStrings,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const CORNER = /^(CardEditLink|CardEditButton|CardCornerLink|CardCornerButton)$/
/** "Add funding approval" is the longest that fits beside a heading at 320 px. */
const LONGEST = 20

/** The words a corner button shows: written inside it or in children, joined up. */
function longLabels(rel: string, source: string): string[] {
  if (!/CardEdit|CardCorner/.test(source)) return []
  const parsed = parseSource(rel, source)
  const names = new Map(
    collectImports(parsed).map((binding) => [binding.local, binding.imported])
  )
  const isCorner = (tag: ts.Node) =>
    CORNER.test(names.get(tag.getText()) ?? tag.getText())
  const hits: string[] = []
  const check = (label: string) => {
    const words = label.replace(/\s+/g, " ").trim()
    if (words.length > LONGEST) {
      hits.push(`${rel}: "${words}" is too long for a card corner`)
    }
  }
  const wordsOf = (expression: ts.Expression): string[] => {
    if (ts.isTemplateExpression(expression)) {
      return [
        expression.head.text +
          expression.templateSpans.map((span) => `0${span.literal.text}`).join(""),
      ]
    }
    const resolved = resolveAllStaticStrings(expression, parsed)
    return resolved.status === "known" ? resolved.values : []
  }

  visit(parsed.sf, (node) => {
    if (ts.isJsxElement(node) && isCorner(node.openingElement.tagName)) {
      // Each choice of words is checked with the words around it.
      let labels = [""]
      for (const child of node.children) {
        const parts = ts.isJsxText(child)
          ? [child.text]
          : ts.isJsxExpression(child) && child.expression
            ? wordsOf(child.expression)
            : []
        if (parts.length > 0) {
          labels = labels.flatMap((label) => parts.map((part) => label + part))
        }
      }
      labels.forEach(check)
    }
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText() === "children" &&
      isCorner(node.parent.parent.tagName)
    ) {
      const value = node.initializer
      if (value && ts.isStringLiteral(value)) check(value.text)
      if (value && ts.isJsxExpression(value) && value.expression) {
        wordsOf(value.expression).forEach(check)
      }
    }
  })
  return hits
}

const PLANTS: Array<[string, string]> = [
  ["words", `const x = <CardEditButton type="submit">\n  Edit / Create new version\n</CardEditButton>`],
  ["a choice", `const x = <CardCornerLink href="/a">{plan ? "Open ›" : "Create a new treatment plan ›"}</CardCornerLink>`],
  ["another name", `import { CardEditLink as E } from "@/components/shared/card-corner"\nconst x = <E href="/a">Edit / Create new version</E>`],
  ["children", `const x = <CardEditLink href="/a" children="Edit / Create new version" />`],
  ["a template", "const x = <CardEditLink href=\"/a\">{`Edit or create version ${n}`}</CardEditLink>"],
  ["a constant", `const W = "Edit / Create new version"\nconst x = <CardEditLink href="/a">{W}</CardEditLink>`],
  ["split words", `const x = <CardEditLink href="/a">Edit or create {n} new version</CardEditLink>`],
]
for (const [name, source] of PLANTS) {
  assert.ok(longLabels("a.tsx", source).length > 0, `${name} must be caught`)
  console.log("planted fault caught:", name)
}
assert.deepEqual(longLabels("a.tsx", `const x = <CardEditButton>New version</CardEditButton>`), [])
assert.match(cardCornerLook, /whitespace-nowrap/, "corner words stay on one line")

const hits = walkRepoFiles(["app", "components"]).flatMap((rel) =>
  longLabels(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
)
assert.deepEqual(hits, [], hits.join("\n"))
console.log("card-corner-words.selftest.ts: ok")
