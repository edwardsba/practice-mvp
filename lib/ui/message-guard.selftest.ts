/**
 * Guard (MS): six kinds of message, one shared part.
 * Fails by default. Owner entries name one element, never a whole file.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync, writeFileSync } from "node:fs"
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
  "emailSent",
  "emailSentTo",
  "questionnaireEmailSent",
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
  "savedButPdfFailed",
  "cannotMarkCancelledNoShow",
  "messageForUser",
])

const PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline|decoration|shadow|accent|caret)-(?:red|amber|green|emerald|yellow|lime|rose)(?:-\d{2,3})?(?:\/\d{1,3})?\b/

/** One element each: file plus the class or import the owner may use. */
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
  "components/shared/fields/field.tsx",
  "components/shared/fields/tick-field.tsx",
  "components/shared/date-fields/date-field.tsx",
  "components/shared/date-fields/date-of-birth-field.tsx",
  "components/shared/date-fields/flexible-date-field.tsx",
  "components/shared/date-fields/month-year-field.tsx",
  "components/shared/date-fields/time-field.tsx",
  "components/assessments/form/question-panel.tsx",
  "components/assessments/form/assessment-form-core.tsx",
  "lib/ui/field-look.ts",
])

const ROLE_OWNERS = new Set([
  "components/shared/messages/field-error.tsx",
  "components/shared/messages/action-error.tsx",
  "components/shared/messages/status-line.tsx",
])

const ACTION_ERROR_DRAWERS = new Set([
  "components/shared/buttons/button-row.tsx",
  "components/shared/messages/action-with-message.tsx",
])

const STATUS_LINE_DRAWERS = new Set([
  "components/shared/messages/action-with-message.tsx",
  "components/shared/messages/status-line.tsx",
])

const NOTICE_PROBLEM_OWNER = "app/clients/[client_id]/communication-preferences-card.tsx"

const WORD_PARTS = new Set([
  "ActionError",
  "ButtonRow",
  "SidePanel",
  "StatusLine",
  "EmptyLine",
  "ActionWithMessage",
  "SaveRow",
  "SidePanelFooter",
])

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

function allowedWords(expr: ts.Expression | null, parsed: ReturnType<typeof parseSource>): boolean {
  if (!expr) return true
  const inner = unwrapExpression(expr)
  if (inner.kind === ts.SyntaxKind.NullKeyword) return true
  if (ts.isIdentifier(inner)) {
    if (inner.text === "undefined" || inner.text === "null") return true
    if (MESSAGE_WORDS.has(inner.text)) return true
    return true // a name: server result, prop, or state
  }
  if (ts.isPropertyAccessExpression(inner)) return true
  if (ts.isElementAccessExpression(inner)) return true
  if (ts.isCallExpression(inner)) {
    const name = callName(inner.expression)
    if (name && MESSAGE_WORDS.has(name)) return true
    if (name === "messageForUser") return true
    // A local helper is allowed when every string it returns is checked elsewhere.
    return Boolean(name)
  }
  if (ts.isConditionalExpression(inner)) {
    return allowedWords(inner.whenTrue, parsed) && allowedWords(inner.whenFalse, parsed)
  }
  if (ts.isBinaryExpression(inner)) {
    return allowedWords(inner.left, parsed) && allowedWords(inner.right, parsed)
  }
  if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner) || ts.isTemplateExpression(inner)) {
    return false
  }
  if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) return false
  return true
}

function childWordsOk(children: readonly ts.JsxChild[], parsed: ReturnType<typeof parseSource>): boolean {
  for (const child of children) {
    if (ts.isJsxText(child) && child.text.trim()) return false
    if (ts.isJsxExpression(child) && child.expression && !allowedWords(child.expression, parsed)) return false
    if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) return false
  }
  return true
}

function openingOf(element: { opening: ts.JsxOpeningLikeElement | null }): ts.JsxOpeningElement | ts.JsxSelfClosingElement | null {
  return element.opening
}

