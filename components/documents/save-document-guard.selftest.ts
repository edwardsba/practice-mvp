/**
 * Guard (DP-10): a document is saved one way, and what comes next happens on its
 * own page, never on the form. Every file in the app is checked.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const HOOK = "components/documents/use-save-document.ts"
const MENU = "components/shared/document-menu/document-menu.tsx"
const ADDRESS = "lib/ui/after-save.ts"
/** Shows a PDF before it's saved, so there is no address to download it from. */
const VIEWER = "components/documents/pdf-viewer.tsx"

function saveFaults(rel: string, source: string): string[] {
  const { sf } = parseSource(rel, source)
  const faults: string[] = []
  const fault = (what: string) => faults.push(`${rel}: ${what}`)
  const saves = new Set<string>()
  visit(sf, (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText(sf) === "useSaveDocument" &&
      ts.isIdentifier(node.name)
    ) {
      saves.add(node.name.text)
    }
  })
  visit(sf, (node) => {
    // A file handed to the browser by code.
    if (rel !== MENU && rel !== VIEWER) {
      if (ts.isPropertyAccessExpression(node) && node.name.text === "createObjectURL") {
        fault("makes its own download; the document's page does it")
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        /(\.|\[["'])download(["']\])?$/.test(node.left.getText(sf))
      ) {
        fault("makes its own download; the document's page does it")
      }
    }
    if (
      ts.isCallExpression(node) &&
      /\.setAttribute$/.test(node.expression.getText(sf)) &&
      /^["'`]download["'`]$/.test(node.arguments[0]?.getText(sf) ?? "")
    ) {
      fault("makes its own download; the document's page does it")
    }
    // The fault's own shape: a PDF and its file name handed back to a form.
    if (ts.isReturnStatement(node) && node.expression && ts.isObjectLiteralExpression(node.expression)) {
      const names = node.expression.properties.map((prop) => prop.name?.getText(sf))
      if (names.includes("pdfBase64") && names.includes("filename")) {
        fault("hands a PDF to a form to download; the document's page does it")
      }
    }
    // The preview's buttons.
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      node.tagName.getText(sf) === "DocumentPreviewModal"
    ) {
      const save = node.attributes.properties.find(
        (prop) => ts.isJsxAttribute(prop) && prop.name.getText(sf) === "save"
      )
      const given =
        save && ts.isJsxAttribute(save) && save.initializer && ts.isJsxExpression(save.initializer)
          ? (save.initializer.expression?.getText(sf) ?? "")
          : ""
      if (!saves.has(given)) fault("a preview whose save isn't from useSaveDocument")
    }
    // The server's half: a save that is told what comes next goes to the document's page.
    if (
      ts.isFunctionDeclaration(node) &&
      node.parameters.some((parameter) => parameter.type?.getText(sf) === "AfterSave") &&
      rel !== ADDRESS
    ) {
      const body = node.body?.getText(sf) ?? ""
      const name = node.name?.text
      if (!/afterSaveHref\([\s\S]*, next\)/.test(body) || !/redirect\(/.test(body)) {
        fault(`${name} doesn't lead to the saved document's page`)
      }
      visit(node, (inner) => {
        if (!ts.isReturnStatement(inner)) return
        const said = inner.expression
        if (
          !said ||
          !ts.isObjectLiteralExpression(said) ||
          said.properties.length !== 1 ||
          said.properties[0]!.name?.getText(sf) !== "error"
        ) {
          fault(`${name} hands something back to the form; only an error may go back`)
        }
      })
    }
    // Saving makes the version being edited an old one, so its edit page must still lead somewhere.
    if (
      ts.isIfStatement(node) &&
      /!\w+\.isActive\b|\.isActive\s*===?\s*false/.test(node.expression.getText(sf)) &&
      /\/edit\/page\.tsx$/.test(rel) &&
      /notFound\(\)/.test(node.thenStatement.getText(sf))
    ) {
      fault("an old version's edit page shows 404; open that version instead")
    }
    if (ts.isStringLiteralLike(node) && /[?&](openSend|next)=/.test(node.text)) {
      fault("writes the address itself; use afterSaveHref")
    }
    if (ts.isTemplateExpression(node) && /[?&](openSend|next)=/.test(node.getText(sf)) && rel !== ADDRESS && !/\/login/.test(node.getText(sf))) {
      fault("writes the address itself; use afterSaveHref")
    }
  })
  return faults
}

// Broken examples: each of these must be caught.
const PAGE = "app/clients/[client_id]/sample/[plan_id]/edit/page.tsx"
const FORM = "components/sample/form.tsx"
const ACTION = "app/sample/actions.ts"
const broken = [
  ["a hand-written download", FORM, `const url = URL.createObjectURL(blob)`],
  ["a download link", FORM, `a.download = "plan.pdf"`],
  ["a download link in brackets", FORM, `a["download"] = "plan.pdf"`],
  ["a download attribute", FORM, `a.setAttribute("download", name)`],
  ["a PDF for the form to download", ACTION, `export async function savePlanAndDownload(id: string) { return { pdfBase64, filename } }`],
  ["a 404 for an old version, said another way", PAGE, `if (plan.isActive === false) notFound()`],
  ["its own save", FORM, `const x = <DocumentPreviewModal save={{ open: mine }} />`],
  ["no save", FORM, `const x = <DocumentPreviewModal title="Review" />`],
  ["a save that stays on the form", ACTION, `export async function savePlan(id: string, next: AfterSave) { return { success: true } }`],
  ["a save that forgets what comes next", ACTION, "export async function savePlan(id: string, next: AfterSave) { redirect(`/plans/${id}`) }"],
  ["a PDF handed back", ACTION, "export async function savePlan(id: string, next: AfterSave) { if (id) return { error: '', pdf }; redirect(afterSaveHref(id, next)) }"],
  ["a 404 for an old version", PAGE, `if (!plan.isActive) { notFound() }`],
  ["a 404 for an old version, joined", PAGE, `if (!plan || !plan.isActive) notFound()`],
  ["its own address", ACTION, "redirect(`/plans/${id}?openSend=1`)"],
  ["its own plain address", ACTION, `redirect("/plans/1?next=download")`],
] as const
for (const [name, rel, source] of broken) {
  assert.ok(saveFaults(rel, source).length > 0, `${name} must be caught`)
}
for (const [rel, source] of [
  [FORM, `const save = useSaveDocument(savePlan); const x = <DocumentPreviewModal save={save} canSend />`],
  [ACTION, "export async function savePlan(id: string, next: AfterSave) { if (!id) { return { error: 'x' } } redirect(afterSaveHref(`/plans/${id}`, next)) }"],
  [PAGE, "if (!plan.isActive) { redirect(`/plans/${id}`) }"],
] as const) {
  assert.deepEqual(saveFaults(rel, source), [])
}

const files = [...walkRepoFiles(["app", "lib", "components"])].filter(
  (rel) => !/\.selftest\.tsx?$/.test(rel)
)
const read = (rel: string) => readFileSync(join(REPO_ROOT, rel), "utf8")
assert.deepEqual(files.flatMap((rel) => saveFaults(rel, read(rel))), [])
// The preview is saved through the hook, so the four documents must be using it.
assert.ok(files.includes(HOOK))
assert.equal(
  files.filter((rel) => rel !== HOOK && /\buseSaveDocument\(/.test(read(rel))).length,
  files.filter((rel) => /<DocumentPreviewModal\b/.test(read(rel))).length
)
console.log("save document guard: ok")
