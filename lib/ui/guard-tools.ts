/**
 * Shared tools for design guards (GU-10).
 * Reads TypeScript / TSX with the TypeScript parser, not with text patterns.
 * Guards use this to find elements, their real component (following renamed
 * imports), attributes (including braces and spreads), class names, text and
 * imports. No guard keeps its own copy of a tree walk or an opening-tag scan.
 */

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import ts from "typescript"

export const REPO_ROOT = join(import.meta.dirname, "../..")

const SKIP_DIRS = new Set(["node_modules", ".next", "public", ".git"])

export type ParsedSource = {
  rel: string
  source: string
  sf: ts.SourceFile
}

export type ImportBinding = {
  local: string
  imported: string
  specifier: string
  kind: "named" | "default" | "namespace"
}

export type AttrValue =
  | { status: "known"; value: string }
  | { status: "unknown" }
  | { status: "absent" }

export type JsxElementInfo = {
  localName: string
  realName: string
  attributes: Map<string, AttrValue>
  unknownSpread: boolean
  spreadOnSharedPart: boolean
  selfClosing: boolean
  parent: JsxElementInfo | null
  classNames: string[]
  classNameUnknown: boolean
}

export type ResolvedString = { status: "known"; value: string } | { status: "unknown" }

const SHARED_PART_NAMES = new Set([
  "TextField",
  "LongTextField",
  "TextAreaField",
  "NumberField",
  "SelectField",
  "SingleChoiceField",
  "MultiChoiceField",
  "TickField",
  "TickBox",
  "SearchField",
  "FileField",
  "LockedField",
  "ListField",
  "DocumentTextField",
  "DetailList",
  "DetailLine",
  "EmptyValue",
  "ValueLink",
  "ValueButton",
  "LongTextValue",
  "AnswerList",
  "RecordCard",
  "RecordCardList",
  "DetailStack",
  "SidePanel",
  "ConfirmDialog",
  "ClientAnswerLine",
  "InterviewSectionRowsList",
  "BackButton",
])

function scriptKind(fileName: string): ts.ScriptKind {
  if (fileName.endsWith(".tsx")) return ts.ScriptKind.TSX
  if (fileName.endsWith(".jsx")) return ts.ScriptKind.JSX
  if (fileName.endsWith(".js")) return ts.ScriptKind.JS
  return ts.ScriptKind.TS
}

export function parseSource(rel: string, source: string): ParsedSource {
  const sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, scriptKind(rel))
  return { rel, source, sf }
}

export function parseRepoFile(rel: string): ParsedSource {
  return parseSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
}

export function walkRepo(options?: {
  roots?: string[]
  extensions?: string[]
}): string[] {
  const roots = options?.roots ?? [REPO_ROOT]
  const extensions = options?.extensions ?? [".ts", ".tsx"]
  const out: string[] = []
  const walk = (dir: string) => {
    let names: string[]
    try {
      names = readdirSync(dir)
    } catch {
      return
    }
    for (const name of names) {
      if (SKIP_DIRS.has(name)) continue
      const full = join(dir, name)
      const st = statSync(full)
      if (st.isDirectory()) {
        walk(full)
        continue
      }
      if (extensions.some((ext) => name.endsWith(ext))) {
        out.push(relative(REPO_ROOT, full).replaceAll("\\", "/"))
      }
    }
  }
  for (const root of roots) {
    const st = statSync(root)
    if (st.isDirectory()) walk(root)
    else out.push(relative(REPO_ROOT, root).replaceAll("\\", "/"))
  }
  return out
}

export function walkRepoFiles(relRoots: string[], extensions?: string[]): string[] {
  return walkRepo({
    roots: relRoots.map((rel) => join(REPO_ROOT, rel)),
    extensions,
  })
}

function jsxTagName(tag: ts.JsxTagNameExpression): string {
  if (ts.isIdentifier(tag)) return tag.text
  if (ts.isPropertyAccessExpression(tag)) {
    return `${jsxTagName(tag.expression as ts.JsxTagNameExpression)}.${tag.name.text}`
  }
  if (tag.kind === ts.SyntaxKind.ThisKeyword) return "this"
  return tag.getText()
}

function propertyName(name: ts.PropertyName): string | null {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text
  }
  if (ts.isPrivateIdentifier(name)) return name.text
  return null
}

export function collectImports(parsed: ParsedSource): ImportBinding[] {
  const out: ImportBinding[] = []
  for (const stmt of parsed.sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !stmt.importClause) continue
    const specifier = ts.isStringLiteral(stmt.moduleSpecifier) ? stmt.moduleSpecifier.text : ""
    if (stmt.importClause.name) {
      out.push({
        local: stmt.importClause.name.text,
        imported: "default",
        specifier,
        kind: "default",
      })
    }
    const bindings = stmt.importClause.namedBindings
    if (!bindings) continue
    if (ts.isNamespaceImport(bindings)) {
      out.push({
        local: bindings.name.text,
        imported: "*",
        specifier,
        kind: "namespace",
      })
      continue
    }
    for (const el of bindings.elements) {
      out.push({
        local: el.name.text,
        imported: el.propertyName?.text ?? el.name.text,
        specifier,
        kind: "named",
      })
    }
  }
  return out
}

