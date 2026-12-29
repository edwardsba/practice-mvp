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
  /** A wrapper that sets width or maxWidth in style, including through a named object. */
  styleNarrows: boolean
  /** The opening tag, so a guard can read this element's own children. */
  opening: ts.JsxOpeningLikeElement | null
}

export type ResolvedString =
  | { status: "known"; value: string }
  | { status: "unknown" }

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
  "PageHeader",
  "CardCorner",
  "CardEditLink",
  "CardEditButton",
  "CardCornerLink",
  "CardCornerButton",
  "RecordList",
  "SectionCard",
  "SectionCards",
  "FoldingCard",
  "CardGroup",
  "FundingFoldingCard",
  "PageBody",
  "Button",
  "ButtonRow",
  "AddButton",
  "IconButton",
])

function scriptKind(fileName: string): ts.ScriptKind {
  if (fileName.endsWith(".tsx")) return ts.ScriptKind.TSX
  if (fileName.endsWith(".jsx")) return ts.ScriptKind.JSX
  if (fileName.endsWith(".js")) return ts.ScriptKind.JS
  return ts.ScriptKind.TS
}

const parsedCache = new Map<string, ParsedSource>()

export function parseSource(rel: string, source: string): ParsedSource {
  const key = `${rel}\0${source}`
  const cached = parsedCache.get(key)
  if (cached) return cached
  const sf = ts.createSourceFile(
    rel,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(rel),
  )
  const parsed = { rel, source, sf }
  parsedCache.set(key, parsed)
  return parsed
}

/** Which look family a class sets. The same family twice is a conflict. */
export function lookFamily(token: string): string {
  const bare = token.replace(/^(?:sm:|md:|lg:|dark:|hover:|focus-visible:|disabled:)+/, "")
  const prefix = token.slice(0, token.length - bare.length)
  if (/^w-/.test(bare)) return `${prefix}width`
  if (/^min-w-/.test(bare)) return `${prefix}min-width`
  if (/^max-w-/.test(bare)) return `${prefix}max-width`
  if (/^(?:h-|min-h-|max-h-|size-)/.test(bare)) return `${prefix}height`
  if (/^border(?:-[trblxy])?(?:-\d+)?$/.test(bare) || bare === "border-0") return `${prefix}border-width`
  if (/^border-(?:solid|dashed|dotted|double|hidden|none)$/.test(bare)) return `${prefix}border-style`
  if (/^border-/.test(bare)) return `${prefix}border-colour`
  if (/^bg-/.test(bare)) return `${prefix}fill`
  if (/^text-(?:xs|sm|base|lg|xl|\d|\[)/.test(bare)) return `${prefix}text-size`
  if (/^text-(?:left|center|right)$/.test(bare)) return `${prefix}text-align`
  if (/^text-/.test(bare)) return `${prefix}text-colour`
  if (/^(?:px|pl|pr)-/.test(bare)) return `${prefix}padding-x`
  if (/^(?:py|pt|pb)-/.test(bare)) return `${prefix}padding-y`
  if (/^p-/.test(bare)) return `${prefix}padding`
  if (/^rounded/.test(bare)) return `${prefix}corners`
  if (/^ring(?:-\d+)?$/.test(bare)) return `${prefix}ring-width`
  if (/^ring-/.test(bare)) return `${prefix}ring-colour`
  if (/^break-/.test(bare) || bare.startsWith("[overflow-wrap:")) return `${prefix}wrap`
  if (bare === "appearance-none" || bare.startsWith("appearance-")) return `${prefix}appearance`
  return `${prefix}${bare}`
}

export function lookConflicts(base: string, kind: string): string[] {
  const baseFamilies = new Set(base.split(/\s+/).filter(Boolean).map(lookFamily))
  const hits: string[] = []
  for (const token of kind.split(/\s+/).filter(Boolean)) {
    const family = lookFamily(token)
    if (baseFamilies.has(family)) hits.push(family)
  }
  return hits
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

export function walkRepoFiles(
  relRoots: string[],
  extensions?: string[],
): string[] {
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
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteral(name) ||
    ts.isNumericLiteral(name)
  ) {
    return name.text
  }
  if (ts.isPrivateIdentifier(name)) return name.text
  return null
}

export function collectImports(parsed: ParsedSource): ImportBinding[] {
  const out: ImportBinding[] = []
  for (const stmt of parsed.sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !stmt.importClause) continue
    const specifier = ts.isStringLiteral(stmt.moduleSpecifier)
      ? stmt.moduleSpecifier.text
      : ""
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
export function resolveImportedName(
  parsed: ParsedSource,
  localName: string,
): string {
  const map = importMap(parsed)
  const parts = localName.split(".")
  const head = map.get(parts[0] ?? "")
  if (!head) return localName
  if (head.kind === "namespace") {
    return parts.slice(1).join(".") || head.imported
  }
  if (parts.length === 1)
    return head.imported === "default" ? head.local : head.imported
  return localName
}

function collectConstInitializers(
  sf: ts.SourceFile,
): Map<string, ts.Expression> {
  const map = new Map<string, ts.Expression>()
  const visit = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      map.set(node.name.text, node.initializer)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return map
}

/** Strip `as`, `satisfies`, type assertions, brackets and `!` so the value inside is read. */
export function unwrapExpression(expr: ts.Expression): ts.Expression {
  let current = expr
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression
  }
  return current
}

/** Follow `const F = TextField` and `const I = "input"` to the name they stand for. */
export function resolveLocalName(
  name: string,
  parsed: ParsedSource,
  consts = collectConstInitializers(parsed.sf),
  seen = new Set<string>(),
): string {
  if (seen.has(name)) return name
  const init = consts.get(name)
  if (!init) return resolveImportedName(parsed, name)
  seen.add(name)
  const inner = unwrapExpression(init)
  if (ts.isIdentifier(inner))
    return resolveLocalName(inner.text, parsed, consts, seen)
  if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner))
    return inner.text
  return resolveImportedName(parsed, name)
}