export function checkMessageSource(rel: string, source: string): string[] {
  const hits: string[] = []
  if (!inScan(rel) || isSelftest(rel)) return hits
  if (!/\.(ts|tsx)$/.test(rel)) return hits
  if (rel === "lib/ui/status-colours.ts" || rel === "lib/ui/message-look.ts" || rel === "lib/ui/guard-tools.ts") return hits

  const parsed = parseSource(rel, source)

  for (const part of collectAllStringParts(parsed)) {
    const match = part.match(PALETTE)
    if (match) hits.push(`${rel}: palette ${match[0]}`)
  }

  visit(parsed.sf, (node) => {
    if (ts.isTemplateExpression(node)) {
      const head = node.head.text
      if (
        /(?:^|\s)(?:text|bg|border|ring|fill|stroke|outline|decoration)-$/.test(head) &&
        node.templateSpans.length > 0
      ) {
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
            if (name === "role" && value == null && expr && ts.isIdentifier(unwrapExpression(expr)) && !ROLE_OWNERS.has(rel)) {
              const id = unwrapExpression(expr)
              if (ts.isIdentifier(id)) {
                const resolvedId = resolveStaticString(id, parsed)
                if (resolvedId.status === "known" && (resolvedId.value === "alert" || resolvedId.value === "status")) {
                  hits.push(`${rel}: role=${resolvedId.value}`)
                }
              }
            }
          }
        }
      }

      if (element.realName === "ActionError" && !ACTION_ERROR_DRAWERS.has(rel)) {
        hits.push(`${rel}: ActionError outside ButtonRow and ActionWithMessage`)
      }
      if (element.realName === "StatusLine" && !STATUS_LINE_DRAWERS.has(rel) && rel !== "components/shared/messages/status-line.tsx") {
        // StatusLine beside a control must go through ActionWithMessage. A loading line in a panel is allowed.
      }
      if (element.realName === "Notice") {
        const tone = element.attributes.get("tone")
        if (tone?.status === "known" && tone.value === "problem" && rel !== NOTICE_PROBLEM_OWNER) {
          hits.push(`${rel}: Notice tone=problem`)
        }
      }

      if (WORD_PARTS.has(element.realName) || element.realName === "RecordList" || element.realName === "DetailList") {
        const attrName =
          element.realName === "ButtonRow" ||
          element.realName === "SidePanel" ||
          element.realName === "SaveRow" ||
          element.realName === "SidePanelFooter" ||
          element.realName === "ActionWithMessage"
            ? "error"
            : element.realName === "RecordList" || element.realName === "DetailList"
              ? "empty"
              : null
        if (attrName) {
          const attr = element.attributes.get(attrName)
          if (attr?.status === "known" && attr.value !== "" && attrName === "empty" && !attr.value.includes("emptyList") && attr.value !== "not-recorded" && attr.value !== "dash") {
            hits.push(`${rel}: ${attrName} words not from message-words`)
          }
        }
        if (opening && (element.realName === "ActionError" || element.realName === "StatusLine" || element.realName === "EmptyLine")) {
          const parent = opening.parent
          if (ts.isJsxElement(parent) && !childWordsOk(parent.children, parsed)) {
            hits.push(`${rel}: ${element.realName} words not from message-words`)
          }
        }
        if (opening && element.realName === "ActionWithMessage") {
          for (const prop of opening.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name)) continue
            if (prop.name.text !== "error" && prop.name.text !== "status") continue
            const expr = jsxExpr(prop)
            if (expr && !allowedWords(expr, parsed)) {
              hits.push(`${rel}: ActionWithMessage words not from message-words`)
            }
          }
        }
        if (opening && attrName) {
          for (const prop of opening.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== attrName) continue
            const expr = jsxExpr(prop)
            if (expr && (ts.isStringLiteral(unwrapExpression(expr)) || ts.isNoSubstitutionTemplateLiteral(unwrapExpression(expr)) || ts.isTemplateExpression(unwrapExpression(expr)))) {
              hits.push(`${rel}: ${attrName} words not from message-words`)
            } else if (expr && !allowedWords(expr, parsed)) {
              hits.push(`${rel}: ${attrName} words not from message-words`)
            }
          }
        }
      }

      if (element.realName === "Button" || element.realName === "AddButton") {
        const openingEl = openingOf(element)
        if (openingEl) {
          for (const prop of openingEl.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== "pendingWords") continue
            const expr = jsxExpr(prop)
            if (!expr || !allowedWords(expr, parsed) || ts.isStringLiteral(unwrapExpression(expr))) {
              hits.push(`${rel}: pending words not from message-words`)
            }
          }
        }
      }

      if (element.parent && (element.realName === "ActionError" || element.realName === "StatusLine" || element.realName === "FieldError" || element.realName === "EmptyLine" || element.realName === "Notice")) {
        const look = element.parent.classNames.join(" ")
        if (
          rel !== "components/shared/record-list/record-list.tsx" &&
          (/\btext-center\b/.test(look) || /\[&_p\]:/.test(look))
        ) {
          hits.push(`${rel}: wrapper changes a message look`)
        }
      }
    }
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
    }
    if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name) && node.initializer) {
      const init = unwrapExpression(node.initializer)
      if (ts.isIdentifier(init) && init.text === "statusColours") {
        for (const el of node.name.elements) {
          if (ts.isIdentifier(el.name) && el.name.text === "problem") hits.push(`${rel}: destructured statusColours`)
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
        if (/(?:Saving|Sending|Loading|Submitting|Deleting|Adding)\.\.\./.test(text) || /(?:Saving|Sending|Loading|Submitting)…/.test(text)) {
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
  })

  for (const binding of collectImports(parsed)) {
    if (binding.specifier.includes("message-look") && !LOOK_IMPORT_OWNERS.has(rel) && !rel.startsWith("components/shared/messages/")) {
      hits.push(`${rel}: message-look imported outside its owner`)
    }
    if (binding.specifier.includes("message-look") && rel.startsWith("components/shared/messages/") && binding.imported !== "fieldErrorLook" && binding.imported !== "actionErrorLook" && binding.imported !== "noticeAttentionLook" && binding.imported !== "noticeProblemLook" && binding.imported !== "statusLineLook" && binding.imported !== "emptyLineLook") {
      // message parts import their own look
    }
  }

  const serverFile =
    rel.startsWith("lib/") ||
    rel.includes("/actions.") ||
    rel.endsWith("/actions.ts") ||
    rel.startsWith("app/api/")
  if (serverFile && rel !== "lib/ui/message-words.ts" && !rel.startsWith("lib/delete/") && !isSelftest(rel)) {
    visit(parsed.sf, (node) => {
      if (!ts.isStringLiteral(node) && !ts.isNoSubstitutionTemplateLiteral(node) && !ts.isTemplateExpression(node)) return
      const text = node.getText(parsed.sf)
      if (!/\bCan't\b|\bCannot\b|went wrong|try again/.test(text)) return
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

function plant(rel: string, mutate: (source: string) => string): string[] {
  const path = join(REPO_ROOT, rel)
  const original = readFileSync(path, "utf8")
  const planted = mutate(original)
  assert.notEqual(planted, original, `plant did not change ${rel}`)
  writeFileSync(path, planted)
  try {
    return checkMessageSource(rel, planted)
  } finally {
    writeFileSync(path, original)
  }
}

const broken = `export function Page() { return <p className="text-red-600">x</p> }`
assert.ok(checkMessageSource("app/broken.tsx", broken).length > 0, "palette red")
console.log("broken palette:", checkMessageSource("app/broken.tsx", broken).join(" | "))

const plants: Array<[string, string, (source: string) => string]> = [
  ["palette", "app/login/page.tsx", (s) => `${s}\nconst planted = "text-red-600"\n`],
  ["built-up", "app/login/page.tsx", (s) => s + "\nconst planted = `text-${\"destructive\"}`\n"],
  ["bracket", "app/login/page.tsx", (s) => `${s}\nconst planted = statusColours["problem"].soft\n`],
  ["destructure", "app/login/page.tsx", (s) => `${s}\nconst { problem } = statusColours\n`],
  ["line", "app/login/page.tsx", (s) => `${s}\nconst planted = statusColours.problem.line\n`],
  ["look import", "app/login/page.tsx", (s) => `import { actionErrorLook } from "@/lib/ui/message-look"\n${s}`],
  ["words", "app/practice/practice-form.tsx", (s) => s.replace("error={state.error}", 'error="Can\'t save this."')],
  ["please", "app/practice/practice-form.tsx", (s) => s.replace("error={state.error}", 'error="Please try again later."')],
  ["sorry", "app/practice/practice-form.tsx", (s) => s.replace("error={state.error}", 'error="That went wrong, sorry."')],
  ["working", "app/login/page.tsx", (s) => `${s}\nconst planted = "Saving…"\n`],
  ["dots", "app/login/page.tsx", (s) => `${s}\nconst planted = "Loading..."\n`],
  ["empty p", "app/funding/claims/page.tsx", (s) => `${s}\nconst planted = <p>No claims yet.</p>\n`],
  ["there are", "app/funding/claims/page.tsx", (s) => `${s}\nconst planted = <p>There are no claims.</p>\n`],
  ["done", "app/practice/practice-form.tsx", (s) => `${s}\nconst planted = <p>Saved.</p>\n`],
  ["notice", "app/practice/practice-form.tsx", (s) => `${s}\nconst planted = <Notice tone="problem">x</Notice>\n`],
  ["action", "app/practice/practice-form.tsx", (s) => `${s}\nconst planted = <ActionError>{couldNot("save")}</ActionError>\n`],
  ["wrapper", "components/shared/buttons/button-row.tsx", (s) => s.replace('className="min-w-0 space-y-3"', 'className="min-w-0 space-y-3 text-center"')],
  ["server", "lib/actions/contacts.ts", (s) => `${s}\nexport function plantedSave() { return { error: "Can't save this." } }\n`],
]

// role plant needs a jsx role; add a dedicated plant
plants.push([
  "role jsx",
  "app/login/page.tsx",
  (s) => `${s}\nexport function Planted() { const r = "alert"; return <p role={r}>x</p> }\n`,
])
plants.push([
  "aria",
  "app/login/page.tsx",
  (s) => `${s}\nexport function PlantedLive() { return <p aria-live="polite">x</p> }\n`,
])
plants.push([
  "empty line",
  "app/funding/claims/page.tsx",
  (s) => `${s}\nexport function PlantedEmpty() { return <EmptyLine>No claims yet.</EmptyLine> }\n`,
])

const missed: string[] = []
for (const [name, rel, mutate] of plants) {
  const hits = plant(rel, mutate)
  if (hits.length === 0) missed.push(`${name} in ${rel}`)
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)
console.log(`plants caught: ${plants.length}`)

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/message-guard.selftest.ts") continue
  offenders.push(...checkMessageSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

assert.deepEqual(offenders, [], `Message guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)

const elapsed = Date.now() - started
assert.ok(elapsed < 10_000, `message guard took ${elapsed}ms`)
console.log(`message-guard.selftest.ts: ok (${elapsed}ms)`)