function importMap(parsed: ParsedSource): Map<string, ImportBinding> {
  const map = new Map<string, ImportBinding>()
  for (const binding of collectImports(parsed)) map.set(binding.local, binding)
  return map
}

/** The exported name, following `import { DetailLine as DL }` and `import * as D`. */
export function resolveImportedName(parsed: ParsedSource, localName: string): string {
  const map = importMap(parsed)
  const parts = localName.split(".")
  const head = map.get(parts[0] ?? "")
  if (!head) return localName
  if (head.kind === "namespace") {
    return parts.slice(1).join(".") || head.imported
  }
  if (parts.length === 1) return head.imported === "default" ? head.local : head.imported
  return localName
}

function collectConstInitializers(sf: ts.SourceFile): Map<string, ts.Expression> {
  const map = new Map<string, ts.Expression>()
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      map.set(node.name.text, node.initializer)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return map
}

function isCnCall(expr: ts.CallExpression): boolean {
  const callee = expr.expression
  if (ts.isIdentifier(callee) && (callee.text === "cn" || callee.text === "clsx")) return true
  if (ts.isPropertyAccessExpression(callee) && (callee.name.text === "cn" || callee.name.text === "clsx")) {
    return true
  }
  return false
}

export function resolveStaticString(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts = collectConstInitializers(parsed.sf),
  seen = new Set<string>()
): ResolvedString {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    return { status: "known", value: expr.text }
  }
  if (ts.isNumericLiteral(expr)) return { status: "known", value: expr.text }
  if (expr.kind === ts.SyntaxKind.TrueKeyword) return { status: "known", value: "true" }
  if (expr.kind === ts.SyntaxKind.FalseKeyword) return { status: "known", value: "false" }
  if (ts.isParenthesizedExpression(expr)) {
    return resolveStaticString(expr.expression, parsed, consts, seen)
  }
  if (ts.isAsExpression(expr) || ts.isTypeAssertionExpression(expr) || ts.isSatisfiesExpression(expr)) {
    return resolveStaticString(expr.expression, parsed, consts, seen)
  }
  if (ts.isIdentifier(expr)) {
    if (seen.has(expr.text)) return { status: "unknown" }
    const init = consts.get(expr.text)
    if (!init) return { status: "unknown" }
    seen.add(expr.text)
    const resolved = resolveStaticString(init, parsed, consts, seen)
    seen.delete(expr.text)
    return resolved
  }
  if (ts.isTemplateExpression(expr)) {
    let value = expr.head.text
    for (const span of expr.templateSpans) {
      const part = resolveStaticString(span.expression, parsed, consts, seen)
      if (part.status === "unknown") return { status: "unknown" }
      value += part.value + span.literal.text
    }
    return { status: "known", value }
  }
  if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = resolveStaticString(expr.left, parsed, consts, seen)
    const right = resolveStaticString(expr.right, parsed, consts, seen)
    if (left.status === "unknown" || right.status === "unknown") return { status: "unknown" }
    return { status: "known", value: left.value + right.value }
  }
  if (ts.isCallExpression(expr) && isCnCall(expr)) {
    const parts: string[] = []
    for (const arg of expr.arguments) {
      if (ts.isSpreadElement(arg)) return { status: "unknown" }
      const resolved = resolveClassArgument(arg, parsed, consts, seen)
      if (resolved.status === "unknown") return { status: "unknown" }
      if (resolved.value) parts.push(resolved.value)
    }
    return { status: "known", value: parts.join(" ") }
  }
  if (ts.isConditionalExpression(expr)) {
    const whenTrue = resolveStaticString(expr.whenTrue, parsed, consts, seen)
    const whenFalse = resolveStaticString(expr.whenFalse, parsed, consts, seen)
    if (whenTrue.status === "known" && whenFalse.status === "known" && whenTrue.value === whenFalse.value) {
      return whenTrue
    }
    return { status: "unknown" }
  }
  return { status: "unknown" }
}