function isCnCall(expr: ts.CallExpression): boolean {
  const callee = expr.expression
  if (
    ts.isIdentifier(callee) &&
    (callee.text === "cn" || callee.text === "clsx")
  )
    return true
  if (
    ts.isPropertyAccessExpression(callee) &&
    (callee.name.text === "cn" || callee.name.text === "clsx")
  ) {
    return true
  }
  return false
}

export function resolveStaticString(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts = collectConstInitializers(parsed.sf),
  seen = new Set<string>(),
): ResolvedString {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    return { status: "known", value: expr.text }
  }
  if (ts.isNumericLiteral(expr)) return { status: "known", value: expr.text }
  if (expr.kind === ts.SyntaxKind.TrueKeyword)
    return { status: "known", value: "true" }
  if (expr.kind === ts.SyntaxKind.FalseKeyword)
    return { status: "known", value: "false" }
  if (
    ts.isParenthesizedExpression(expr) ||
    ts.isAsExpression(expr) ||
    ts.isTypeAssertionExpression(expr) ||
    ts.isSatisfiesExpression(expr) ||
    ts.isNonNullExpression(expr)
  ) {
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
  if (
    ts.isBinaryExpression(expr) &&
    expr.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = resolveStaticString(expr.left, parsed, consts, seen)
    const right = resolveStaticString(expr.right, parsed, consts, seen)
    if (left.status === "unknown" || right.status === "unknown")
      return { status: "unknown" }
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
    if (
      whenTrue.status === "known" &&
      whenFalse.status === "known" &&
      whenTrue.value === whenFalse.value
    ) {
      return whenTrue
    }
    return { status: "unknown" }
  }
  return { status: "unknown" }
}

const MAX_CLASS_COMBINATIONS = 16

function cartesianJoin(left: string[], right: string[]): string[] | null {
  if (left.length * right.length > MAX_CLASS_COMBINATIONS) return null
  const out: string[] = []
  for (const a of left) {
    for (const b of right) out.push(a + b)
  }
  return out
}

/**
 * Every class string a value can become when the unknown part is only a
 * choice among known pieces, e.g. `text-${p ? "gray" : "slate"}-500`.
 * An unknown identifier in the middle still returns unknown; the join itself
 * is flagged separately as a class name built while running.
 */
export function resolveAllStaticStrings(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts = collectConstInitializers(parsed.sf),
  seen = new Set<string>(),
): { status: "known"; values: string[] } | { status: "unknown" } {
  const inner = unwrapExpression(expr)
  const single = resolveStaticString(inner, parsed, consts, seen)
  if (single.status === "known")
    return { status: "known", values: [single.value] }

  if (ts.isIdentifier(inner)) {
    if (seen.has(inner.text)) return { status: "unknown" }
    const init = consts.get(inner.text)
    if (!init) return { status: "unknown" }
    seen.add(inner.text)
    const resolved = resolveAllStaticStrings(init, parsed, consts, seen)
    seen.delete(inner.text)
    return resolved
  }
  if (ts.isConditionalExpression(inner)) {
    const whenTrue = resolveAllStaticStrings(
      inner.whenTrue,
      parsed,
      consts,
      seen,
    )
    const whenFalse = resolveAllStaticStrings(
      inner.whenFalse,
      parsed,
      consts,
      seen,
    )
    if (whenTrue.status === "unknown" || whenFalse.status === "unknown")
      return { status: "unknown" }
    const values = [...new Set([...whenTrue.values, ...whenFalse.values])]
    if (values.length > MAX_CLASS_COMBINATIONS) return { status: "unknown" }
    return { status: "known", values }
  }
  if (ts.isTemplateExpression(inner)) {
    let prefixes = [inner.head.text]
    for (const span of inner.templateSpans) {
      const part = resolveAllStaticStrings(
        span.expression,
        parsed,
        consts,
        seen,
      )
      if (part.status === "unknown") return { status: "unknown" }
      const joined = cartesianJoin(prefixes, part.values)
      if (!joined) return { status: "unknown" }
      prefixes = joined.map((value) => value + span.literal.text)
    }
    return { status: "known", values: prefixes }
  }
  if (
    ts.isBinaryExpression(inner) &&
    inner.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = resolveAllStaticStrings(inner.left, parsed, consts, seen)
    const right = resolveAllStaticStrings(inner.right, parsed, consts, seen)
    if (left.status === "unknown" || right.status === "unknown")
      return { status: "unknown" }
    const joined = cartesianJoin(left.values, right.values)
    if (!joined) return { status: "unknown" }
    return { status: "known", values: joined }
  }
  if (ts.isCallExpression(inner) && isCnCall(inner)) {
    let values = [""]
    for (const arg of inner.arguments) {
      if (ts.isSpreadElement(arg)) return { status: "unknown" }
      const resolved = resolveAllClassArguments(arg, parsed, consts, seen)
      if (resolved.status === "unknown") return { status: "unknown" }
      const next: string[] = []
      for (const prefix of values) {
        for (const piece of resolved.values) {
          next.push([prefix, piece].filter(Boolean).join(" "))
        }
      }
      if (next.length > MAX_CLASS_COMBINATIONS) return { status: "unknown" }
      values = next
    }
    return { status: "known", values }
  }
  return { status: "unknown" }
}

