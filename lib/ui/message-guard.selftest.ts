/**
 * Guard (MS): seven kinds of message, one shared part.
 * Fails by default. Owner entries name one element, never a whole file.
 * Reads code with the shared TypeScript tools (GU-10).
 * Plants stay in memory. A rewrite keeps every plant in PLANTS.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectAllStringParts,
  collectImports,
  collectJsxElements,
  parseSource,
  resolveStaticString,
  ts,
  unwrapExpression,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const started = Date.now()

const MESSAGE_WORDS = new Set([
  "couldNot",
  "answerThis",
  "enter",
  "choose",
  "working",
  "emptyList",
  "optedOutOfCommunications",
  "signInFailed",
  "questionsNeedAnswer",
  "answersNotSent",
  "signedOutAnswersNotSaved",
  "importedDateNotSaved",
  "signedOutChangeNotSaved",
  "invalidClientLink",
  "answerAtLeastOne",
  "fallbackMessage",
  "saved",
  "SAVING",
  "SENDING",
  "SUBMITTING",
  "SIGNING_IN",
  "LOADING",
  "DELETING",
  "ADDING",
  "STARTING",
  "PREPARING",
  "RUNNING",
  "CREATING",
  "COMPLETING",
  "CONFIRMING",
  "IMPORTING",
  "UPLOADING",
  "GENERATING_PREVIEW",
  "confirmingWords",
  "copied",
  "emailSentTo",
  "considerLramp",
  "couldNotConfirm",
  "previewDidNotLoad",
  "notPlaced",
  "requestNeverReachedServer",
  "reloadAndTryAgain",
  "questionnaireOptedOut",
  "questionnaireNoEmail",
  "emailFailedDownloadManually",
  "notesSavedAt",
  "automationsRan",
  "answersChangedReload",
  "selfReportChangedReload",
  "pdfCouldNotBeMade",
  "cannotMarkCancelledNoShow",
  "dateCannotBeFuture",
  "downloadPdfInstead",
  "namesRequired",
  "nameOrTypeRequired",
  "checkFieldsAbove",
  "endBeforeStart",
  "describeParentsRelationship",
  "givenNameAndRelationshipRequired",
  "uploadFailed",
  "noSessionNotePdfs",
  "sessionNotePdfsReady",
  "messageForUser",
])

const PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline|decoration|shadow|accent|caret)-(?:red|amber|green|emerald|yellow|lime|rose)(?:-\d{2,3})?(?:\/\d{1,3})?\b/

const WORD_PHRASES = [
  "Unable to",
  "Failed to",
  "Could not",
  "Couldn't",
  "Couldn’t",
  "Something went wrong",
  "is required",
  "Loading…",
]

const ASSESSMENT_WORDING = ["lib/assessments/definitions/", "lib/assessments/client-form-intro"]

/** One element each. */
const LINE_OWNERS = new Set([
  "lib/ui/message-look.ts",
  "components/report/sage-sr-diagnostic-report-content-view.tsx",
])

const PROBLEM_TEXT_OWNERS = new Set([
  "components/shared/fields/document-text-field.tsx",
  "app/clients/[client_id]/communications/communications-page-client.tsx",
  "app/clients/[client_id]/communication-preferences-card.tsx",
  "components/shared/details/record-card.tsx",
])

const LOOK_IMPORT_OWNERS = new Set([
  "components/shared/messages/field-error.tsx",
  "components/shared/messages/action-error.tsx",
  "components/shared/messages/notice.tsx",
  "components/shared/messages/status-line.tsx",
  "components/shared/messages/empty-line.tsx",
  "components/shared/messages/done-banner.tsx",
  "components/shared/fields/field.tsx",
  "components/shared/fields/tick-field.tsx",
  "components/shared/date-fields/date-field.tsx",
  "components/shared/date-fields/date-of-birth-field.tsx",
  "components/shared/date-fields/flexible-date-field.tsx",
  "components/shared/date-fields/month-year-field.tsx",
  "components/shared/date-fields/time-field.tsx",
  "components/assessments/form/question-panel.tsx",
  "components/shared/section-card/form-card.tsx",
  "components/assessments/form/assessment-form-core.tsx",
  "lib/ui/field-look.ts",
])

const ROLE_OWNERS = new Set([
  "components/shared/messages/field-error.tsx",
  "components/shared/messages/action-error.tsx",
  "components/shared/messages/status-line.tsx",
  "components/shared/messages/done-banner.tsx",
])

