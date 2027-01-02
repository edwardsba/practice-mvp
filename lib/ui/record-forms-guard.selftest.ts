/**
 * Guard (PN-1, PN-2): every New and Edit form that isn't longer writing opens in the
 * side panel, from one list of record types. Fails by default. No page exceptions.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { MOVED_FORMS } from "@/lib/navigation/moved-forms"
import { readPanel } from "@/lib/navigation/panel-url"
import { listRegistryEntries } from "@/lib/navigation/page-registry"
import {
  REPO_ROOT,
  collectImports,
  collectJsxElements,
  parseSource,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const HINT =
  "Read docs/design-guide.md, PN-1 and PN-2. A form is an entry in components/shared/record-panel/record-types.tsx, and pages link to it with panelHref."

const REGISTRY = "components/shared/record-panel/record-types.tsx"
const FRAME = "components/app-shell.tsx"
const HOST = "components/shared/record-panel/panel-host.tsx"
const ADDRESSES = new Set(["lib/navigation/panel-url.ts", "lib/navigation/moved-forms.ts"])

/** The forms on the list, read from the list itself, so a new one is covered too. */
function recordForms(registry: string): Map<string, string> {
  return new Map(
    collectImports(parseSource(REGISTRY, registry))
      .filter((item) => /Form$/.test(item.imported) && item.specifier.startsWith("@/components/"))
      .map((item) => [item.specifier.replace("@/", ""), item.imported])
  )
}
const FORMS = recordForms(readFileSync(join(REPO_ROOT, REGISTRY), "utf8"))

/** What those forms save with, read from the forms. Another form that used one would be a second copy. */
const SAVES = new Set(
  [...FORMS.keys(), REGISTRY.replace(".tsx", "")].flatMap((file) =>
    collectImports(parseSource(file, readFileSync(join(REPO_ROOT, `${file}.tsx`), "utf8")))
      .filter((item) => /actions/.test(item.specifier) && /^(upsert|save|create|update)[A-Z]/.test(item.imported))
      .map((item) => item.imported)
  )
)

const OLD = MOVED_FORMS.map(
  ([from]) =>
    new RegExp(`^(?:https?://[^/]+)?${from.replace(/:id\([^)]*\)|:\w+/g, "[^/?#]+")}/?(?:[?#].*)?$`)
)

/** Text with what is worked out later standing in as one piece: `/claims/${id}/edit`. */
function addresses(parsed: ReturnType<typeof parseSource>): string[] {
  const found: string[] = []
  const consts = new Map<string, ts.Expression>()
  visit(parsed.sf, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) consts.set(node.name.text, node.initializer)
  })
  const text = (node: ts.Expression): string => {
    if (ts.isStringLiteralLike(node)) return node.text
    if (ts.isIdentifier(node)) {
      const held = consts.get(node.text)
      return held && ts.isStringLiteralLike(held) ? held.text : "x"
    }
    if (ts.isTemplateExpression(node)) {
      return node.head.text + node.templateSpans.map((span) => text(span.expression) + span.literal.text).join("")
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      return text(node.left) + text(node.right)
    }
    return "x"
  }
  visit(parsed.sf, (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node) || ts.isBinaryExpression(node)) found.push(text(node))
  })
  return found
}

function importedFile(rel: string, specifier: string): string {
  if (specifier.startsWith("@/")) return specifier.slice(2)
  return specifier.startsWith(".") ? join(rel, "..", specifier) : specifier
}