function resolveAllClassArguments(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>,
  seen: Set<string>,
): { status: "known"; values: string[] } | { status: "unknown" } {
  const inner = unwrapExpression(expr)
  if (
    inner.kind === ts.SyntaxKind.FalseKeyword ||
    inner.kind === ts.SyntaxKind.NullKeyword
  ) {
    return { status: "known", values: [""] }
  }
  if (ts.isPrefixUnaryExpression(inner) || ts.isVoidExpression(inner)) {
    return { status: "known", values: [""] }
  }
  if (
    ts.isBinaryExpression(inner) &&
    inner.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  ) {
    return resolveAllClassArguments(inner.right, parsed, consts, seen)
  }
  if (ts.isArrayLiteralExpression(inner)) {
    let values = [""]
    for (const el of inner.elements) {
      if (ts.isSpreadElement(el) || ts.isOmittedExpression(el))
        return { status: "unknown" }
      const resolved = resolveAllClassArguments(el, parsed, consts, seen)
      if (resolved.status === "unknown") return { status: "unknown" }
      const next: string[] = []
      for (const prefix of values) {
        for (const piece of resolved.values) {
          next.push([prefix, piece].filter(Boolean).join(" "))
        }
      }
      if (next.length > MAX_CLASS_COMBINATIONS) return { status: "unknown" }
      values = next
    }
    return { status: "known", values }
  }
  return resolveAllStaticStrings(inner, parsed, consts, seen)
}

function resolveClassArgument(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>,
  seen: Set<string>,
): ResolvedString {
  if (
    expr.kind === ts.SyntaxKind.FalseKeyword ||
    expr.kind === ts.SyntaxKind.NullKeyword
  ) {
    return { status: "known", value: "" }
  }
  if (ts.isPrefixUnaryExpression(expr) || ts.isVoidExpression(expr)) {
    return { status: "known", value: "" }
  }
  if (
    ts.isBinaryExpression(expr) &&
    expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  ) {
    return resolveClassArgument(expr.right, parsed, consts, seen)
  }
  if (ts.isArrayLiteralExpression(expr)) {
    const parts: string[] = []
    for (const el of expr.elements) {
      if (ts.isSpreadElement(el) || ts.isOmittedExpression(el))
        return { status: "unknown" }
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
  consts: Map<string, ts.Expression>,
): { props: Map<string, AttrValue>; unknown: boolean } {
  let current: ts.Expression = expr
  if (ts.isIdentifier(current)) {
    const init = consts.get(current.text)
    if (!init) return { props: new Map(), unknown: true }
    current = init
  }
  if (ts.isParenthesizedExpression(current)) current = current.expression
  if (!ts.isObjectLiteralExpression(current))
    return { props: new Map(), unknown: true }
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
      props.set(
        prop.name.text,
        resolved.status === "known"
          ? { status: "known", value: resolved.value }
          : { status: "unknown" },
      )
      continue
    }
    if (ts.isPropertyAssignment(prop)) {
      const name = propertyName(prop.name)
      if (!name) {
        unknown = true
        continue
      }
      const resolved = resolveStaticString(prop.initializer, parsed, consts)
      props.set(
        name,
        resolved.status === "known"
          ? { status: "known", value: resolved.value }
          : { status: "unknown" },
      )
      continue
    }
    unknown = true
  }
  return { props, unknown }
}

function attrFromInitializer(
  init: ts.JsxAttributeValue | undefined,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>,
): AttrValue {
  if (!init) return { status: "known", value: "true" }
  if (ts.isStringLiteral(init)) return { status: "known", value: init.text }
  if (ts.isJsxExpression(init)) {
    if (!init.expression) return { status: "unknown" }
    const resolved = resolveStaticString(init.expression, parsed, consts)
    return resolved.status === "known"
      ? { status: "known", value: resolved.value }
      : { status: "unknown" }
  }
  return { status: "unknown" }
}

function classNamesFromAttr(value: AttrValue): {
  classNames: string[]
  unknown: boolean
} {
  if (value.status === "absent") return { classNames: [], unknown: false }
  if (value.status === "unknown") return { classNames: [], unknown: true }
  return {
    classNames: value.value.split(/\s+/).filter(Boolean),
    unknown: false,
  }
}