const ACTION_ERROR_DRAWERS = new Set([
  "components/shared/buttons/button-row.tsx",
  "components/shared/messages/action-with-message.tsx",
])

/**
 * MS-7: the send panel alone says an email was sent, so every place that sends one says it
 * the same way, and the banner is drawn once.
 */
const BANNER_OWNERS: Record<string, string> = {
  showDone: "components/shared/send-email-panel/send-email-panel.tsx",
  emailSentTo: "components/shared/send-email-panel/send-email-panel.tsx",
  DoneBanner: "app/layout.tsx",
}

const NOTICE_PROBLEM_OWNER = "app/clients/[client_id]/communication-preferences-card.tsx"

const TEXT_DESTRUCTIVE_OWNERS: Record<string, string> = {
  "components/report/sage-sr-diagnostic-report-content-view.tsx": "text-sm font-medium text-destructive",
  "lib/ui/button-look.ts": "text-destructive",
  "components/ui/dropdown-menu.tsx": "text-destructive",
}

const SOFT_OWNERS = new Set([
  "lib/ui/message-look.ts",
  "components/shared/record-list/record-list.tsx",
  "components/shared/details/record-card.tsx",
  "lib/ui/section-form-panel.ts",
  "components/client-background/caregivers-section.tsx",
  "components/client-background/relationship-tree-section.tsx",
  "components/report/sage-sr-diagnostic-report-content-view.tsx",
  "app/clients/[client_id]/reports/sage-sr/[report_id]/sage-sr-diagnostic-report-editor.tsx",
])

const WORD_PARTS = new Set([
  "ActionError",
  "ButtonRow",
  "SidePanel",
  "StatusLine",
  "EmptyLine",
  "ActionWithMessage",
  "SaveRow",
  "SidePanelFooter",
  "Notice",
  "FieldError",
])

const MESSAGE_PARTS = new Set(["FieldError", "ActionError", "Notice", "StatusLine", "EmptyLine"])

function isSelftest(rel: string): boolean {
  return rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")
}

function inScan(rel: string): boolean {
  return rel.startsWith("app/") || rel.startsWith("components/") || rel.startsWith("lib/")
}

function callName(expr: ts.Expression): string | null {
  const inner = unwrapExpression(expr)
  if (ts.isIdentifier(inner)) return inner.text
  if (ts.isPropertyAccessExpression(inner)) return inner.name.text
  return null
}

function jsxExpr(node: ts.JsxAttribute | ts.JsxExpression | undefined): ts.Expression | null {
  if (!node) return null
  if (ts.isJsxExpression(node)) return node.expression ?? null
  if (!node.initializer) return null
  if (ts.isStringLiteral(node.initializer)) return node.initializer
  if (ts.isJsxExpression(node.initializer)) return node.initializer.expression ?? null
  return null
}

function developerOnlyString(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent
  while (current) {
    if (ts.isCallExpression(current) || ts.isNewExpression(current)) {
      const name = callName(current.expression)
      if (name === "logError" || name === "InternalError") return true
    }
    if (ts.isFunctionLike(current) || ts.isSourceFile(current)) break
    current = current.parent
  }
  return false
}

function assessmentWordingFile(rel: string): boolean {
  return ASSESSMENT_WORDING.some((prefix) => rel.startsWith(prefix) || rel.includes(prefix))
}

function repoFileForImport(fromRel: string, specifier: string): string | null {
  let base: string
  if (specifier.startsWith("@/")) base = specifier.slice(2)
  else if (specifier.startsWith(".")) {
    const dir = fromRel.split("/").slice(0, -1).join("/")
    base = join(dir, specifier).replaceAll("\\", "/")
  } else return null
  for (const ext of ["", ".ts", ".tsx"]) {
    try {
      readFileSync(join(REPO_ROOT, `${base}${ext}`))
      return `${base}${ext}`
    } catch {
      // next
    }
  }
  return null
}

const importedSource = new Map<string, string>()

function importedConstString(rel: string, parsed: ReturnType<typeof parseSource>, name: string): string | null {
  const binding = collectImports(parsed).find((row) => row.local === name)
  if (!binding) return null
  if (binding.specifier.includes("message-words")) return null
  const file = repoFileForImport(rel, binding.specifier)
  if (!file || file === "lib/ui/message-words.ts") return null
  let source = importedSource.get(file)
  if (source == null) {
    source = readFileSync(join(REPO_ROOT, file), "utf8")
    importedSource.set(file, source)
  }
  const other = parseSource(file, source)
  const exported = binding.imported === "default" ? "default" : binding.imported
  let found: string | null = null
  visit(other.sf, (node) => {
    if (found) return
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === exported && node.initializer) {
      const resolved = resolveStaticString(node.initializer, other)
      if (resolved.status === "known") found = resolved.value
    }
  })
  return found
}