function resolveClassArgument(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>,
  seen: Set<string>
): ResolvedString {
  if (expr.kind === ts.SyntaxKind.FalseKeyword || expr.kind === ts.SyntaxKind.NullKeyword) {
    return { status: "known", value: "" }
  }
  if (ts.isPrefixUnaryExpression(expr) || ts.isVoidExpression(expr)) {
    return { status: "known", value: "" }
  }
  if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    return resolveClassArgument(expr.right, parsed, consts, seen)
  }
  if (ts.isArrayLiteralExpression(expr)) {
    const parts: string[] = []
    for (const el of expr.elements) {
      if (ts.isSpreadElement(el) || ts.isOmittedExpression(el)) return { status: "unknown" }
      const resolved = resolveClassArgument(el, parsed, consts, seen)
      if (resolved.status === "unknown") return { status: "unknown" }
      if (resolved.value) parts.push(resolved.value)
    }
    return { status: "known", value: parts.join(" ") }
  }
  return resolveStaticString(expr, parsed, consts, seen)
}

function objectLiteralProps(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>
): { props: Map<string, AttrValue>; unknown: boolean } {
  let current: ts.Expression = expr
  if (ts.isIdentifier(current)) {
    const init = consts.get(current.text)
    if (!init) return { props: new Map(), unknown: true }
    current = init
  }
  if (ts.isParenthesizedExpression(current)) current = current.expression
  if (!ts.isObjectLiteralExpression(current)) return { props: new Map(), unknown: true }
  const props = new Map<string, AttrValue>()
  let unknown = false
  for (const prop of current.properties) {
    if (ts.isSpreadAssignment(prop)) {
      const inner = objectLiteralProps(prop.expression, parsed, consts)
      if (inner.unknown) unknown = true
      for (const [key, value] of inner.props) props.set(key, value)
      continue
    }
    if (ts.isShorthandPropertyAssignment(prop)) {
      const resolved = resolveStaticString(prop.name, parsed, consts)
      props.set(prop.name.text, resolved.status === "known" ? { status: "known", value: resolved.value } : { status: "unknown" })
      continue
    }
    if (ts.isPropertyAssignment(prop)) {
      const name = propertyName(prop.name)
      if (!name) {
        unknown = true
        continue
      }
      const resolved = resolveStaticString(prop.initializer, parsed, consts)
      props.set(name, resolved.status === "known" ? { status: "known", value: resolved.value } : { status: "unknown" })
      continue
    }
    unknown = true
  }
  return { props, unknown }
}

function attrFromInitializer(
  init: ts.JsxAttributeValue | undefined,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>
): AttrValue {
  if (!init) return { status: "known", value: "true" }
  if (ts.isStringLiteral(init)) return { status: "known", value: init.text }
  if (ts.isJsxExpression(init)) {
    if (!init.expression) return { status: "unknown" }
    const resolved = resolveStaticString(init.expression, parsed, consts)
    return resolved.status === "known" ? { status: "known", value: resolved.value } : { status: "unknown" }
  }
  return { status: "unknown" }
}

function classNamesFromAttr(value: AttrValue): { classNames: string[]; unknown: boolean } {
  if (value.status === "absent") return { classNames: [], unknown: false }
  if (value.status === "unknown") return { classNames: [], unknown: true }
  return { classNames: value.value.split(/\s+/).filter(Boolean), unknown: false }
}

export function collectJsxElements(parsed: ParsedSource): JsxElementInfo[] {
  const consts = collectConstInitializers(parsed.sf)
  const out: JsxElementInfo[] = []

  const readOpening = (
    opening: ts.JsxOpeningLikeElement,
    parent: JsxElementInfo | null
  ): JsxElementInfo => {
    const localName = jsxTagName(opening.tagName)
    const realName = resolveImportedName(parsed, localName.includes(".") ? localName : localName)
    const attributes = new Map<string, AttrValue>()
    let unknownSpread = false
    for (const prop of opening.attributes.properties) {
      if (ts.isJsxSpreadAttribute(prop)) {
        const spread = objectLiteralProps(prop.expression, parsed, consts)
        if (spread.unknown) unknownSpread = true
        for (const [name, value] of spread.props) attributes.set(name, value)
        continue
      }
      const name = ts.isIdentifier(prop.name) ? prop.name.text : prop.name.getText()
      attributes.set(name, attrFromInitializer(prop.initializer, parsed, consts))
    }
    const classAttr = attributes.get("className") ?? { status: "absent" as const }
    const classes = classNamesFromAttr(classAttr)
    const info: JsxElementInfo = {
      localName,
      realName: realName.includes(".") ? realName.split(".").pop()! : realName,
      attributes,
      unknownSpread,
      spreadOnSharedPart: unknownSpread && SHARED_PART_NAMES.has(realName.includes(".") ? realName.split(".").pop()! : realName),
      selfClosing: ts.isJsxSelfClosingElement(opening),
      parent,
      classNames: classes.classNames,
      classNameUnknown: classes.unknown,
    }
    // Restore the resolved real name fully when it has no import alias.
    if (!localName.includes(".")) {
      info.realName = resolveImportedName(parsed, localName)
      if (info.realName === "default") info.realName = localName
    } else {
      const resolvedHead = resolveImportedName(parsed, localName)
      info.realName = resolvedHead.includes(".") ? resolvedHead.split(".").pop()! : resolvedHead
    }
    info.spreadOnSharedPart = info.unknownSpread && SHARED_PART_NAMES.has(info.realName)
    out.push(info)
    return info
  }

  const visitJsx = (node: ts.Node, parent: JsxElementInfo | null) => {
    if (ts.isJsxElement(node)) {
      const info = readOpening(node.openingElement, parent)
      for (const child of node.children) visitJsx(child, info)
      return
    }
    if (ts.isJsxSelfClosingElement(node)) {
      readOpening(node, parent)
      return
    }
    if (ts.isJsxFragment(node)) {
      for (const child of node.children) visitJsx(child, parent)
      return
    }
    ts.forEachChild(node, (child) => visitJsx(child, parent))
  }

  visitJsx(parsed.sf, null)
  return out
}