function classNameFromSpreads(
  opening: ts.JsxOpeningLikeElement,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>,
): { classNames: string[]; unknown: boolean } | null {
  for (const prop of opening.attributes.properties) {
    if (!ts.isJsxSpreadAttribute(prop)) continue
    const expr = unwrapExpression(prop.expression)
    let current: ts.Expression = expr
    if (ts.isIdentifier(current)) {
      const init = consts.get(current.text)
      if (!init) return { classNames: [], unknown: true }
      current = unwrapExpression(init)
    }
    if (!ts.isObjectLiteralExpression(current))
      return { classNames: [], unknown: true }
    for (const item of current.properties) {
      if (ts.isSpreadAssignment(item)) continue
      if (
        !ts.isPropertyAssignment(item) &&
        !ts.isShorthandPropertyAssignment(item)
      )
        continue
      const name = ts.isShorthandPropertyAssignment(item)
        ? item.name.text
        : propertyName(item.name)
      if (name !== "className") continue
      if (ts.isShorthandPropertyAssignment(item)) {
        return classNamesFromExpression(item.name, parsed, consts)
      }
      return classNamesFromExpression(item.initializer, parsed, consts)
    }
  }
  return null
}

/** String pieces inside a template, a + join, or .concat, even when the look itself cannot be read. */
function collectLiteralClassTokens(expr: ts.Expression, out: string[]): void {
  const node = unwrapExpression(expr)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    out.push(...node.text.split(/\s+/).filter(Boolean))
    return
  }
  if (ts.isTemplateExpression(node)) {
    out.push(...node.head.text.split(/\s+/).filter(Boolean))
    for (const span of node.templateSpans) {
      collectLiteralClassTokens(span.expression, out)
      out.push(...span.literal.text.split(/\s+/).filter(Boolean))
    }
    return
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    collectLiteralClassTokens(node.left, out)
    collectLiteralClassTokens(node.right, out)
    return
  }
  if (ts.isCallExpression(node)) {
    const callee = node.expression
    const concat = ts.isPropertyAccessExpression(callee) && callee.name.text === "concat"
    if (concat || isCnCall(node)) {
      if (concat) collectLiteralClassTokens(callee.expression, out)
      for (const arg of node.arguments) {
        if (!ts.isSpreadElement(arg)) collectLiteralClassTokens(arg, out)
      }
    }
  }
}

function classNamesFromExpression(
  expr: ts.Expression,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>,
): { classNames: string[]; unknown: boolean } {
  const resolved = resolveAllStaticStrings(expr, parsed, consts)
  if (resolved.status === "unknown") {
    const known: string[] = []
    const call = unwrapExpression(expr)
    if (ts.isCallExpression(call)) {
      for (const arg of call.arguments) {
        if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) {
          known.push(...arg.text.split(/\s+/).filter(Boolean))
        }
      }
    }
    collectLiteralClassTokens(expr, known)
    return { classNames: [...new Set(known)], unknown: true }
  }
  const classNames: string[] = []
  for (const value of resolved.values) {
    classNames.push(...value.split(/\s+/).filter(Boolean))
  }
  return { classNames, unknown: false }
}