function allowedWords(expr: ts.Expression | null, parsed: ReturnType<typeof parseSource>, rel: string): boolean {
  if (!expr) return true
  const inner = unwrapExpression(expr)
  if (inner.kind === ts.SyntaxKind.NullKeyword) return true
  if (ts.isIdentifier(inner)) {
    if (inner.text === "undefined" || inner.text === "null") return true
    if (MESSAGE_WORDS.has(inner.text)) return true
    const imported = collectImports(parsed).find((row) => row.local === inner.text)
    if (imported?.specifier.includes("message-words")) return true
    const resolved = resolveStaticString(inner, parsed)
    if (resolved.status === "known" && resolved.value.trim() !== "") return false
    const fromImport = importedConstString(rel, parsed, inner.text)
    if (fromImport && fromImport.trim() !== "") return false
    return true
  }
  if (ts.isPropertyAccessExpression(inner)) return true
  if (ts.isElementAccessExpression(inner)) return true
  if (ts.isCallExpression(inner)) {
    const name = callName(inner.expression)
    if (name && MESSAGE_WORDS.has(name)) return true
    if (name === "messageForUser") return true
    return Boolean(name)
  }
  if (ts.isConditionalExpression(inner)) {
    return allowedWords(inner.whenTrue, parsed, rel) && allowedWords(inner.whenFalse, parsed, rel)
  }
  if (ts.isBinaryExpression(inner)) {
    if (inner.operatorToken.kind === ts.SyntaxKind.InKeyword) return true
    return allowedWords(inner.left, parsed, rel) && allowedWords(inner.right, parsed, rel)
  }
  if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) {
    return inner.text.trim() === ""
  }
  if (ts.isTemplateExpression(inner)) {
    return false
  }
  if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) return false
  return true
}

function childWordsOk(
  children: readonly ts.JsxChild[],
  parsed: ReturnType<typeof parseSource>,
  rel: string,
): boolean {
  for (const child of children) {
    if (ts.isJsxText(child) && child.text.trim()) return false
    if (ts.isJsxExpression(child) && child.expression && !allowedWords(child.expression, parsed, rel)) return false
    if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) return false
  }
  return true
}

function openingOf(element: { opening: ts.JsxOpeningLikeElement | null }): ts.JsxOpeningElement | ts.JsxSelfClosingElement | null {
  return element.opening
}

function stateNamesUsedAsWords(parsed: ReturnType<typeof parseSource>): Set<string> {
  const names = new Set<string>()
  if (!parsed.rel.endsWith(".tsx") && !parsed.rel.endsWith(".ts")) return names
  const elements = parsed.rel.endsWith(".tsx") ? collectJsxElements(parsed) : []
  for (const element of elements) {
    const opening = openingOf(element)
    if (!opening) continue
    const wordHost =
      WORD_PARTS.has(element.realName) ||
      element.realName === "RecordList" ||
      element.realName === "DetailList" ||
      element.realName === "Button" ||
      element.realName === "AddButton"
    if (!wordHost) continue
    for (const prop of opening.attributes.properties) {
      if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name)) continue
      if (!["error", "status", "empty", "pendingWords"].includes(prop.name.text)) continue
      const expr = jsxExpr(prop)
      const inner = expr ? unwrapExpression(expr) : null
      if (inner && ts.isIdentifier(inner)) names.add(inner.text)
    }
    if (["ActionError", "StatusLine", "EmptyLine", "FieldError"].includes(element.realName) && ts.isJsxElement(opening.parent)) {
      for (const child of opening.parent.children) {
        if (!ts.isJsxExpression(child) || !child.expression) continue
        const inner = unwrapExpression(child.expression)
        if (ts.isIdentifier(inner)) names.add(inner.text)
      }
    }
  }
  return names
}

function setterNames(parsed: ReturnType<typeof parseSource>, states: Set<string>): Set<string> {
  const setters = new Set<string>()
  visit(parsed.sf, (node) => {
    if (!ts.isVariableDeclaration(node) || !ts.isArrayBindingPattern(node.name) || !node.initializer) return
    if (!ts.isCallExpression(node.initializer) || callName(node.initializer.expression) !== "useState") return
    const first = node.name.elements[0]
    const second = node.name.elements[1]
    if (!first || !second || !ts.isBindingElement(first) || !ts.isBindingElement(second)) return
    if (!ts.isIdentifier(first.name) || !ts.isIdentifier(second.name)) return
    if (states.has(first.name.text)) setters.add(second.name.text)
  })
  return setters
}

