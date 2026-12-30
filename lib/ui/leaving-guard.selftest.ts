/**
 * Guard (FM-17): one part asks before anything unsaved is lost. No page asks for
 * itself, watches the browser's Back, or takes a setting that lets it differ.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const LEAVING = "components/shared/leaving/"
/** Closing a panel leaves no page, so the panel asks with the same words. */
const SAME_WORDS = new Set([
  "components/ui/confirm-dialog.tsx",
  "components/shared/side-panel.tsx",
  "components/shared/record-panel/record-panel.tsx",
  "lib/ui/section-form-panel.ts",
])

function leavingFaults(rel: string, source: string): string[] {
  if (rel.startsWith(LEAVING) || rel.includes(".selftest.")) return []
  const faults: string[] = []
  if (/["'`]beforeunload["'`]|onbeforeunload/.test(source)) faults.push(`${rel}: watches the tab closing; use useUnsaved`)
  if (/["'`]popstate["'`]|onpopstate|history\s*\.\s*pushState/.test(source)) faults.push(`${rel}: watches the browser's Back; use useUnsaved`)
  if (/["'`>]\s*Discard (changes|your)/.test(source) && !SAME_WORDS.has(rel)) faults.push(`${rel}: asks for itself; use useUnsaved`)
  if (/\bdiscardChangesCopy\b/.test(source) && !SAME_WORDS.has(rel)) faults.push(`${rel}: asks for itself; use useUnsaved`)
  if (/<BackButton\b[^>]*\b(isDirty|discard\w*)=/.test(source)) faults.push(`${rel}: a back arrow with a question of its own`)
  // Only `usePageMove` opens another page from code. The router is left for `refresh`.
  const { sf } = parseSource(rel, source)
  const routers = new Set<string>()
  visit(sf, (node) => {
    if (ts.isImportSpecifier(node) && (node.propertyName ?? node.name).text === "useRouter" && node.propertyName) {
      faults.push(`${rel}: useRouter under another name`)
    }
    if (!ts.isCallExpression(node) || node.expression.getText(sf).split(".").at(-1) !== "useRouter") return
    const kept = node.parent
    if (ts.isVariableDeclaration(kept) && ts.isIdentifier(kept.name)) routers.add(kept.name.text)
    else if (!(ts.isPropertyAccessExpression(kept) && kept.name.text === "refresh")) faults.push(`${rel}: the router is taken apart`)
  })
  visit(sf, (node) => {
    if (ts.isIdentifier(node) && routers.has(node.text)) {
      const { parent } = node
      const isOwnName = (ts.isVariableDeclaration(parent) && parent.name === node) || ts.isArrayLiteralExpression(parent)
      const refreshes = ts.isPropertyAccessExpression(parent) && parent.expression === node && parent.name.text === "refresh"
      const isOther = (ts.isPropertyAccessExpression(parent) && parent.name === node) || ts.isPropertyAssignment(parent)
      if (!isOwnName && !refreshes && !isOther) faults.push(`${rel}: opens a page with the router; use usePageMove`)
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && /\blocation(\.href)?$/.test(node.left.getText(sf))) {
      faults.push(`${rel}: sets the address; use usePageMove`)
    }
    if (ts.isCallExpression(node) && /\blocation\.(assign|replace)$|\bhistory\.(back|go|forward)$/.test(node.expression.getText(sf))) {
      faults.push(`${rel}: moves the browser; use usePageMove`)
    }
  })
  return faults
}

const broken: Array<[string, string]> = [
  ["its own tab warning", `window.addEventListener("beforeunload", stop)`],
  ["its own Back warning", `window.addEventListener('popstate', ask)`],
  ["its own history entry", `window.history.pushState({}, "")`],
  ["its own words", `<ConfirmDialog title="Discard your answers?" />`],
  ["the shared words, asked by hand", `<ConfirmDialog {...discardChangesCopy()} />`],
  ["a back arrow that asks", `<BackButton page={page} isDirty={dirty} />`],
  ["a Cancel that just goes", `const router = useRouter(); const a = <Button onClick={() => router.push(cancelHref)}>Cancel</Button>`],
  ["a named handler", `const nav = useRouter(); function leave() { if (x) { y() } nav.replace(cancelHref) }`],
  ["a list row", `const router = useRouter(); const openItem = (item) => { if (item.href) router.push(item.href) }`],
  ["the router taken apart", `const { push } = useRouter()`],
  ["the router handed on", `const router = useRouter(); go(router)`],
  ["the router renamed", `import { useRouter as useNav } from "next/navigation"`],
  ["the address set", `window.location.href = url`],
  ["the address replaced", `window.location.assign(url)`],
]
for (const [name, source] of broken) {
  assert.equal(leavingFaults("app/broken/page.tsx", source).length > 0, true, `not caught: ${name}`)
}
assert.deepEqual(leavingFaults("app/ok/page.tsx", `<Button kind="secondary" href={cancelHref}>Cancel</Button>`), [])

const read = (rel: string) => readFileSync(join(REPO_ROOT, rel), "utf8")
const files = [...walkRepoFiles(["app", "components", "lib"])].filter((rel) => /\.tsx?$/.test(rel))
assert.ok(files.length > 500, "the whole app is read")
assert.deepEqual(files.flatMap((rel) => leavingFaults(rel, read(rel))), [])

assert.deepEqual(leavingFaults("app/ok/page.tsx", `const router = useRouter(); useEffect(() => { router.refresh() }, [router])`), [])

// Everything a person types in says when it isn't saved, and the question is drawn once.
assert.match(read("app/layout.tsx"), /<LeaveQuestion \/>/)
assert.deepEqual(files.filter((rel) => !rel.startsWith(LEAVING) && !rel.includes(".selftest.") && /<LeaveQuestion\b/.test(read(rel))), ["app/layout.tsx"])
const WRITES = [
  "components/shared/save-form.tsx",
  "components/shared/side-panel.tsx",
  "components/shared/document/draft-words.tsx",
  "components/assessments/practitioner-assessment-form.tsx",
  "components/assessments/form/questionnaire-practitioner-form.tsx",
  "components/assessments/form/client-questionnaire-form.tsx",
  "components/client-background/interview-page.tsx",
  "app/q/client-assessment-form.tsx",
]
for (const rel of WRITES) assert.match(read(rel), /\buseUnsaved\(/, `${rel}: says when something isn't saved`)

console.log(`leaving-guard.selftest.ts: ok, ${broken.length} plants caught`)