export function collectJsxElements(parsed: ParsedSource): JsxElementInfo[] {
  const consts = collectConstInitializers(parsed.sf)
  const out: JsxElementInfo[] = []

  const readOpening = (
    opening: ts.JsxOpeningLikeElement,
    parent: JsxElementInfo | null,
  ): JsxElementInfo => {
    const localName = jsxTagName(opening.tagName)
    const realName = localName.includes(".")
      ? resolveImportedName(parsed, localName)
      : resolveLocalName(localName, parsed, consts)
    const attributes = new Map<string, AttrValue>()
    let unknownSpread = false
    for (const prop of opening.attributes.properties) {
      if (ts.isJsxSpreadAttribute(prop)) {
        const spread = objectLiteralProps(prop.expression, parsed, consts)
        if (spread.unknown) unknownSpread = true
        for (const [name, value] of spread.props) attributes.set(name, value)
        continue
      }
      const name = ts.isIdentifier(prop.name)
        ? prop.name.text
        : prop.name.getText()
      attributes.set(
        name,
        attrFromInitializer(prop.initializer, parsed, consts),
      )
    }
    const classAttr = attributes.get("className") ?? {
      status: "absent" as const,
    }
    let classes = classNamesFromAttr(classAttr)
    const classProp = opening.attributes.properties.find(
      (prop) =>
        ts.isJsxAttribute(prop) &&
        ts.isIdentifier(prop.name) &&
        prop.name.text === "className",
    )
    if (
      classProp &&
      ts.isJsxAttribute(classProp) &&
      classProp.initializer &&
      ts.isJsxExpression(classProp.initializer) &&
      classProp.initializer.expression
    ) {
      classes = classNamesFromExpression(
        classProp.initializer.expression,
        parsed,
        consts,
      )
    } else if (classAttr.status !== "absent") {
      // className arrived by spread, e.g. {...{ className: "h-11" }} or {...props}.
      const spreadClass = classNameFromSpreads(opening, parsed, consts)
      if (spreadClass) classes = spreadClass
    }
    const resolved = realName.includes(".")
      ? realName.split(".").pop()!
      : realName
    const info: JsxElementInfo = {
      localName,
      realName: resolved === "default" ? localName : resolved,
      attributes,
      unknownSpread,
      spreadOnSharedPart: false,
      selfClosing: ts.isJsxSelfClosingElement(opening),
      parent,
      classNames: classes.classNames,
      classNameUnknown: classes.unknown,
      styleNarrows: styleSetsWidth(
        attributes.get("style"),
        opening,
        parsed,
        consts,
      ),
      opening,
    }
    info.spreadOnSharedPart =
      info.unknownSpread && SHARED_PART_NAMES.has(info.realName)
    out.push(info)
    return info
  }

  const visitJsx = (node: ts.Node, parent: JsxElementInfo | null) => {
    if (ts.isJsxElement(node)) {
      const info = readOpening(node.openingElement, parent)
      // Corner controls sit in a prop, so guards must still see them.
      for (const prop of node.openingElement.attributes.properties)
        visitJsx(prop, null)
      for (const child of node.children) visitJsx(child, info)
      return
    }
    if (ts.isJsxSelfClosingElement(node)) {
      readOpening(node, parent)
      for (const prop of node.attributes.properties) visitJsx(prop, null)
      return
    }
    if (ts.isJsxFragment(node)) {
      for (const child of node.children) visitJsx(child, parent)
      return
    }
    ts.forEachChild(node, (child) => visitJsx(child, parent))
  }

  visitJsx(parsed.sf, null)

  const created = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      const isCreate =
        (ts.isIdentifier(callee) && callee.text === "createElement") ||
        (ts.isPropertyAccessExpression(callee) &&
          callee.name.text === "createElement")
      const first = node.arguments[0]
      if (isCreate && first) {
        const resolved = resolveStaticString(first, parsed, consts)
        const name =
          resolved.status === "known"
            ? resolved.value
            : ts.isIdentifier(first)
              ? resolveLocalName(first.text, parsed, consts)
              : ""
        if (name) {
          out.push({
            localName: name,
            realName: name,
            attributes: new Map(),
            unknownSpread: false,
            spreadOnSharedPart: false,
            selfClosing: true,
            parent: null,
            classNames: [],
            classNameUnknown: false,
            styleNarrows: false,
            opening: null,
          })
        }
      }
    }
    ts.forEachChild(node, created)
  }
  created(parsed.sf)
  return out
}

function styleSetsWidth(
  style: AttrValue | undefined,
  opening: ts.JsxOpeningLikeElement,
  parsed: ParsedSource,
  consts: Map<string, ts.Expression>,
): boolean {
  const attr = opening.attributes.properties.find(
    (prop) =>
      ts.isJsxAttribute(prop) &&
      ts.isIdentifier(prop.name) &&
      prop.name.text === "style",
  )
  if (
    !attr ||
    !ts.isJsxAttribute(attr) ||
    !attr.initializer ||
    !ts.isJsxExpression(attr.initializer) ||
    !attr.initializer.expression
  ) {
    void style
    return false
  }
  const props = objectLiteralProps(attr.initializer.expression, parsed, consts)
  return props.props.has("width") || props.props.has("maxWidth")
}

export function attribute(element: JsxElementInfo, name: string): AttrValue {
  return element.attributes.get(name) ?? { status: "absent" }
}

/** True when a look class is passed, including by spread (`{...{ className: "h-11" }}`). */
export function elementHasClassName(element: JsxElementInfo): boolean {
  return (
    attribute(element, "className").status !== "absent" ||
    element.classNames.length > 0 ||
    element.classNameUnknown
  )
}

export function collectClassNames(parsed: ParsedSource): {
  values: string[]
  unknown: boolean
} {
  const consts = collectConstInitializers(parsed.sf)
  const values: string[] = []
  let unknown = false

  const takeAll = (
    resolved: { status: "known"; values: string[] } | { status: "unknown" },
  ) => {
    if (resolved.status === "known") {
      for (const value of resolved.values) {
        if (value.trim()) values.push(value)
      }
    } else {
      unknown = true
    }
  }

  for (const element of collectJsxElements(parsed)) {
    if (element.classNames.length) values.push(element.classNames.join(" "))
    if (element.classNameUnknown) unknown = true
  }

  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && isCnCall(node)) {
      for (const arg of node.arguments) {
        if (ts.isSpreadElement(arg)) {
          unknown = true
          continue
        }
        takeAll(resolveAllClassArguments(arg, parsed, consts, new Set()))
      }
    }
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isIdentifier(node.name) &&
      /class/i.test(node.name.text)
    ) {
      takeAll(resolveAllStaticStrings(node.initializer, parsed, consts))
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
    } else if (
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      texts.push(node.text)
    } else if (
      ts.isJsxExpression(node) &&
      node.expression &&
      ts.isStringLiteral(node.expression)
    ) {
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

export function findImportedLocalNames(
  parsed: ParsedSource,
  importedName: string,
): string[] {
  return collectImports(parsed)
    .filter(
      (binding) =>
        binding.imported === importedName ||
        (binding.kind === "namespace" && importedName === "*"),
    )
    .map((binding) => binding.local)
}

/** Local names that refer to an export, including aliases and `import * as ns` then `ns.export`. */
export function localNamesForExport(
  parsed: ParsedSource,
  importedName: string,
): {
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
  importedName: string,
): boolean {
  if (
    ts.isIdentifier(node.expression) &&
    names.locals.has(node.expression.text)
  )
    return true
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

const RAW_TAGS = new Set(["input", "textarea", "select", "dialog"])
const BROWSER_POPUPS = new Set(["confirm", "alert", "prompt"])
const COLOUR_PREFIX =
  /^(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline|decoration|shadow|accent|caret)-\[(.+)\]$/
const LENGTH_VALUE = /^-?[\d.]+(?:px|rem|em|%|vh|vw|ch|ex)?$/

function declaredNames(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>()
  const walk = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name))
      names.add(node.name.text)
    if (ts.isParameter(node) && ts.isIdentifier(node.name))
      names.add(node.name.text)
    if (ts.isFunctionDeclaration(node) && node.name) names.add(node.name.text)
    if (ts.isImportSpecifier(node)) names.add(node.name.text)
    if (ts.isImportClause(node) && node.name) names.add(node.name.text)
    if (ts.isNamespaceImport(node)) names.add(node.name.text)
    ts.forEachChild(node, walk)
  }
  walk(sf)
  return names
}

