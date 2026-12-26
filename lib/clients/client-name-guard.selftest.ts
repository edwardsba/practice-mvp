/**
 * Guard (TX-6): every client name is written in lib/clients/client-name.ts.
 * Any first name and last name put together outside that file fails,
 * whatever the variable is called. Other people's names are allowed by
 * file and expression, each with whose name it is.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, walkRepoFiles } from "@/lib/ui/guard-tools"

const NAME_FILE = "lib/clients/client-name.ts"

/** Other people's names, and PDF file names. File and expression, with whose name it is. */
const ALLOWED: { file: string; expression: string; whose: string }[] = [
  { file: "app/contacts/professionals/page.tsx", expression: "`${professional.lastName}, ${professional.firstName}`", whose: "a professional" },
  { file: "lib/contacts/format.ts", expression: "`${title.trim()} ${lastName}, ${firstName}`", whose: "a professional" },
  { file: "lib/contacts/format.ts", expression: "`${lastName}, ${firstName}`", whose: "a professional" },
  { file: "lib/practitioner/format.ts", expression: "nameParts.filter(Boolean).join(\" \")", whose: "a practitioner" },
  { file: "lib/practitioner/format.ts", expression: "[firstName, profile.lastName.trim()].filter(Boolean).join(\" \")", whose: "a practitioner" },
  { file: "lib/practitioner/format.ts", expression: "[profile.firstName.trim(), profile.lastName.trim()] .filter(Boolean) .join(\" \")", whose: "a practitioner" },
  { file: "lib/assessments/form-lists.ts", expression: "[entry.firstName?.trim(), entry.lastName?.trim()] .filter(Boolean) .join(\" \")", whose: "another person on an assessment" },
  { file: "lib/client-background/professionals.ts", expression: "[professional.title?.trim(), professional.firstName.trim(), professional.lastName.trim()] .filter(Boolean) .join(\" \")", whose: "a professional" },
  { file: "lib/client-background/history-tree.ts", expression: "[professional.title?.trim(), professional.firstName.trim(), professional.lastName.trim()].filter(Boolean).join(\" \")", whose: "a professional" },
  { file: "lib/reports/generate-background-report.ts", expression: "[referral.title?.trim(), referral.firstName.trim(), referral.lastName.trim()].filter(Boolean).join(\" \")", whose: "a referrer" },
  { file: "lib/reports/load-background-report-source.ts", expression: "[practitioner.firstName.trim(), practitioner.lastName.trim()].filter(Boolean).join(\" \")", whose: "a practitioner" },
  { file: "lib/actions/intake-link.ts", expression: "[row.title, row.firstName, row.lastName] .map((part) => part?.trim()) .filter(Boolean) .join(\" \")", whose: "a professional" },
  { file: "lib/actions/intake-link.ts", expression: "[row.title, row.firstName, row.lastName].filter(Boolean).join(\" \")", whose: "a professional" },
  { file: "lib/actions/intake-link.ts", expression: "[pro?.title, pro?.firstName, pro?.lastName] .filter(Boolean) .join(\" \")", whose: "a professional" },
  { file: "components/funding/funding-approval-form.tsx", expression: "[ referrer.title?.trim(), referrer.firstName.trim(), referrer.lastName.trim(), ] .filter(Boolean) .join(\" \")", whose: "a referrer" },
  { file: "lib/reports/filename.ts", expression: "`${datePrefix}_Confidential_${titleSlug}_${clientLastName}_${clientFirstName?.[0] ?? \"\"}.pdf`", whose: "a PDF file name" },
  { file: "lib/reports/filename-sage-sr-diagnostic.ts", expression: "`${datePrefix}_Confidential_${titleSlug}_${lastName}_${firstName?.[0] ?? \"\"}.pdf`", whose: "a PDF file name" },
  { file: "lib/treatment-plans/filename.ts", expression: "`${today}_Confidential_Treatment_Plan_v${versionNumber}_${lastName}_${firstName?.[0] ?? \"\"}.pdf`", whose: "a PDF file name" },
  { file: "lib/crisis-plan/filename.ts", expression: "`${today}_Confidential_Crisis_Plan_v${versionNumber}_${lastName}_${firstName?.[0] ?? \"\"}.pdf`", whose: "a PDF file name" },
  { file: "app/session-notes/actions.ts", expression: "`${note.sessionDate}_Confidential_Session_Note_${note.clientLastName}_${note.clientFirstName?.[0] ?? \"\"}.pdf`", whose: "a PDF file name" },
  { file: "app/api/session-notes/[session_note_id]/pdf/route.ts", expression: "`${note.sessionDate}_Confidential_Session_Note_${note.clientLastName}_${note.clientFirstName?.[0] ?? \"\"}.pdf`", whose: "a PDF file name" },
  { file: "app/funding/approvals/[approval_id]/page.tsx", expression: "`${approval.referrerLastName}, ${approval.referrerFirstName}${ approval.referrerOrganisationName ? ` — ${approval.referrerOrganisationName}` : \"\" }`", whose: "a referrer" },
  { file: "components/report/report-document.tsx", expression: "[ snapshot.recipient?.title, snapshot.recipient?.firstName, snapshot.recipient?.lastName, ] .filter(Boolean) .join(\" \")", whose: "a referrer" },
  { file: "lib/reports/generate-pdf.ts", expression: "[ snapshot.recipient.title, snapshot.recipient.firstName, snapshot.recipient.lastName, ] .filter(Boolean) .join(\" \")", whose: "a referrer" },
  { file: "lib/client-background/intake-professional-name.ts", expression: "[parts.title, parts.firstName, parts.lastName] .map((part) => part?.trim()) .filter(Boolean) .join(\" \")", whose: "a professional" },
  { file: "lib/client-background/medication.ts", expression: "[ professional.title?.trim(), professional.firstName.trim(), professional.lastName.trim(), ] .filter(Boolean) .join(\" \")", whose: "a professional" },
  { file: "lib/funding/claims-page.ts", expression: "[ input.referrerTitle?.trim(), first, input.referrerLastName?.trim(), ] .filter(Boolean) .join(\" \")", whose: "a referrer" },
  { file: "lib/funding/referral.ts", expression: "[ input.referrer.title?.trim(), input.referrer.firstName.trim(), input.referrer.lastName.trim(), ] .filter(Boolean) .join(\" \")", whose: "a referrer" },
  { file: "lib/medical-contacts/rules.ts", expression: "[ professional.title?.trim(), professional.firstName.trim(), professional.lastName.trim(), ] .filter(Boolean) .join(\" \")", whose: "a professional" },
]