export function checkMessageSource(rel: string, source: string): string[] {
  const hits: string[] = []
  if (!inScan(rel) || isSelftest(rel)) return hits
  if (!/\.(ts|tsx)$/.test(rel)) return hits
  if (rel === "lib/ui/status-colours.ts" || rel === "lib/ui/message-look.ts" || rel === "lib/ui/guard-tools.ts") return hits

  const parsed = parseSource(rel, source)

  for (const { imported } of collectImports(parsed)) {
    if (imported && BANNER_OWNERS[imported] && BANNER_OWNERS[imported] !== rel) {
      hits.push(`${rel}: ${imported} outside its one place`)
    }
  }

  for (const part of collectAllStringParts(parsed)) {
    const match = part.match(PALETTE)
    if (match) hits.push(`${rel}: palette ${match[0]}`)
    if (part.includes("text-destructive")) {
      const owner = TEXT_DESTRUCTIVE_OWNERS[rel]
      if (!owner || (rel.startsWith("components/report/") && part !== owner)) {
        hits.push(`${rel}: text-destructive`)
      }
    }
    if (
      part.includes("border-destructive") &&
      rel !== "lib/ui/button-look.ts" &&
      rel !== "components/ui/dropdown-menu.tsx" &&
      rel !== "components/assessments/form/list-entry-input.tsx"
    ) {
      hits.push(`${rel}: border-destructive`)
    }
  }

  if (!SOFT_OWNERS.has(rel)) {
    if (
      source.includes("statusColours.attention.soft") ||
      source.includes("statusColours.problem.soft") ||
      /\.attention\.soft/.test(source) ||
      /\.problem\.soft/.test(source)
    ) {
      hits.push(`${rel}: notice soft colour`)
    }
  }

  visit(parsed.sf, (node) => {
    if (ts.isTemplateExpression(node)) {
      const head = node.head.text
      if (/(?:^|\s)(?:text|bg|border|ring|fill|stroke|outline|decoration)-$/.test(head) && node.templateSpans.length > 0) {
        hits.push(`${rel}: built-up class name`)
      }
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = resolveStaticString(node.left, parsed)
      if (left.status === "known" && /(?:text|bg|border)-$/.test(left.value)) {
        hits.push(`${rel}: built-up class name`)
      }
    }
  })

  if (rel !== "lib/ui/message-words.ts" && !assessmentWordingFile(rel)) {
    visit(parsed.sf, (node) => {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node) ||
        ts.isJsxText(node) ||
        ts.isTemplateExpression(node)
      ) {
        const text = ts.isTemplateExpression(node) ? node.getText(parsed.sf) : node.text
        if (developerOnlyString(node)) return
        if (text.includes("Unable to work")) return
        if (rel.startsWith("lib/delete/") && text.includes("Cannot delete:")) return
        for (const phrase of WORD_PHRASES) {
          if (text.includes(phrase)) hits.push(`${rel}: wording ${phrase}`)
        }
      }
    })
  }

  if (rel.endsWith(".tsx")) {
    const elements = collectJsxElements(parsed)
    for (const element of elements) {
      const opening = openingOf(element)
      if (opening) {
        for (const prop of opening.attributes.properties) {
          if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name)) continue
          const name = prop.name.text
          if (name === "role" || name === "aria-live") {
            const expr = jsxExpr(prop)
            const resolved = expr ? resolveStaticString(expr, parsed) : { status: "unknown" as const }
            const value = resolved.status === "known" ? resolved.value : null
            if (name === "aria-live" && !ROLE_OWNERS.has(rel)) hits.push(`${rel}: aria-live`)
            if (name === "role" && (value === "alert" || value === "status") && !ROLE_OWNERS.has(rel)) {
              hits.push(`${rel}: role=${value}`)
            }
          }
          if (name === "className" && MESSAGE_PARTS.has(element.realName)) {
            hits.push(`${rel}: ${element.realName} className`)
          }
        }
      }

      if (element.realName === "ActionError" && !ACTION_ERROR_DRAWERS.has(rel)) {
        hits.push(`${rel}: ActionError outside ButtonRow and ActionWithMessage`)
      }
      if (element.realName === "Notice") {
        const tone = element.attributes.get("tone")
        if (tone?.status === "known" && tone.value === "problem" && rel !== NOTICE_PROBLEM_OWNER) {
          hits.push(`${rel}: Notice tone=problem`)
        }
      }

      if (WORD_PARTS.has(element.realName) || element.realName === "RecordList" || element.realName === "DetailList") {
        if (opening) {
          for (const prop of opening.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name)) continue
            if (!["error", "status", "empty"].includes(prop.name.text)) continue
            if (prop.name.text === "empty" && element.realName !== "RecordList" && element.realName !== "DetailList") continue
            if (
              (prop.name.text === "error" || prop.name.text === "status") &&
              !["ButtonRow", "SidePanel", "SaveRow", "SidePanelFooter", "ActionWithMessage"].includes(element.realName)
            ) {
              continue
            }
            const expr = jsxExpr(prop)
            if (expr && !allowedWords(expr, parsed, rel)) {
              hits.push(`${rel}: ${prop.name.text} words not from message-words`)
            }
          }
        }
        if (opening && element.realName === "ActionWithMessage") {
          for (const prop of opening.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== "next") continue
            const expr = jsxExpr(prop)
            if (!expr) continue
            let links = 0
            let other = 0
            const walk = (node: ts.Node) => {
              if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
                const tag = node.tagName.getText(parsed.sf)
                if (tag === "a" || tag === "Link") links += 1
                else other += 1
              }
              if (ts.isJsxElement(node) && (node.openingElement.tagName.getText(parsed.sf) === "a" || node.openingElement.tagName.getText(parsed.sf) === "Link")) {
                if (!childWordsOk(node.children, parsed, rel)) hits.push(`${rel}: next words not from message-words`)
              }
              ts.forEachChild(node, walk)
            }
            walk(expr)
            if (links !== 1 || other !== 0) hits.push(`${rel}: next is not one link`)
          }
        }
        if (
          opening &&
          (element.realName === "ActionError" ||
            element.realName === "StatusLine" ||
            element.realName === "EmptyLine" ||
            element.realName === "FieldError")
        ) {
          const parent = opening.parent
          if (ts.isJsxElement(parent) && !childWordsOk(parent.children, parsed, rel)) {
            hits.push(`${rel}: ${element.realName} words not from message-words`)
          }
        }
      }

      if (element.realName === "Button" || element.realName === "AddButton") {
        const openingEl = openingOf(element)
        if (openingEl) {
          for (const prop of openingEl.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== "pendingWords") continue
            const expr = jsxExpr(prop)
            if (!expr || !allowedWords(expr, parsed, rel)) {
              hits.push(`${rel}: pending words not from message-words`)
            }
          }
        }
      }

      if (
        element.parent &&
        (element.realName === "ActionError" ||
          element.realName === "StatusLine" ||
          element.realName === "FieldError" ||
          element.realName === "EmptyLine" ||
          element.realName === "Notice")
      ) {
        const look = element.parent.classNames.join(" ")
        if (rel !== "components/shared/record-list/record-list.tsx" && (/\btext-center\b/.test(look) || /\[&_p\]:/.test(look))) {
          hits.push(`${rel}: wrapper changes a message look`)
        }
      }
    }

    const states = stateNamesUsedAsWords(parsed)
    const setters = setterNames(parsed, states)
    visit(parsed.sf, (node) => {
      if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return
      if (!setters.has(node.expression.text)) return
      const arg = node.arguments[0]
      if (arg && !allowedWords(arg, parsed, rel)) hits.push(`${rel}: set state words not from message-words`)
    })
  }

  visit(parsed.sf, (node) => {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.name) && (node.name.text === "text" || node.name.text === "line")) {
      const mid = node.expression
      if (ts.isPropertyAccessExpression(mid) && mid.name.text === "problem") {
        if (node.name.text === "line" && !LINE_OWNERS.has(rel)) hits.push(`${rel}: problem.line outside its owner`)
        if (node.name.text === "text" && !PROBLEM_TEXT_OWNERS.has(rel) && rel !== "lib/ui/message-look.ts") {
          hits.push(`${rel}: problem.text outside its owner`)
        }
      }
    }
    if (ts.isElementAccessExpression(node) && ts.isPropertyAccessExpression(node.expression) === false) {
      const text = node.getText(parsed.sf)
      if (text.includes('statusColours["problem"]') || text.includes("statusColours['problem']")) {
        hits.push(`${rel}: statusColours bracket`)
      }
      if (text.includes('statusColours["attention"]') || text.includes("statusColours['attention']")) {
        hits.push(`${rel}: statusColours bracket`)
      }
    }
    if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name) && node.initializer) {
      const init = unwrapExpression(node.initializer)
      if (ts.isIdentifier(init) && init.text === "statusColours") {
        for (const el of node.name.elements) {
          if (ts.isIdentifier(el.name) && (el.name.text === "problem" || el.name.text === "attention")) {
            hits.push(`${rel}: destructured statusColours`)
          }
        }
      }
    }
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isJsxText(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      const text = node.text
      if (rel !== "lib/ui/message-words.ts" && !rel.startsWith("lib/delete/")) {
        if (
          /(?:Saving|Sending|Loading|Submitting|Deleting|Adding|Starting|Signing in)(?:\.\.\.|…)/.test(text)
        ) {
          hits.push(`${rel}: hand-written working line`)
        }
      }
      if (ts.isJsxText(node)) {
        const trimmed = text.trim()
        const parent = node.parent
        const inParagraph = ts.isJsxElement(parent) && parent.openingElement.tagName.getText(parsed.sf) === "p"
        if (
          rel !== "components/session-notes/session-note-document.tsx" &&
          inParagraph &&
          (/^No .+\.?$/.test(trimmed) || /^There are no /.test(trimmed))
        ) {
          hits.push(`${rel}: hand-written empty line`)
        }
        if (inParagraph && (trimmed === "Saved." || trimmed === "Saved")) hits.push(`${rel}: hand-written done line`)
      }
    }
    if (ts.isCallExpression(node)) {
      const name = callName(node.expression)
      if (name === "alert" || name === "confirm" || name === "toast") hits.push(`${rel}: browser popup or toast`)
      if (
        ts.isPropertyAccessExpression(node.expression) &&
        (node.expression.name.text === "alert" ||
          node.expression.name.text === "confirm" ||
          node.expression.name.text === "toast")
      ) {
        hits.push(`${rel}: browser popup or toast`)
      }
    }
  })

  for (const binding of collectImports(parsed)) {
    if (binding.specifier.includes("message-look") && !LOOK_IMPORT_OWNERS.has(rel) && !rel.startsWith("components/shared/messages/")) {
      hits.push(`${rel}: message-look imported outside its owner`)
    }
    if (/sonner|react-hot-toast|toast/.test(binding.specifier) && !binding.specifier.includes("message")) {
      hits.push(`${rel}: toast import`)
    }
  }

  const serverFile =
    rel.startsWith("lib/") || rel.includes("/actions.") || rel.endsWith("/actions.ts") || rel.startsWith("app/api/")
  if (serverFile && rel !== "lib/ui/message-words.ts" && !isSelftest(rel)) {
    visit(parsed.sf, (node) => {
      if (!ts.isStringLiteral(node) && !ts.isNoSubstitutionTemplateLiteral(node) && !ts.isTemplateExpression(node)) return
      const text = node.getText(parsed.sf)
      if (!/\bCan't\b|\bCannot\b|went wrong|try again/.test(text)) return
      if (rel.startsWith("lib/delete/") && text.includes("Cannot delete:")) return
      let current: ts.Node | undefined = node.parent
      let screen = false
      while (current) {
        if (ts.isPropertyAssignment(current) && ts.isIdentifier(current.name) && (current.name.text === "error" || current.name.text === "message")) {
          screen = true
          break
        }
        if (ts.isNewExpression(current) && callName(current.expression) === "UserMessage") {
          screen = true
          break
        }
        if (ts.isCallExpression(current) && callName(current.expression) === "UserMessage") {
          screen = true
          break
        }
        if (ts.isFunctionLike(current) || ts.isSourceFile(current)) break
        current = current.parent
      }
      if (screen) hits.push(`${rel}: screen wording not from message-words`)
    })
  }

  if (rel === "components/report/sage-sr-diagnostic-report-content-view.tsx" && !source.includes('className="text-sm font-medium text-destructive"')) {
    hits.push(`${rel}: alerts sentence colour`)
  }

  return [...new Set(hits)]
}