function bracketColour(token: string): boolean {
  const bare = token.includes(":")
    ? token.slice(token.lastIndexOf(":") + 1)
    : token
  const match = bare.match(COLOUR_PREFIX)
  if (!match) return false
  const inner = match[1] ?? ""
  if (LENGTH_VALUE.test(inner)) return false
  return true
}

function expressionIsClassName(node: ts.Node): boolean {
  let current: ts.Node = node
  let parent = node.parent
  while (
    parent &&
    (ts.isParenthesizedExpression(parent) ||
      ts.isJsxExpression(parent) ||
      ts.isAsExpression(parent) ||
      ts.isTypeAssertionExpression(parent) ||
      ts.isSatisfiesExpression(parent) ||
      ts.isNonNullExpression(parent) ||
      ts.isBinaryExpression(parent) ||
      ts.isConditionalExpression(parent) ||
      ts.isTemplateExpression(parent) ||
      ts.isTemplateSpan(parent))
  ) {
    current = parent
    parent = parent.parent
  }
  if (
    parent &&
    ts.isJsxAttribute(parent) &&
    ts.isIdentifier(parent.name) &&
    parent.name.text === "className"
  ) {
    return true
  }
  if (parent && ts.isCallExpression(parent) && isCnCall(parent)) return true
  if (
    parent &&
    ts.isVariableDeclaration(parent) &&
    ts.isIdentifier(parent.name) &&
    /class/i.test(parent.name.text)
  ) {
    return true
  }
  void current
  return false
}

function templateIsClassName(node: ts.TemplateExpression): boolean {
  return expressionIsClassName(node)
}

function concatJoinsClassParts(node: ts.BinaryExpression): boolean {
  if (node.operatorToken.kind !== ts.SyntaxKind.PlusToken) return false
  const texts: string[] = []
  const walk = (expr: ts.Expression) => {
    const inner = unwrapExpression(expr)
    if (
      ts.isBinaryExpression(inner) &&
      inner.operatorToken.kind === ts.SyntaxKind.PlusToken
    ) {
      walk(inner.left)
      walk(inner.right)
      return
    }
    if (
      ts.isStringLiteral(inner) ||
      ts.isNoSubstitutionTemplateLiteral(inner)
    ) {
      texts.push(inner.text)
    }
  }
  walk(node)
  return texts.some(
    (text) =>
      /[-:]$/.test(text) ||
      /^(?:bg|text|border|ring|fill|stroke|from|to|via)-/.test(text),
  )
}

function templateBuildsPartOfClass(node: ts.TemplateExpression): boolean {
  const pieces = [
    node.head.text,
    ...node.templateSpans.map((span) => span.literal.text),
  ]
  for (let i = 0; i < node.templateSpans.length; i++) {
    const before = pieces[i] ?? ""
    const after = pieces[i + 1] ?? ""
    const gluedBefore = before.length > 0 && !/\s$/.test(before)
    const gluedAfter = after.length > 0 && !/^\s/.test(after)
    if (gluedBefore || gluedAfter) return true
  }
  return false
}

/**
 * Gaps every guard shares: a renamed shared part, a raw element behind a name,
 * a squeezed field, a class name built while running, a colour in brackets,
 * a browser pop-up, a raw dialog, and a Radix import outside components/ui.
 */