function endsWithName(name: string, suffix: "firstname" | "lastname"): boolean {
  return name.toLowerCase().endsWith(suffix)
}

function unwrap(expr: ts.Expression): ts.Expression {
  let current = expr
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression
  }
  if (ts.isCallExpression(current) && ts.isPropertyAccessExpression(current.expression) && current.expression.name.text === "trim") {
    return unwrap(current.expression.expression)
  }
  if (ts.isBinaryExpression(current) && (current.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || current.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
    return unwrap(current.left)
  }
  return current
}

type Bindings = {
  names: Map<string, "first" | "last">
  values: Map<string, ts.Expression>
}

function kindOf(expr: ts.Expression, bindings: Bindings): "first" | "last" | null {
  const inner = unwrap(expr)
  if (ts.isPropertyAccessExpression(inner) && endsWithName(inner.name.text, "firstname")) return "first"
  if (ts.isPropertyAccessExpression(inner) && endsWithName(inner.name.text, "lastname")) return "last"
  if (ts.isIdentifier(inner)) {
    const bound = bindings.names.get(inner.text)
    if (bound) return bound
    if (endsWithName(inner.text, "firstname")) return "first"
    if (endsWithName(inner.text, "lastname")) return "last"
    const value = bindings.values.get(inner.text)
    if (value) return kindOf(value, bindings)
  }
  if (ts.isPropertyAccessExpression(inner) && ts.isIdentifier(inner.expression)) {
    const value = bindings.values.get(inner.expression.text)
    if (value && ts.isObjectLiteralExpression(unwrap(value))) {
      for (const prop of (unwrap(value) as ts.ObjectLiteralExpression).properties) {
        if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name) && prop.name.text === inner.name.text) {
          return kindOf(prop.initializer, bindings)
        }
      }
    }
  }
  return null
}

