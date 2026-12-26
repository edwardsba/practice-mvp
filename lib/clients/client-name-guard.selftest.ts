/**
 * Guard (TX-6): every client name is written in lib/clients/client-name.ts.
 * Fails when any other file joins a client's first and last name.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, walkRepoFiles } from "@/lib/ui/guard-tools"

const NAME_FILE = "lib/clients/client-name.ts"

function identText(node: ts.Node): string {
  return node.getText()
}

function looksLikeFirst(text: string): boolean {
  return /(?:^|[.])(?:client)?[Ff]irstName$/.test(text) || /clientFirstName$/.test(text)
}

function looksLikeLast(text: string): boolean {
  return /(?:^|[.])(?:client)?[Ll]astName$/.test(text) || /clientLastName$/.test(text)
}

function isClientName(text: string): boolean {
  return /client/i.test(text) || /snapshot\.client/.test(text)
}

function pairIsClient(first: string, last: string, rel: string): boolean {
  if (isClientName(first) || isClientName(last)) return true
  if (rel.includes("/clients/") || rel.startsWith("app/clients/") || rel.includes("client-record")) {
    return looksLikeFirst(first) && looksLikeLast(last)
  }
  return false
}

function collectJoins(rel: string, parsed: ReturnType<typeof parseSource>): string[] {
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isTemplateExpression(node)) {
      const texts = node.templateSpans.map((span) => identText(span.expression))
      const first = texts.find(looksLikeFirst)
      const last = texts.find(looksLikeLast)
      if (first && last && pairIsClient(first, last, rel)) {
        hits.push(`${rel}: a client first and last name are joined in a template`)
      }
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const texts: string[] = []
      const collectPlus = (part: ts.Node) => {
        if (ts.isBinaryExpression(part) && part.operatorToken.kind === ts.SyntaxKind.PlusToken) {
          collectPlus(part.left)
          collectPlus(part.right)
          return
        }
        texts.push(identText(part))
      }
      collectPlus(node)
      const first = texts.find(looksLikeFirst)
      const last = texts.find(looksLikeLast)
      if (first && last && pairIsClient(first, last, rel)) {
        hits.push(`${rel}: a client first and last name are joined with +`)
      }
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "join"
    ) {
      const target = node.expression.expression
      if (ts.isArrayLiteralExpression(target)) {
        const texts = target.elements.map((element) => identText(element))
        const first = texts.find(looksLikeFirst)
        const last = texts.find(looksLikeLast)
        if (first && last && pairIsClient(first, last, rel)) {
          hits.push(`${rel}: a client first and last name are joined with join`)
        }
      }
    }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const texts: string[] = []
      for (const child of node.children) {
        if (ts.isJsxExpression(child) && child.expression) texts.push(identText(child.expression))
      }
      const first = texts.find(looksLikeFirst)
      const last = texts.find(looksLikeLast)
      if (first && last && pairIsClient(first, last, rel)) {
        hits.push(`${rel}: a client first and last name are joined in JSX`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hits
}

export function checkClientNameSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel === NAME_FILE) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (rel === "lib/appointments/format.ts" && /formatClientNameLastFirst/.test(source)) {
    return [`${rel}: formatClientNameLastFirst writes a client name`]
  }
  if (/formatClientDisplayName|formatClientNameLastFirst/.test(source) && rel !== NAME_FILE) {
    return [`${rel}: an old client name helper is still used`]
  }
  return [...new Set(collectJoins(rel, parseSource(rel, source)))]
}

const brokenTemplateFirst = `export function n(client) { return \`\${client.firstName} \${client.lastName}\` }`
const brokenTemplateLast = `export function n(client) { return \`\${client.lastName}, \${client.firstName}\` }`
const brokenJsx = `export function n(client) { return <p>{client.firstName} {client.lastName}</p> }`
const brokenJoin = `export function n(client) { return [client.firstName, client.lastName].join(" ") }`
const brokenPlus = `export function n(client) { return client.firstName + " " + client.lastName }`
const brokenPrefixed = `export function n(row) { return \`\${row.clientFirstName} \${row.clientLastName}\` }`
const correct = `import { clientNameOnScreen } from "@/lib/clients/client-name"\nexport function n(client) { return clientNameOnScreen(client) }`
const professional = `export function n(professional) { return \`\${professional.firstName} \${professional.lastName}\` }`

assert.ok(checkClientNameSource("app/clients/page.tsx", brokenTemplateFirst).some((hit) => hit.includes("template")))
assert.ok(checkClientNameSource("app/clients/page.tsx", brokenTemplateLast).some((hit) => hit.includes("template")))
assert.ok(checkClientNameSource("app/clients/page.tsx", brokenJsx).some((hit) => hit.includes("JSX")))
assert.ok(checkClientNameSource("app/clients/page.tsx", brokenJoin).some((hit) => hit.includes("join")))
assert.ok(checkClientNameSource("app/clients/page.tsx", brokenPlus).some((hit) => hit.includes("+")))
assert.ok(checkClientNameSource("app/appointments/page.tsx", brokenPrefixed).some((hit) => hit.includes("template")))
assert.deepEqual(checkClientNameSource("app/clients/page.tsx", correct), [])
assert.deepEqual(checkClientNameSource("app/contacts/professionals/page.tsx", professional), [])
console.log("broken client name template:", checkClientNameSource("app/clients/page.tsx", brokenTemplateFirst).join(" | "))
console.log("broken client name last first:", checkClientNameSource("app/clients/page.tsx", brokenTemplateLast).join(" | "))
console.log("broken client name JSX:", checkClientNameSource("app/clients/page.tsx", brokenJsx).join(" | "))
console.log("broken client name join:", checkClientNameSource("app/clients/page.tsx", brokenJoin).join(" | "))
console.log("broken client name plus:", checkClientNameSource("app/clients/page.tsx", brokenPlus).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkClientNameSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Client name guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("client-name-guard.selftest.ts: ok")