export function checkToolGaps(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts")) return []
  const parsed = parseSource(rel, source)
  const consts = collectConstInitializers(parsed.sf)
  const hits: string[] = []
  const declared = declaredNames(parsed.sf)
  const colourSource = rel === "lib/ui/status-colours.ts"

  for (const binding of collectImports(parsed)) {
    if (
      binding.kind === "named" &&
      binding.local !== binding.imported &&
      SHARED_PART_NAMES.has(binding.imported)
    ) {
      hits.push(`${rel}: shared part renamed`)
    }
    if (
      binding.specifier.startsWith("@radix-ui/") &&
      !rel.startsWith("components/ui/")
    ) {
      hits.push(`${rel}: import from @radix-ui`)
    }
  }

  visit(parsed.sf, (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      const init = unwrapExpression(node.initializer)
      if (ts.isIdentifier(init)) {
        const resolved = resolveLocalName(init.text, parsed, consts)
        if (SHARED_PART_NAMES.has(resolved) && node.name.text !== resolved) {
          hits.push(`${rel}: shared part renamed`)
        }
        if (RAW_TAGS.has(resolved) && node.name.text !== resolved) {
          hits.push(`${rel}: raw element behind a name`)
        }
      }
      if (
        (ts.isStringLiteral(init) ||
          ts.isNoSubstitutionTemplateLiteral(init)) &&
        RAW_TAGS.has(init.text) &&
        node.name.text !== init.text
      ) {
        hits.push(`${rel}: raw element behind a name`)
      }
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      const isCreate =
        (ts.isIdentifier(callee) && callee.text === "createElement") ||
        (ts.isPropertyAccessExpression(callee) &&
          callee.name.text === "createElement")
      const first = node.arguments[0]
      if (isCreate && first) {
        const resolved = resolveStaticString(first, parsed, consts)
        const name =
          resolved.status === "known"
            ? resolved.value
            : ts.isIdentifier(first)
              ? resolveLocalName(first.text, parsed, consts)
              : ""
        if (RAW_TAGS.has(name)) hits.push(`${rel}: raw element behind a name`)
      }
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = jsxTagName(node.tagName)
      const resolved = tag.includes(".")
        ? tag
        : resolveLocalName(tag, parsed, consts)
      if (resolved === "dialog" && !rel.startsWith("components/ui/"))
        hits.push(`${rel}: raw dialog`)
    }
    if (
      ts.isTemplateExpression(node) &&
      templateBuildsPartOfClass(node) &&
      templateIsClassName(node)
    ) {
      hits.push(`${rel}: class name built while running`)
    }
    if (
      ts.isBinaryExpression(node) &&
      concatJoinsClassParts(node) &&
      expressionIsClassName(node)
    ) {
      hits.push(`${rel}: class name built while running`)
    }
    if (
      ts.isIdentifier(node) &&
      BROWSER_POPUPS.has(node.text) &&
      !declared.has(node.text)
    ) {
      const parent = node.parent
      const propertyName =
        ts.isPropertyAccessExpression(parent) && parent.name === node
      if (!propertyName) hits.push(`${rel}: browser ${node.text}`)
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      BROWSER_POPUPS.has(node.name.text) &&
      ts.isIdentifier(node.expression) &&
      (node.expression.text === "window" ||
        node.expression.text === "globalThis" ||
        node.expression.text === "self")
    ) {
      hits.push(`${rel}: browser ${node.name.text}`)
    }
  })

  for (const element of collectJsxElements(parsed)) {
    if (element.styleNarrows && SHARED_PART_NAMES.has(element.realName)) {
      hits.push(`${rel}: field squeezed with style`)
    }
    let parent = element.parent
    while (parent) {
      if (parent.styleNarrows && SHARED_PART_NAMES.has(element.realName)) {
        hits.push(`${rel}: field squeezed with style`)
      }
      parent = parent.parent
    }
  }

  if (!colourSource) {
    for (const part of collectAllStringParts(parsed)) {
      for (const token of part.split(/\s+/)) {
        if (bracketColour(token)) hits.push(`${rel}: colour in square brackets`)
      }
    }
  }

  visit(parsed.sf, (node) => {
    if (
      !ts.isJsxAttribute(node) ||
      !ts.isIdentifier(node.name) ||
      node.name.text !== "style"
    )
      return
    if (
      !node.initializer ||
      !ts.isJsxExpression(node.initializer) ||
      !node.initializer.expression
    )
      return
    const props = objectLiteralProps(
      node.initializer.expression,
      parsed,
      consts,
    )
    for (const key of [
      "color",
      "background",
      "backgroundColor",
      "fill",
      "stroke",
      "borderColor",
    ]) {
      if (props.props.has(key)) hits.push(`${rel}: style colour`)
    }
  })

  return [...new Set(hits)]
}

function repoFileForImport(fromRel: string, specifier: string): string | null {
  let base: string
  if (specifier.startsWith("@/")) base = specifier.slice(2)
  else if (specifier.startsWith(".")) {
    const dir = fromRel.split("/").slice(0, -1).join("/")
    const joined = join(dir, specifier).replaceAll("\\", "/")
    base = joined
  } else return null
  for (const ext of ["", ".tsx", ".ts", ".jsx", ".js"]) {
    const candidate = `${base}${ext}`
    try {
      if (statSync(join(REPO_ROOT, candidate)).isFile()) return candidate
    } catch {
      // try the next extension
    }
  }
  for (const ext of [".tsx", ".ts"]) {
    const candidate = `${base}/index${ext}`
    try {
      if (statSync(join(REPO_ROOT, candidate)).isFile()) return candidate
    } catch {
      // try the next extension
    }
  }
  return null
}