type Plant = {
  name: string
  rel: string
  source: string
  reason: string
}

const PLANTS: Plant[] = [
  { name: "text-destructive plain", rel: "app/login/page.tsx", source: `export function Page() { return <p className="text-destructive">x</p> }`, reason: "text-destructive" },
  { name: "text-destructive through cn and a constant", rel: "app/login/page.tsx", source: `const LOOK = "text-destructive"; export function Page() { return <div className={cn(LOOK)} /> }`, reason: "text-destructive" },
  { name: "built up in a template", rel: "app/login/page.tsx", source: "export const planted = `text-${\"destructive\"}`", reason: "built-up class name" },
  { name: "text-red-600", rel: "app/login/page.tsx", source: `export function Page() { return <p className="text-red-600">x</p> }`, reason: "palette" },
  { name: "role=alert", rel: "app/login/page.tsx", source: `export function Page() { return <p role="alert">x</p> }`, reason: "role=alert" },
  { name: "role={r}", rel: "app/login/page.tsx", source: `export function Page() { const r = "alert"; return <p role={r}>x</p> }`, reason: "role=alert" },
  { name: "aria-live", rel: "app/login/page.tsx", source: `export function Page() { return <p aria-live="polite">x</p> }`, reason: "aria-live" },
  { name: "statusColours.attention.soft", rel: "app/login/page.tsx", source: `export function Page() { return <div className={statusColours.attention.soft} /> }`, reason: "soft" },
  { name: "statusColours[\"problem\"].soft", rel: "app/login/page.tsx", source: `const planted = statusColours["problem"].soft`, reason: "statusColours bracket" },
  { name: "const { problem } = statusColours", rel: "app/login/page.tsx", source: `const { problem } = statusColours`, reason: "destructured statusColours" },
  { name: "statusColours.problem.text", rel: "app/login/page.tsx", source: `const planted = statusColours.problem.text`, reason: "problem.text" },
  { name: "Unable to save. in ActionError", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <ActionError>Unable to save.</ActionError> }`, reason: "Unable to" },
  { name: "Unable to in a template string", rel: "lib/actions/contacts.ts", source: "export const msg = `Unable to save.`", reason: "Unable to" },
  { name: "Unable to in lib/actions", rel: "lib/actions/contacts.ts", source: `export function save() { return { error: "Unable to save." } }`, reason: "Unable to" },
  { name: "Failed to send. in a route", rel: "app/api/email/send/route.ts", source: `export function POST() { return { error: "Failed to send." } }`, reason: "Failed to" },
  { name: "Can't save this. Try again.", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <ButtonRow error="Can't save this. Try again." /> }`, reason: "words not from message-words" },
  { name: "Name is required.", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <ActionError>Name is required.</ActionError> }`, reason: "is required" },
  { name: "Please try again later.", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <ButtonRow error="Please try again later." /> }`, reason: "words not from message-words" },
  { name: "That went wrong, sorry.", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <ButtonRow error="That went wrong, sorry." /> }`, reason: "words not from message-words" },
  { name: "constant string given to ButtonRow error=", rel: "app/practice/practice-form.tsx", source: `const M = "Oops."; export function Page() { return <ButtonRow error={M} /> }`, reason: "words not from message-words" },
  { name: "setError(\"Oops.\")", rel: "app/login/page.tsx", source: `export function Page() { const [error, setError] = useState<string | null>(null); function go() { setError("Oops.") } return <ButtonRow error={error} /> }`, reason: "set state words" },
  { name: "Loading…", rel: "app/login/page.tsx", source: `const planted = "Loading…"`, reason: "Loading…" },
  { name: "Loading...", rel: "app/login/page.tsx", source: `const planted = "Loading..."`, reason: "hand-written working line" },
  { name: "Sending…", rel: "app/login/page.tsx", source: `const planted = "Sending…"`, reason: "hand-written working line" },
  { name: "<p>No claims yet.</p>", rel: "app/funding/claims/page.tsx", source: `export function Page() { return <p>No claims yet.</p> }`, reason: "hand-written empty line" },
  { name: "<p>There are no claims.</p>", rel: "app/funding/claims/page.tsx", source: `export function Page() { return <p>There are no claims.</p> }`, reason: "hand-written empty line" },
  { name: "<EmptyLine>No claims here.</EmptyLine>", rel: "app/funding/claims/page.tsx", source: `export function Page() { return <EmptyLine>No claims here.</EmptyLine> }`, reason: "words not from message-words" },
  { name: "constant given to RecordList empty=", rel: "app/funding/claims/page.tsx", source: `const EMPTY = "No claims yet."; export function Page() { return <RecordList empty={EMPTY} /> }`, reason: "empty words not from message-words" },
  { name: "<Notice className>", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <Notice tone="attention" className="p-1">x</Notice> }`, reason: "className" },
  { name: "wrapper with [&_p]:text-lg", rel: "components/shared/buttons/button-row.tsx", source: `export function Page() { return <div className="[&_p]:text-lg"><ActionError>{couldNot("save")}</ActionError></div> }`, reason: "wrapper changes a message look" },
  { name: "wrapper with text-center", rel: "components/shared/buttons/button-row.tsx", source: `export function Page() { return <div className="text-center"><ActionError>{couldNot("save")}</ActionError></div> }`, reason: "wrapper changes a message look" },
  { name: "ActionError beside a ButtonRow", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <><ActionError>{couldNot("save")}</ActionError><ButtonRow /></> }`, reason: "ActionError outside" },
  { name: "alert()", rel: "app/login/page.tsx", source: `export function ask() { return alert("x") }`, reason: "popup" },
  { name: "window.confirm()", rel: "app/login/page.tsx", source: `export function ask() { return window.confirm("x") }`, reason: "popup" },
  { name: "<p>Saved.</p>", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <p>Saved.</p> }`, reason: "hand-written done line" },
  { name: "<Notice tone=\"problem\"> in a new place", rel: "app/practice/practice-form.tsx", source: `export function Page() { return <Notice tone="problem">x</Notice> }`, reason: "Notice tone=problem" },
  { name: "actionErrorLook imported in a page", rel: "app/login/page.tsx", source: `import { actionErrorLook } from "@/lib/ui/message-look"\nexport function Page() { return null }`, reason: "message-look imported" },
  { name: "own banner", rel: "app/practice/practice-form.tsx", source: `import { showDone } from "@/components/shared/messages"\nexport function go() { showDone("Done") }`, reason: "showDone outside" },
  { name: "own email sent line", rel: "app/practice/practice-form.tsx", source: `import { emailSentTo } from "@/lib/ui/message-words"\nexport function Page() { return <StatusLine>{emailSentTo("a")}</StatusLine> }`, reason: "emailSentTo outside" },
  { name: "text-destructive in app/q", rel: "app/q/client-assessment-form.tsx", source: `export function Page() { return <p className="text-destructive">x</p> }`, reason: "text-destructive" },
  { name: "text-destructive in components/shared/fields/", rel: "components/shared/fields/field.tsx", source: `export function Page() { return <p className="text-destructive">x</p> }`, reason: "text-destructive" },
  { name: "text-destructive in components/shared/messages/", rel: "components/shared/messages/action-error.tsx", source: `export function Page() { return <p className="text-destructive">x</p> }`, reason: "text-destructive" },
]