export function attribute(element: JsxElementInfo, name: string): AttrValue {
  return element.attributes.get(name) ?? { status: "absent" }
}

export function collectClassNames(parsed: ParsedSource): { values: string[]; unknown: boolean } {
  const consts = collectConstInitializers(parsed.sf)
  const values: string[] = []
  let unknown = false

  const take = (resolved: ResolvedString) => {
    if (resolved.status === "known") {
      if (resolved.value.trim()) values.push(resolved.value)
    } else {
      unknown = true
    }
  }

  for (const element of collectJsxElements(parsed)) {
    const classAttr = attribute(element, "className")
    if (classAttr.status === "known") values.push(classAttr.value)
    if (classAttr.status === "unknown" || element.classNameUnknown) unknown = true
  }

  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && isCnCall(node)) {
      for (const arg of node.arguments) {
        if (ts.isSpreadElement(arg)) {
          unknown = true
          continue
        }
        take(resolveClassArgument(arg, parsed, consts, new Set()))
      }
    }
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isIdentifier(node.name) &&
      /class/i.test(node.name.text)
    ) {
      take(resolveStaticString(node.initializer, parsed, consts))
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return { values, unknown }
}

export function collectTexts(parsed: ParsedSource): string[] {
  const texts: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      texts.push(node.text)
    } else if (ts.isJsxText(node)) {
      texts.push(node.text)
    } else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      texts.push(node.text)
    } else if (ts.isJsxExpression(node) && node.expression && ts.isStringLiteral(node.expression)) {
      texts.push(node.expression.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return texts
}

export function collectAllStringParts(parsed: ParsedSource): string[] {
  const parts = collectTexts(parsed)
  const classes = collectClassNames(parsed)
  parts.push(...classes.values)
  return parts
}

/** Visible JSX text, joining neighbouring text and string expressions. */
export function collectJsxVisibleText(parsed: ParsedSource): string[] {
  const out: string[] = []
  const piece = (node: ts.JsxChild): string => {
    if (ts.isJsxText(node)) return node.text
    if (ts.isJsxExpression(node) && node.expression) {
      const resolved = resolveStaticString(node.expression, parsed)
      if (resolved.status === "known") return resolved.value
    }
    return ""
  }
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const joined = node.children.map(piece).join("")
      if (joined.trim()) out.push(joined)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return out
}

export function findImportedLocalNames(parsed: ParsedSource, importedName: string): string[] {
  return collectImports(parsed)
    .filter((binding) => binding.imported === importedName || (binding.kind === "namespace" && importedName === "*"))
    .map((binding) => binding.local)
}

/** Local names that refer to an export, including aliases and `import * as ns` then `ns.export`. */
export function localNamesForExport(parsed: ParsedSource, importedName: string): {
  locals: Set<string>
  namespaces: Set<string>
} {
  const locals = new Set<string>()
  const namespaces = new Set<string>()
  for (const binding of collectImports(parsed)) {
    if (binding.kind === "namespace") namespaces.add(binding.local)
    else if (binding.imported === importedName) locals.add(binding.local)
  }
  return { locals, namespaces }
}

export function callUsesExport(
  node: ts.CallExpression,
  names: { locals: Set<string>; namespaces: Set<string> },
  importedName: string
): boolean {
  if (ts.isIdentifier(node.expression) && names.locals.has(node.expression.text)) return true
  if (
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    names.namespaces.has(node.expression.expression.text) &&
    node.expression.name.text === importedName
  ) {
    return true
  }
  return false
}

export function visit(node: ts.Node, fn: (node: ts.Node) => void): void {
  fn(node)
  ts.forEachChild(node, (child) => visit(child, fn))
}

export function isSharedPartName(name: string): boolean {
  return SHARED_PART_NAMES.has(name)
}

export { ts }