function functionSpreadsReceivedProps(
  sf: ts.SourceFile,
  name: string,
): boolean | null {
  const found: { fn: ts.FunctionLikeDeclaration | null } = { fn: null }
  const visitNode = (node: ts.Node) => {
    if (found.fn) return
    if (ts.isFunctionDeclaration(node) && node.name?.text === name)
      found.fn = node
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name &&
      node.initializer
    ) {
      // forwardRef(function X() {}) and memo(...) wrap the function.
      let value: ts.Expression = node.initializer
      while (
        ts.isCallExpression(value) &&
        /^(React\.)?(forwardRef|memo)$/.test(value.expression.getText()) &&
        value.arguments[0]
      ) {
        value = value.arguments[0]
      }
      if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) found.fn = value
    }
    ts.forEachChild(node, visitNode)
  }
  visitNode(sf)
  if (!found.fn) return null
  const names = new Set<string>()
  for (const param of found.fn.parameters) {
    if (ts.isIdentifier(param.name)) names.add(param.name.text)
    if (param.dotDotDotToken && ts.isIdentifier(param.name))
      names.add(param.name.text)
    if (ts.isObjectBindingPattern(param.name)) {
      for (const element of param.name.elements) {
        if (element.dotDotDotToken && ts.isIdentifier(element.name))
          names.add(element.name.text)
      }
    }
  }
  if (names.size === 0) return false
  let spreads = false
  const visitBody = (node: ts.Node) => {
    if (spreads) return
    if (
      ts.isJsxSpreadAttribute(node) &&
      ts.isIdentifier(node.expression) &&
      names.has(node.expression.text)
    ) {
      spreads = true
      return
    }
    ts.forEachChild(node, visitBody)
  }
  if (found.fn.body) visitBody(found.fn.body)
  return spreads
}

function componentSpreadsProps(
  rel: string,
  source: string,
  exportName: string,
  seen = new Set<string>(),
): boolean {
  const key = `${rel}:${exportName}`
  if (seen.has(key)) return false
  seen.add(key)
  const parsed = parseSource(rel, source)
  const direct = functionSpreadsReceivedProps(parsed.sf, exportName)
  if (direct === true) return true
  if (direct === false) return false
  for (const binding of collectImports(parsed)) {
    if (binding.imported !== exportName && binding.local !== exportName)
      continue
    const next = repoFileForImport(rel, binding.specifier)
    if (!next) return false
    const nextSource = readFileSync(join(REPO_ROOT, next), "utf8")
    const nextName =
      binding.imported === "default" ? "default" : binding.imported
    if (componentSpreadsProps(next, nextSource, nextName, seen)) return true
  }
  for (const stmt of parsed.sf.statements) {
    if (
      !ts.isExportDeclaration(stmt) ||
      !stmt.moduleSpecifier ||
      !ts.isStringLiteral(stmt.moduleSpecifier)
    )
      continue
    if (!stmt.exportClause || !ts.isNamedExports(stmt.exportClause)) continue
    for (const element of stmt.exportClause.elements) {
      if (element.name.text !== exportName) continue
      const next = repoFileForImport(rel, stmt.moduleSpecifier.text)
      if (!next) return false
      const sourceName = element.propertyName?.text ?? element.name.text
      const nextSource = readFileSync(join(REPO_ROOT, next), "utf8")
      if (componentSpreadsProps(next, nextSource, sourceName, seen)) return true
    }
  }
  return false
}

/**
 * The child of anything with asChild must be a plain element, or a component
 * that spreads the properties it is given onto what it draws.
 */
export function checkAsChildSource(rel: string, source: string): string[] {
  if (
    !/\.(ts|tsx)$/.test(rel) ||
    rel.endsWith(".selftest.ts") ||
    rel.endsWith(".selftest.tsx")
  )
    return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const visitNode = (node: ts.Node) => {
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement
      const asChild = opening.attributes.properties.some(
        (prop) =>
          ts.isJsxAttribute(prop) &&
          ts.isIdentifier(prop.name) &&
          prop.name.text === "asChild",
      )
      if (asChild) {
        const child = node.children.find(
          (item) => ts.isJsxElement(item) || ts.isJsxSelfClosingElement(item),
        )
        if (
          child &&
          (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child))
        ) {
          const tag = jsxTagName(
            ts.isJsxElement(child)
              ? child.openingElement.tagName
              : child.tagName,
          )
          const plain = /^[a-z]/.test(tag)
          if (!plain) {
            const local = tag.split(".")[0] ?? tag
            const binding = collectImports(parsed).find(
              (item) => item.local === local,
            )
            let spreads = false
            if (!binding) {
              spreads = componentSpreadsProps(rel, source, local)
            } else {
              const file = repoFileForImport(rel, binding.specifier)
              if (!file) {
                // A component from outside the repo, such as Link, is taken to pass props on.
                spreads = true
              } else {
                const exported =
                  binding.imported === "default" ? local : binding.imported
                spreads = componentSpreadsProps(
                  file,
                  readFileSync(join(REPO_ROOT, file), "utf8"),
                  exported,
                )
              }
            }
            if (!spreads)
              hits.push(`${rel}: asChild child does not pass on its properties`)
          }
        }
      }
    }
    ts.forEachChild(node, visitNode)
  }
  visitNode(parsed.sf)
  return hits
}

export { ts }