const REQUIRED = [
  "text-destructive plain",
  "text-destructive through cn and a constant",
  "built up in a template",
  "text-red-600",
  "role=alert",
  "role={r}",
  "aria-live",
  "statusColours.attention.soft",
  "statusColours[\"problem\"].soft",
  "const { problem } = statusColours",
  "statusColours.problem.text",
  "Unable to save. in ActionError",
  "Unable to in a template string",
  "Unable to in lib/actions",
  "Failed to send. in a route",
  "Can't save this. Try again.",
  "Name is required.",
  "Please try again later.",
  "That went wrong, sorry.",
  "constant string given to ButtonRow error=",
  "setError(\"Oops.\")",
  "Loading…",
  "Loading...",
  "Sending…",
  "<p>No claims yet.</p>",
  "<p>There are no claims.</p>",
  "<EmptyLine>No claims here.</EmptyLine>",
  "constant given to RecordList empty=",
  "<Notice className>",
  "wrapper with [&_p]:text-lg",
  "wrapper with text-center",
  "ActionError beside a ButtonRow",
  "alert()",
  "window.confirm()",
  "<p>Saved.</p>",
  "<Notice tone=\"problem\"> in a new place",
  "actionErrorLook imported in a page",
  "own banner",
  "own email sent line",
  "text-destructive in app/q",
  "text-destructive in components/shared/fields/",
  "text-destructive in components/shared/messages/",
]

assert.deepEqual(
  REQUIRED.filter((name) => !PLANTS.some((plant) => plant.name === name)),
  [],
  "a required plant is missing from the guard",
)

const broken = `export function Page() { return <p className="text-destructive">x</p> }`
assert.ok(checkMessageSource("app/broken.tsx", broken).length > 0, "text-destructive")
console.log("broken text-destructive:", checkMessageSource("app/broken.tsx", broken).join(" | "))

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkMessageSource(plant.rel, plant.source)
  if (!hits.some((hit) => hit.includes(plant.reason))) missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)
console.log(`plants caught: ${PLANTS.length}`)

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/message-guard.selftest.ts") continue
  offenders.push(...checkMessageSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

assert.deepEqual(offenders, [], `Message guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)

const elapsed = Date.now() - started
assert.ok(elapsed < 10_000, `message guard took ${elapsed}ms`)
console.log(`message-guard.selftest.ts: ok (${elapsed}ms)`)