export function checkRecordForms(rel: string, source: string): string[] {
  if (/\.selftest\.tsx?$/.test(rel)) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []

  if (rel !== REGISTRY) {
    visit(parsed.sf, (node) => {
      const specifier =
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier
          ? node.moduleSpecifier
          : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
            ? node.arguments[0]
            : null
      if (!specifier || !ts.isStringLiteralLike(specifier)) return
      const file = importedFile(rel, specifier.text).replace(/\.tsx?$/, "")
      // Its types may be shared. Its form may not.
      if (ts.isImportDeclaration(node) && node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword) return
      if (FORMS.has(file)) hits.push(`${rel}: ${FORMS.get(file)} drawn outside the record panel`)
      if (file === HOST.replace(".tsx", "") && rel !== FRAME) hits.push(`${rel}: a second panel host`)
    })
    if (!FORMS.has(rel.replace(/\.tsx?$/, ""))) {
      for (const item of collectImports(parsed)) {
        if (SAVES.has(item.imported) && /actions/.test(item.specifier)) hits.push(`${rel}: ${item.imported} saves from a second form`)
      }
    }
    // A form with the panel's buttons that isn't on the list has nowhere to be drawn.
    const usesParts = collectImports(parsed).some((item) => /record-panel\/(record-form-buttons|use-saved-record)$/.test(item.specifier))
    if (usesParts && !FORMS.has(rel.replace(/\.tsx?$/, ""))) hits.push(`${rel}: a record form that isn't on the list`)
  }

  if (!ADDRESSES.has(rel)) {
    for (const address of new Set(addresses(parsed))) {
      if (OLD.some((old) => old.test(address))) hits.push(`${rel}: ${address} is a page that is gone`)
      if (/[?&]panel=/.test(address)) hits.push(`${rel}: a panel address written by hand`)
    }
    visit(parsed.sf, (node) => {
      if (
        ts.isPropertyAssignment(node) &&
        /^["']?panel["']?$/.test(node.name.getText()) &&
        ts.isStringLiteralLike(node.initializer) &&
        readPanel(new URLSearchParams({ panel: node.initializer.text, id: "x" }))
      ) {
        hits.push(`${rel}: a panel address written by hand`)
      }
      if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return
      const [first] = node.arguments
      if (["set", "append"].includes(node.expression.name.text) && first && ts.isStringLiteralLike(first) && first.text === "panel") {
        hits.push(`${rel}: a panel address written by hand`)
      }
    })
  }

  // A New or Edit page is for longer writing, an assessment, or a page of cards.
  const page = /^app(\/.*)\/page\.tsx$/.exec(rel)?.[1]
  if (page && /\/(new|edit|add|create|update|change)(\/|$)/.test(page)) {
    const type = listRegistryEntries().find((entry) => entry.route === page)?.type
    if (!type || !/^(document:write|assessment:fill|details:section)$/.test(type)) {
      hits.push(`${rel}: a New or Edit page of its own`)
    }
    if (type !== "assessment:fill" && collectJsxElements(parsed).some((item) => /^(SaveForm|form)$/.test(item.realName))) {
      hits.push(`${rel}: a form written straight on a page`)
    }
  }
  return hits
}

const PLANTS: [name: string, rel: string, source: string, reason: string][] = [
  ["form on a page", "app/funding/claims/broken/page.tsx", `import { ClaimForm } from "@/components/funding/claim-form"`, "ClaimForm drawn outside"],
  ["form renamed", "components/broken.tsx", `import { FundingApprovalForm as F } from "@/components/funding/funding-approval-form"`, "FundingApprovalForm drawn outside"],
  ["form by a short path", "components/funding/broken.tsx", `import { ClaimForm } from "./claim-form"`, "ClaimForm drawn outside"],
  ["form asked for later", "components/broken.tsx", `const F = await import("@/components/contacts/professional-form")`, "ProfessionalForm drawn outside"],
  ["form passed on", "components/broken.ts", `export { PracticeForm } from "@/components/practitioner/practice-form"`, "PracticeForm drawn outside"],
  ["a form off the list", "components/broken-form.tsx", `import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"`, "isn't on the list"],
  ["second host", "app/broken/page.tsx", `import { PanelHost } from "@/components/shared/record-panel/panel-host"`, "second panel host"],
  ["old new page", "components/broken.tsx", `const a = <Button href="/funding/claims/new?client_id=1">Add</Button>`, "a page that is gone"],
  ["old edit page", "components/broken.tsx", "const a = `/funding/approvals/${id}/edit`", "a page that is gone"],
  ["old edit page, added up", "components/broken.tsx", `const a = "/contacts/professionals/" + id + "/edit"`, "a page that is gone"],
  ["old emergency contact page", "lib/broken.ts", "const a = `/clients/${a}/emergency-contacts/${b}/edit`", "a page that is gone"],
  ["address by hand", "components/broken.tsx", "const a = `/calendar?panel=appointment&id=${id}`", "written by hand"],
  ["address by hand, in parts", "components/broken.tsx", `params.set("panel", "new-claim")`, "written by hand"],
  ["address by hand, as a list", "components/broken.tsx", `const a = new URLSearchParams({ panel: "edit-claim", id })`, "written by hand"],
  ["address by hand, as a query", "components/broken.tsx", `const a = <Link href={{ pathname, query: { panel: "edit-practice" } }} />`, "written by hand"],
  ["old new page, held first", "components/broken.tsx", "const base = \"/funding/claims\"\nconst a = `${base}/new`", "a page that is gone"],
  ["a page with another name", "app/funding/claims/create/page.tsx", `export default function Page() { return null }`, "a New or Edit page"],
  ["a second copy of a form", "components/broken-claim.tsx", `import { upsertClaim } from "@/lib/actions/funding"`, "saves from a second form"],
  ["old Edit client page", "components/broken.tsx", "const a = `/clients/${id}/edit?open=communication`", "a page that is gone"],
  ["a new page of its own", "app/broken/new/page.tsx", `export default function Page() { return null }`, "a New or Edit page"],
  ["a form on a longer page", "app/settings/email-templates/new/page.tsx", `export default function Page() { return <SaveForm action={a} /> }`, "straight on a page"],
]
for (const [name, rel, source, reason] of PLANTS) {
  const hits = checkRecordForms(rel, source)
  assert.ok(hits.some((hit) => hit.includes(reason)), `broken ${name} not caught: ${hits.join(" | ") || "no hit"}`)
}
assert.deepEqual(checkRecordForms("components/ok.tsx", "const a = panelHref(`/funding/claims/${id}`, \"edit-claim\", { id })"), [])
assert.ok(FORMS.size >= 12, "the list of forms was read")

const files = walkRepoFiles(["app", "components", "lib"])
assert.ok(files.length > 500, "the app's files were read")
const offenders = files.flatMap((rel) => {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  return checkRecordForms(rel, source)
})
assert.deepEqual(offenders, [], `${offenders.join("\n")}\n${HINT}`)
console.log(`record-forms-guard.selftest.ts: ok (${PLANTS.length} broken plants caught, ${files.length} files)`)
