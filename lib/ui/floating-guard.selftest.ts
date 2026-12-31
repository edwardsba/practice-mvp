/**
 * Guard (BT-14): nothing floats at the bottom of a page. Only a layer over the page
 * (panel, pop-up, full-size view, menu) is fixed to the screen, and its buttons sit
 * in its own strip. A header may stick to the top.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

/** The shared parts that draw a layer. A page is never one of these. */
const LAYERS = new Set([
  "components/ui/dialog.tsx",
  "components/ui/sheet.tsx",
  "components/shared/side-panel.tsx",
  "components/shared/full-size/full-size-view.tsx",
  "components/client-background/tree-add-control.tsx",
  // MS-7: across the top for 6 seconds, with only × on it.
  "components/shared/messages/done-banner.tsx",
  // The look of the date picker, which opens over the page.
  "lib/ui/field-look.ts",
])

function floatingFaults(rel: string, source: string): string[] {
  if (LAYERS.has(rel) || rel.includes(".selftest.")) return []
  const faults: string[] = []
  const { sf } = parseSource(rel, source)
  const isClassText = (node: ts.Node): boolean => {
    // "fixed" is also an ordinary word: read it only where classes are written.
    for (let up: ts.Node | undefined = node.parent; up; up = up.parent) {
      if (ts.isJsxAttribute(up)) return /class/i.test(up.name.getText(sf))
      if (ts.isCallExpression(up)) {
        if (/^(cn|cva|clsx)$/.test(up.expression.getText(sf))) return true
        return false
      }
    }
    return false
  }
  visit(sf, (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const names = node.text.split(/\s+/).map((token) => token.split(":").at(-1)!.replace(/^!|!$/g, ""))
      // Classes kept in a constant say so by what stands beside them.
      const besideAPlace = names.some((name) => /^-?(inset|top|bottom|left|right|z)-/.test(name))
      if (names.includes("fixed") && (isClassText(node) || besideAPlace)) faults.push(`${rel}: fixed to the screen`)
      if (names.includes("sticky") && names.some((name) => /^-?(bottom|inset-y|inset)-/.test(name))) {
        faults.push(`${rel}: sticks to the bottom`)
      }
    }
    if (ts.isPropertyAssignment(node) && /^["']?position["']?$/.test(node.name.getText(sf))) {
      const written = node.initializer.getText(sf)
      if (/fixed/.test(written)) faults.push(`${rel}: fixed to the screen`)
      if (/sticky/.test(written) && ts.isObjectLiteralExpression(node.parent) && /\bbottom\b/.test(node.parent.getText(sf))) {
        faults.push(`${rel}: sticks to the bottom`)
      }
    }
  })
  return faults
}

const broken: Array<[string, string]> = [
  ["a bar at the bottom", `const a = <div className="fixed inset-x-0 bottom-0 z-30 border-t"><Button>Start</Button></div>`],
  ["only on a phone", `const a = <div className="max-sm:fixed bottom-0" />`],
  ["the class on its own", `const a = <div className={cn("p-4", open && "fixed")} />`],
  ["kept in a constant", `const bar = "fixed bottom-0 w-full"`],
  ["built from parts", "const a = <div className={`fixed ${place}`} />"],
  ["stuck to the bottom", `const a = <div className="sticky bottom-0 bg-background" />`],
  ["written as a style", `const a = <div style={{ position: "fixed", bottom: 0 }} />`],
  ["stuck, as a style", `const a = <div style={{ position: "sticky", bottom: 0 }} />`],
]
for (const [name, source] of broken) {
  assert.equal(floatingFaults("app/broken/page.tsx", source).length > 0, true, `not caught: ${name}`)
}
for (const fine of [
  `const a = <div className="sticky top-0 z-20 border-b" />`,
  `const a = <table className="table-fixed" />`,
  `const words = "A fixed set of answers"`,
]) {
  assert.deepEqual(floatingFaults("app/ok/page.tsx", fine), [])
}

const read = (rel: string) => readFileSync(join(REPO_ROOT, rel), "utf8")
const files = [...walkRepoFiles(["app", "components", "lib"])].filter((rel) => /\.tsx?$/.test(rel))
assert.ok(files.length > 500, "the whole app is read")
assert.deepEqual(files.flatMap((rel) => floatingFaults(rel, read(rel))), [])
for (const rel of LAYERS) assert.match(read(rel), /\bfixed\b/, `${rel}: no longer a layer; take it off the list`)
assert.doesNotMatch(read("app/globals.css"), /position:\s*(fixed|sticky)|@apply[^;]*\b(fixed|sticky)\b/)

console.log(`floating-guard.selftest.ts: ok, ${broken.length} plants caught`)
