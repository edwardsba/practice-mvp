/**
 * Guard (PG-7): a card corner button holds a few short words. Longer ones would
 * push the heading off a phone. Reads code with the shared tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { cardCornerLook } from "@/lib/ui/button-look"
import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const CORNER = /^(CardEditLink|CardEditButton|CardCornerLink|CardCornerButton)$/
/** "Add funding approval" is the longest that fits beside a heading at 320 px. */
const LONGEST = 20

function longLabels(rel: string, source: string): string[] {
  if (!/CardEdit|CardCorner/.test(source)) return []
  const hits: string[] = []
  visit(parseSource(rel, source).sf, (node) => {
    if (!ts.isJsxElement(node) || !CORNER.test(node.openingElement.tagName.getText())) return
    visit(node, (child) => {
      const words = ts.isJsxText(child)
        ? child.text
        : ts.isStringLiteral(child) && !ts.isJsxAttribute(child.parent)
          ? child.text
          : ""
      const label = words.replace(/\s+/g, " ").trim()
      if (label.length > LONGEST) hits.push(`${rel}: "${label}" is too long for a card corner`)
    })
  })
  return hits
}

assert.equal(
  longLabels("a.tsx", `const x = <CardEditButton type="submit">\n  Edit / Create new version\n</CardEditButton>`).length,
  1
)
assert.equal(
  longLabels("a.tsx", `const x = <CardCornerLink href="/a">{plan ? "Open ›" : "Create a new treatment plan ›"}</CardCornerLink>`).length,
  1
)
assert.deepEqual(longLabels("a.tsx", `const x = <CardEditButton>New version</CardEditButton>`), [])
assert.match(cardCornerLook, /whitespace-nowrap/, "corner words stay on one line")
console.log("planted faults caught: 2")

const hits = walkRepoFiles(["app", "components"]).flatMap((rel) =>
  longLabels(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
)
assert.deepEqual(hits, [], hits.join("\n"))
console.log("card-corner-words.selftest.ts: ok")