function collectBindings(sf: ts.SourceFile): Bindings {
  const bindings: Bindings = { names: new Map(), values: new Map() }
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.initializer) {
      if (ts.isIdentifier(node.name)) bindings.values.set(node.name.text, node.initializer)
      if (ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          if (!ts.isIdentifier(element.name)) continue
          const prop = element.propertyName && ts.isIdentifier(element.propertyName) ? element.propertyName.text : element.name.text
          if (endsWithName(prop, "firstname") || endsWithName(element.name.text, "firstname")) bindings.names.set(element.name.text, "first")
          if (endsWithName(prop, "lastname") || endsWithName(element.name.text, "lastname")) bindings.names.set(element.name.text, "last")
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return bindings
}

function expressionsIn(node: ts.JsxElement | ts.JsxFragment): ts.Expression[] {
  const found: ts.Expression[] = []
  const visit = (inner: ts.Node) => {
    if (inner !== node && (ts.isJsxElement(inner) || ts.isJsxFragment(inner) || ts.isJsxSelfClosingElement(inner))) {
      // Nested tags still belong to this element. Keep walking their children, not their attributes.
    }
    if (ts.isJsxAttribute(inner)) return
    if (ts.isJsxExpression(inner) && inner.expression) found.push(inner.expression)
    ts.forEachChild(inner, visit)
  }
  for (const child of node.children) visit(child)
  return found
}

function arrayExpressions(expr: ts.Expression, bindings: Bindings): ts.Expression[] {
  let current = unwrap(expr)
  if (ts.isIdentifier(current)) {
    const value = bindings.values.get(current.text)
    if (value) current = unwrap(value)
  }
  while (ts.isCallExpression(current) && ts.isPropertyAccessExpression(current.expression)) {
    const method = current.expression.name.text
    if (method === "filter" || method === "map") {
      current = unwrap(current.expression.expression)
      if (ts.isIdentifier(current)) {
        const value = bindings.values.get(current.text)
        if (value) current = unwrap(value)
      }
      continue
    }
    break
  }
  if (ts.isArrayLiteralExpression(current)) return [...current.elements].filter(ts.isExpression)
  return []
}

function hasPair(kinds: Array<"first" | "last" | null>): boolean {
  return kinds.includes("first") && kinds.includes("last")
}

function squash(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}

function allowed(rel: string, text: string): boolean {
  const node = squash(text)
  return ALLOWED.some((row) => row.file === rel && node === squash(row.expression))
}

export function checkClientNameSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel === NAME_FILE) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const bindings = collectBindings(parsed.sf)
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    let texts: ts.Expression[] | null = null
    let how = ""
    if (ts.isTemplateExpression(node)) {
      texts = node.templateSpans.map((span) => span.expression)
      how = "a template"
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const parts: ts.Expression[] = []
      const collect = (part: ts.Expression) => {
        if (ts.isBinaryExpression(part) && part.operatorToken.kind === ts.SyntaxKind.PlusToken) {
          collect(part.left)
          collect(part.right)
          return
        }
        parts.push(part)
      }
      collect(node)
      texts = parts
      how = "+"
    } else if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "join") {
      texts = arrayExpressions(node.expression.expression, bindings)
      how = "join"
    } else if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "concat") {
      texts = [node.expression.expression, ...node.arguments.filter(ts.isExpression)]
      how = "concat"
    } else if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      texts = expressionsIn(node)
      how = "JSX"
    }
    if (texts && hasPair(texts.map((expr) => kindOf(expr, bindings))) && !allowed(rel, node.getText())) {
      hits.push(`${rel}: a first name and last name are put together with ${how}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  if (/formatClientDisplayName|formatClientNameLastFirst/.test(source)) {
    hits.push(`${rel}: an old client name helper is still used`)
  }
  return [...new Set(hits)]
}

const brokenTemplateFirst = `export function n(client) { return \`\${client.firstName} \${client.lastName}\` }`
const brokenTemplateLast = `export function n(client) { return \`\${client.lastName}, \${client.firstName}\` }`
const brokenJsx = `export function n(client) { return <p>{client.firstName} {client.lastName}</p> }`
const brokenJoin = `export function n(client) { return [client.firstName, client.lastName].join(" ") }`
const brokenPlus = `export function n(client) { return client.firstName + " " + client.lastName }`
const brokenPrefixed = `export function n(row) { return \`\${row.clientFirstName} \${row.clientLastName}\` }`
const brokenShort = `export function n(c) { return <p>{c.lastName}, {c.firstName}</p> }`
const brokenDestructure = `export function n(client) { const { firstName, lastName } = client; return <p>{firstName} {lastName}</p> }`
const brokenFilterJoin = `export function n(client) { return [client.lastName, client.firstName].filter(Boolean).join(", ") }`
const brokenNested = `export function n(client) { return <p><b>{client.lastName}</b>, <span>{client.firstName}</span></p> }`
const brokenTrim = `export function n(client) { return \`\${client.firstName.trim()} \${client.lastName.trim()}\` }`
const brokenConstants = `export function n(client) { const first = client.firstName; const last = client.lastName; return \`\${first} \${last}\` }`
const brokenNullish = `export function n(client) { return \`\${client.firstName ?? ""} \${client.lastName || ""}\` }`
const brokenMapJoin = `export function n(client) { return [client.firstName, client.lastName].map((part) => part).join(" ") }`
const brokenHeldJoin = `export function n(client) { const parts = [client.firstName, client.lastName]; return parts.join(" ") }`
const brokenConcat = `export function n(client) { return client.firstName.concat(" ", client.lastName) }`
const correct = `import { clientNameOnScreen } from "@/lib/clients/client-name"\nexport function n(client) { return clientNameOnScreen(client) }`
const saving = `export function n(contact) { if (!contact.firstName.trim() || !contact.lastName.trim()) return }`
const fields = `export function n(client) { return <><input value={client.firstName} /><input value={client.lastName} /></> }`

assert.ok(checkClientNameSource("app/example.tsx", brokenTemplateFirst).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenTemplateLast).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenJsx).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenJoin).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenPlus).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenPrefixed).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenShort).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenDestructure).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenFilterJoin).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenNested).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenTrim).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenConstants).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenNullish).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenMapJoin).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenHeldJoin).length > 0)
assert.ok(checkClientNameSource("app/example.tsx", brokenConcat).length > 0)
assert.deepEqual(checkClientNameSource("app/example.tsx", correct), [])
assert.deepEqual(checkClientNameSource("app/example.tsx", saving), [])
assert.deepEqual(checkClientNameSource("app/example.tsx", fields), [])
console.log("broken short name:", checkClientNameSource("app/example.tsx", brokenShort).join(" | "))
console.log("broken destructure:", checkClientNameSource("app/example.tsx", brokenDestructure).join(" | "))
console.log("broken filter join:", checkClientNameSource("app/example.tsx", brokenFilterJoin).join(" | "))
console.log("broken nested tags:", checkClientNameSource("app/example.tsx", brokenNested).join(" | "))
console.log("broken trim:", checkClientNameSource("app/example.tsx", brokenTrim).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkClientNameSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Client name guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("client-name-guard.selftest.ts: ok")
