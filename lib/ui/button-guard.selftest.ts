/**
 * Guard (BT-1 to BT-10): one button, one row of buttons.
 * Fails by default. Reads code with the shared TypeScript tools (GU-10).
 * An exception names one element (file, component and exact classes).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  ADD_WORD_EXCEPTIONS,
  SAVE_PHRASES,
} from "@/lib/ui/button-words"
import { buttonBaseLook, buttonKindLook } from "@/lib/ui/button-look"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  collectTexts,
  parseSource,
  resolveAllStaticStrings,
  ts,
  unwrapExpression,
  visit,
  walkRepoFiles,
  lookConflicts,
  type JsxElementInfo,
  type ParsedSource,
} from "@/lib/ui/guard-tools"

let repoSources: Map<string, string> | null = null

const SHARED_PREFIXES = [
  "components/shared/buttons/",
  "components/ui/button.tsx",
]

const LOOK_FILE = "lib/ui/button-look.ts"

/** Named exceptions: one element, with its reason. Fails when it matches nothing. */
const EXCEPTIONS: {
  path: string
  component: string
  classes: string
  reason: string
}[] = [
  {
    path: "components/client-background/client-answer-line.tsx",
    component: "ClientAnswerUseButton",
    classes: "clientUseButtonClass",
    reason: "Purple client answer button (BT-11).",
  },
  {
    path: "components/client-background/client-answer-line.tsx",
    component: "ClientAnswerKeepButton",
    classes: "clientAnswerButtonLook",
    reason: "Keep on a client answer line (BT-11).",
  },
  {
    path: "components/client-background/client-answer-line.tsx",
    component: "ClientAnswerLinkButton",
    classes: "statusColours.client.pill",
    reason: "Link on a client answer line (BT-11).",
  },
  {
    path: "components/client-background/client-answer-line.tsx",
    component: "ClientAnswerTickButton",
    classes: "clientEntryActionButtonClass",
    reason: "Tick on a waiting client entry (BT-11).",
  },
  {
    path: "components/client-background/client-answer-line.tsx",
    component: "ClientAnswerCrossButton",
    classes: "clientEntryActionButtonClass",
    reason: "Cross on a waiting client entry (BT-11).",
  },
  {
    path: "components/client-background/client-answer-line.tsx",
    component: "ClientAnswerUndoButton",
    classes: "clientAnswerButtonLook",
    reason: "Undo on a client answer line (BT-11).",
  },
  {
    path: "components/client-background/tree-add-control.tsx",
    component: "TreeAddControl",
    classes: "inline-flex size-11 items-center justify-center rounded-full",
    reason: "Tree ⊕ (BT-11).",
  },
  {
    path: "components/client-background/tree-add-control.tsx",
    component: "TreeAddChoiceRow",
    classes: "inline-flex min-h-9 items-center rounded-full",
    reason: "Tree add choices (BT-11).",
  },
  {
    path: "components/client-background/tree-add-control.tsx",
    component: "TreeLineRow",
    classes: "min-w-0 flex-1",
    reason: "Tappable tree line (BT-11).",
  },
  {
    path: "components/client-background/interview-answer-buttons.tsx",
    component: "InterviewAnswerButtons",
    classes: "min-h-10 rounded px-2.5 text-sm",
    reason: "Interview answer row (BT-11).",
  },
  {
    path: "components/client-background/interview-yn-line.tsx",
    component: "InterviewYnLine",
    classes: "role",
    reason: "Interview Yes / No answers (BT-11).",
  },
  {
    path: "components/calendar/calendar-controls.tsx",
    component: "CalendarControls",
    classes: "calendarControlLook",
    reason: "Calendar controls (BT-11).",
  },
  {
    path: "components/calendar/calendar-controls.tsx",
    component: "CalendarControls",
    classes: "calendarIconLook",
    reason: "Calendar icon controls (BT-11).",
  },
  {
    path: "components/calendar/calendar-controls.tsx",
    component: "CalendarControls",
    classes: "calendarViewLook",
    reason: "Calendar view chips (BT-11).",
  },
  {
    path: "components/calendar/calendar-controls.tsx",
    component: "CalendarControls",
    classes: "calendarPlusLook",
    reason: "Calendar new appointment control (BT-11).",
  },
  {
    path: "components/calendar/calendar-controls.tsx",
    component: "CalendarControls",
    classes: "calendarControlActiveLook",
    reason: "Active calendar view (BT-11).",
  },
  {
    path: "components/shared/record-list/record-list.tsx",
    component: "SlimRow",
    classes: "rowClass",
    reason: "Tappable record list row (BT-11).",
  },
  {
    path: "components/shared/record-list/record-list.tsx",
    component: "TableView",
    classes: "text-left font-semibold",
    reason: "Record list name button (BT-11).",
  },
  {
    path: "components/shared/details/record-card.tsx",
    component: "RecordCard",
    classes: "look",
    reason: "Tappable record card (BT-11).",
  },
  {
    path: "components/shared/section-card/section-card.tsx",
    component: "SectionCard",
    classes:
      "absolute inset-0 w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    reason: "A whole section card that opens something (BT-11).",
  },
  {
    path: "components/shared/section-card/fold-heading.tsx",
    component: "FoldHeading",
    classes: "flex min-h-11 w-full min-w-0 items-center gap-3 text-left",
    reason: "Folding card heading (BT-11).",
  },
  {
    path: "components/shared/section-progress-chips.tsx",
    component: "SectionProgressChips",
    classes: "chipRefs",
    reason: "Progress chips (BT-11).",
  },
  {
    path: "components/app-nav.tsx",
    component: "NavDropdownMenu",
    classes: "appMenuButtonLook",
    reason: "App menu (BT-11).",
  },
  {
    path: "components/app-nav.tsx",
    component: "MobileNav",
    classes: "iconButtonLook",
    reason: "App menu icon (BT-11).",
  },
  {
    path: "app/appointments/appointments-filter.tsx",
    component: "AppointmentsFilter",
    classes: "filterButtonLook",
    reason: "Appointments list filters (BT-11).",
  },
  {
    path: "app/session-notes/session-notes-filter.tsx",
    component: "SessionNotesFilter",
    classes: "filterButtonLook",
    reason: "Session notes filters, same look as appointments filters (BT-11).",
  },
  {
    path: "components/report/letter-body-editor.tsx",
    component: "LetterBodyEditor",
    classes: "letterToolbarButtonLook",
    reason: "Letter editor toolbar (BT-11).",
  },
  {
    path: "components/email-templates/email-template-form.tsx",
    component: "EmailTemplateForm",
    classes: "emailChipLook",
    reason: "Email template variable chips (BT-11).",
  },
  {
    path: "components/shared/send-email-panel/send-kinds.tsx",
    component: "SendKindExtraControls",
    classes: "emailChipLook",
    reason: "Email template variable chips in the send panel (BT-11).",
  },
  {
    path: "components/shared/side-panel.tsx",
    component: "SidePanel",
    classes: "sidePanelScrimClass",
    reason: "Side panel dismiss layer, not a button in this sense.",
  },
  {
    path: "components/ui/dialog.tsx",
    component: "DialogContent",
    classes: "overlayCloseLook",
    reason: "Dialog close icon (BT-11).",
  },
  {
    path: "components/ui/sheet.tsx",
    component: "SheetContent",
    classes: "overlayCloseLook",
    reason: "Sheet close icon (BT-11).",
  },
  {
    path: "components/shared/card-corner/card-corner.tsx",
    component: "CardEditButton",
    classes: "cardCornerLook",
    reason: "Card corner control (PG-7).",
  },
  {
    path: "components/shared/card-corner/card-corner.tsx",
    component: "CardCornerButton",
    classes: "cardCornerLook",
    reason: "Card corner control (PG-7).",
  },
  {
    path: "components/shared/document-menu/menu-trigger-button.tsx",
    component: "MenuTriggerButton",
    classes: "cardCornerIconLook",
    reason: "The ☰ button in a card's corner (PG-8).",
  },
  {
    path: "components/ui/back-button.tsx",
    component: "BackButton",
    classes: "backButtonLook",
    reason: "Back button (PG-2, BT-11).",
  },
  {
    path: "components/ui/status-transition-control.tsx",
    component: "StatusTransitionControl",
    classes: "inline-flex rounded-md focus-visible:outline-none",
    reason: "Status badge that opens a dropdown menu (BT-11).",
  },
  {
    path: "app/clients/[client_id]/assessments/start/start-assessment-row.tsx",
    component: "StartAssessmentRow",
    classes: "rowClasses",
    reason: "Tappable start-assessment row (BT-11).",
  },
  {
    path: "components/assessments/form/element-control.tsx",
    component: "ElementControl",
    classes: "inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-primary",
    reason: "Change opens the on-file value to edit (BT-5).",
  },
  {
    path: "components/assessments/form/list-entry-input.tsx",
    component: "ListEntryInput",
    classes: "shrink-0 text-sm text-primary underline-offset-4 hover:underline",
    reason: "Edit opens the list entry (BT-5).",
  },
  {
    path: "components/assessments/form/list-entry-input.tsx",
    component: "ListEntryInput",
    classes: "min-h-11 w-full text-left text-sm text-muted-foreground",
    reason: "Hint that focuses the empty field. Left for Ben.",
  },
  {
    path: "components/client-background/caregivers-section.tsx",
    component: "CaregiversSection",
    classes: "flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium",
    reason: "Tappable unplaced row (BT-11).",
  },
  {
    path: "components/client-background/caregivers-section.tsx",
    component: "CaregiversSection",
    classes: "flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left",
    reason: "Tappable Who raised you row (BT-11).",
  },
  {
    path: "components/client-background/context-strip.tsx",
    component: "ContextStrip",
    classes: "text-primary underline-offset-2 hover:underline",
    reason: "Change opens the context editor (BT-5).",
  },
  {
    path: "components/client-background/interview-intimate-section.tsx",
    component: "AddToBlockPanel",
    classes: "flex min-h-12 w-full items-center justify-between rounded-md border px-3 text-sm font-medium",
    reason: "Tappable chooser row. Left for Ben.",
  },
  {
    path: "components/client-background/interview-relationship-status-line.tsx",
    component: "InterviewRelationshipLine",
    classes: "flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left",
    reason: "Tappable relationship status row (BT-11).",
  },
  {
    path: "components/client-background/interview-section-row.tsx",
    component: "StillToAskButton",
    classes: "flex min-h-11 w-full items-center rounded-md border border-dashed",
    reason: "Still to ask row (BT-11).",
  },
  {
    path: "components/client-background/interview-section-row.tsx",
    component: "EmptyListAddRow",
    classes: "flex min-h-11 w-full items-center gap-1.5 rounded-sm text-left",
    reason: "Still to ask add row (BT-11).",
  },
  {
    path: "components/client-background/worth-checking.tsx",
    component: "WorthCheckingLinks",
    classes: "text-left underline",
    reason: "Jump link, not a button action (BT-5).",
  },
  {
    path: "components/ui/confirm-dialog.tsx",
    component: "ConfirmDialog",
    classes: "text-left underline",
    reason: "Worth-checking jump link, not a button action (BT-5).",
  },
  {
    path: "components/funding/claims-funding-page.tsx",
    component: "ApprovalCardBody",
    classes: "text-sm font-medium text-primary hover:underline",
    reason: "Attach to a claim › opens the picker (BT-5).",
  },
  {
    path: "components/shared/record-panel/record-panel.tsx",
    component: "ChooseStep",
    classes: "fieldPickerRowLook(",
    reason: "A row in the choosing step (BT-11, PN-2).",
  },
  {
    path: "components/shared/record-picker/record-picker.tsx",
    component: "RecordPicker",
    classes: "fieldPickerBoxLook(",
    reason: "The box of the one picker: a field that opens the choosing step (FD-16).",
  },
  {
    path: "components/shared/date-fields/date-picker.tsx",
    component: "DatePicker",
    classes: 'name="Previous month"',
    reason: "The date picker's own month arrows, beside each other (BT-11, DT-8).",
  },
  {
    path: "components/shared/date-fields/date-picker.tsx",
    component: "DatePicker",
    classes: 'name="Next month"',
    reason: "The date picker's own month arrows, beside each other (BT-11, DT-8).",
  },
  {
    path: "components/shared/date-fields/date-picker.tsx",
    component: "DatePicker",
    classes: "onPick(today)",
    reason: "The date picker's Today, at the left of its bottom row (BT-11, DT-8).",
  },
  {
    path: "components/shared/date-fields/date-picker.tsx",
    component: "DatePicker",
    classes: 'onPick("")',
    reason: "The date picker's Clear, at the right of its bottom row (BT-11, DT-8).",
  },
  {
    path: "components/calendar/calendar-timed-grid.tsx",
    component: "AppointmentBlock",
    classes: "flex h-full min-h-0 flex-col justify-center truncate rounded-md border",
    reason: "Appointment drawn on the calendar (BT-11).",
  },
  {
    path: "components/calendar/calendar-timed-grid.tsx",
    component: "AppointmentBlock",
    classes: "flex h-full min-h-0 flex-col justify-center gap-1 truncate rounded-md border",
    reason: "Appointment drawn on the calendar (BT-11).",
  },
  {
    path: "components/assessments/add-assessment-menu.tsx",
    component: "HeaderAddButton",
    classes: "buttonLook",
    reason: "Header action that opens a menu. The look comes from button-look.ts.",
  },
  {
    path: "app/clients/[client_id]/assessments/import-sage-sr-dialog.tsx",
    component: "ImportTrigger",
    classes: "buttonLook",
    reason: "Dialog trigger. The look comes from button-look.ts.",
  },
  {
    path: "components/shared/details/value-button.tsx",
    component: "ValueButton",
    classes: "relative block w-full cursor-pointer text-left text-sm font-medium text-foreground",
    reason: "Saved value that opens its editor (BT-6).",
  },
]

const LOOK_TOKENS =
  /\b(?:h-\d|h-\[|min-h-\d|min-h-\[|size-\d|rounded-|bg-primary|bg-secondary|bg-destructive|bg-background|border-border|border-dashed|border-input|text-primary-foreground|px-\d)/

const ACTION_BUTTONS = new Set(["Button", "AddButton", "IconButton", "RemoveEntry", "button"])
const ROW_PARTS = new Set([
  "ButtonRow",
  "SaveRow",
  "PageHeader",
  "ConfirmDialog",
  "SidePanel",
  "SidePanelFooter",
])

function isShared(rel: string): boolean {
  return SHARED_PREFIXES.some((prefix) => rel === prefix || rel.startsWith(prefix))
}

function lookOwners(rel: string): boolean {
  return (
    isShared(rel) ||
    rel.startsWith("components/shared/card-corner/") ||
    rel.startsWith("components/shared/document-menu/") ||
    rel === "components/ui/back-button.tsx" ||
    rel === "components/ui/dialog.tsx" ||
    rel === "components/ui/sheet.tsx"
  )
}

function enclosingComponents(node: ts.Node | null): string[] {
  const names: string[] = []
  let current = node
  while (current) {
    if (ts.isFunctionDeclaration(current) && current.name) names.push(current.name.text)
    if (
      (ts.isFunctionExpression(current) || ts.isArrowFunction(current)) &&
      current.parent &&
      ts.isVariableDeclaration(current.parent) &&
      ts.isIdentifier(current.parent.name)
    ) {
      names.push(current.parent.name.text)
    }
    current = current.parent
  }
  return names
}

function enclosingComponent(node: ts.Node | null): string {
  return enclosingComponents(node)[0] ?? ""
}

function elementLookText(element: JsxElementInfo): string {
  const attr = element.opening?.attributes.properties
    .map((prop) => prop.getText())
    .join(" ") ?? ""
  return `${element.classNames.join(" ")} ${attr}`
}

function exceptionFor(rel: string, element: JsxElementInfo): (typeof EXCEPTIONS)[number] | undefined {
  const components = enclosingComponents(element.opening)
  const hay = elementLookText(element)
  return EXCEPTIONS.filter(
    (item) =>
      item.path === rel &&
      components.includes(item.component) &&
      hay.includes(item.classes),
  ).sort((a, b) => b.classes.length - a.classes.length)[0]
}

function looksLikeButton(element: JsxElementInfo): boolean {
  const classes = element.classNames.join(" ")
  if (element.realName === "Link" || element.realName === "a") {
    return (
      /(?:^|\s)bg-primary/.test(classes) ||
      (/(?:^|\s)rounded-/.test(classes) &&
        /(?:^|\s)(?:border|bg-)/.test(classes) &&
        /(?:^|\s)(?:px-|inline-flex|flex)/.test(classes))
    )
  }
  return LOOK_TOKENS.test(classes)
}

function localFunctions(parsed: ParsedSource): Map<string, ts.ConciseBody | ts.Block> {
  const found = new Map<string, ts.ConciseBody | ts.Block>()
  visit(parsed.sf, (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && node.body) {
      found.set(node.name.text, node.body)
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
    ) {
      found.set(node.name.text, node.initializer.body)
    }
  })
  return found
}

function jsxOf(node: ts.Node): ts.Node[] {
  const out: ts.Node[] = []
  const walk = (current: ts.Node) => {
    if (ts.isJsxElement(current) || ts.isJsxSelfClosingElement(current) || ts.isJsxFragment(current)) {
      out.push(current)
      return
    }
    ts.forEachChild(current, walk)
  }
  walk(node)
  return out
}

function openingOf(node: ts.Node): ts.JsxOpeningLikeElement | null {
  if (ts.isJsxElement(node)) return node.openingElement
  if (ts.isJsxSelfClosingElement(node)) return node
  return null
}

function tagOf(parsed: ParsedSource, node: ts.Node): string {
  const opening = openingOf(node)
  if (!opening) return ""
  const local = opening.tagName.getText()
  return local.includes(".") ? local.split(".").pop()! : local
}

function returnedJsx(body: ts.ConciseBody | ts.Block): ts.Node[] {
  if (!ts.isBlock(body)) return jsxOf(body)
  const found: ts.Node[] = []
  const walk = (node: ts.Node) => {
    if (ts.isReturnStatement(node) && node.expression) found.push(...jsxOf(node.expression))
    else ts.forEachChild(node, walk)
  }
  walk(body)
  return found
}

/** Buttons shown together under this node. A choice counts the larger branch. A row holds its own buttons. */
function buttonsTogether(
  parsed: ParsedSource,
  node: ts.Node,
  functions: Map<string, ts.ConciseBody | ts.Block>,
  seen: Set<string>,
  elements: JsxElementInfo[],
  rel: string,
): number {
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
    const tag = tagOf(parsed, node)
    if (ROW_PARTS.has(tag)) return 0
    if (ACTION_BUTTONS.has(tag) || tag === "Button") {
      const info = elements.find((element) => element.opening === openingOf(node))
      if (info && exceptionFor(rel, info)) return 0
      return 1
    }
    if (functions.has(tag) && !seen.has(tag)) {
      seen.add(tag)
      const total = returnedJsx(functions.get(tag)!).reduce(
        (sum, child) => sum + buttonsTogether(parsed, child, functions, seen, elements, rel),
        0,
      )
      seen.delete(tag)
      return total
    }
    // A nested card is checked on its own. Only buttons drawn straight in this element count here.
    return 0
  }
  if (ts.isJsxFragment(node)) {
    return node.children.reduce(
      (sum, child) => sum + buttonsTogether(parsed, child, functions, seen, elements, rel),
      0,
    )
  }
  if (ts.isJsxExpression(node) && node.expression) {
    return buttonsTogether(parsed, node.expression, functions, seen, elements, rel)
  }
  if (ts.isParenthesizedExpression(node)) {
    return buttonsTogether(parsed, node.expression, functions, seen, elements, rel)
  }
  if (ts.isConditionalExpression(node)) {
    return Math.max(
      buttonsTogether(parsed, node.whenTrue, functions, seen, elements, rel),
      buttonsTogether(parsed, node.whenFalse, functions, seen, elements, rel),
    )
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    return buttonsTogether(parsed, node.right, functions, seen, elements, rel)
  }
  if (ts.isCallExpression(node)) {
    const callee = node.expression
    const mapped =
      ts.isPropertyAccessExpression(callee) && (callee.name.text === "map" || callee.name.text === "flatMap")
    if (mapped) {
      let each = 0
      for (const arg of node.arguments) each += buttonsTogether(parsed, arg, functions, seen, elements, rel)
      if (each < 1) return 0
      const list = callee.expression
      const known =
        ts.isArrayLiteralExpression(list) ? list.elements.length : null
      if (known != null && known <= 1) return each
      return Math.max(each, 2)
    }
    let total = 0
    for (const arg of node.arguments) total += buttonsTogether(parsed, arg, functions, seen, elements, rel)
    return total
  }
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    return returnedJsx(node.body).reduce(
      (sum, child) => sum + buttonsTogether(parsed, child, functions, seen, elements, rel),
      0,
    )
  }
  let total = 0
  ts.forEachChild(node, (child) => {
    total += buttonsTogether(parsed, child, functions, seen, elements, rel)
  })
  return total
}

function modulePath(fromRel: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) return specifier.slice(2)
  if (!specifier.startsWith(".")) return null
  const base = fromRel.split("/").slice(0, -1)
  for (const part of specifier.split("/")) {
    if (part === "." || part === "") continue
    if (part === "..") base.pop()
    else base.push(part)
  }
  return base.join("/")
}

function exportedSource(rel: string): { rel: string; source: string } | null {
  if (!repoSources) return null
  for (const ext of ["", ".ts", ".tsx"]) {
    const source = repoSources.get(rel + ext)
    if (source) return { rel: rel + ext, source }
  }
  return null
}

function defaultProp(parsed: ParsedSource, component: string, prop: string): ts.Expression | null {
  let found: ts.Expression | null = null
  visit(parsed.sf, (node) => {
    const named =
      (ts.isFunctionDeclaration(node) && node.name?.text === component) ||
      (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === component)
    if (!named) return
    const fn = ts.isFunctionDeclaration(node) ? node : ts.isVariableDeclaration(node) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)) ? node.initializer : null
    if (!fn) return
    for (const param of fn.parameters) {
      if (!ts.isObjectBindingPattern(param.name)) continue
      for (const element of param.name.elements) {
        if (ts.isIdentifier(element.name) && element.name.text === prop && element.initializer) found = element.initializer
        if (element.propertyName && ts.isIdentifier(element.propertyName) && element.propertyName.text === prop && element.initializer) {
          found = element.initializer
        }
      }
    }
  })
  return found
}

const propertyStringCache = new Map<string, string[]>()
const jsxCache = new WeakMap<ParsedSource, JsxElementInfo[]>()

function elementsOf(parsed: ParsedSource): JsxElementInfo[] {
  const cached = jsxCache.get(parsed)
  if (cached) return cached
  const elements = collectJsxElements(parsed)
  jsxCache.set(parsed, elements)
  return elements
}

function propertyStrings(prop: string): string[] {
  const cached = propertyStringCache.get(prop)
  if (cached) return cached
  if (!repoSources) return []
  const values: string[] = []
  for (const [rel, source] of repoSources) {
    if (!/\.(ts|tsx)$/.test(rel) || rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) continue
    const other = parseSource(rel, source)
    visit(other.sf, (node) => {
      if (!ts.isPropertyAssignment(node) || node.name.getText() !== prop) return
      const read = resolveAllStaticStrings(node.initializer, other)
      if (read.status === "known") values.push(...read.values)
    })
  }
  const unique = [...new Set(values)]
  propertyStringCache.set(prop, unique)
  return unique
}

function wordLiterals(node: ts.Node, parsed: ParsedSource, seen: Set<string>): string[] {
  const found: string[] = []
  const walk = (current: ts.Node) => {
    if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) found.push(current.text)
    if (ts.isTemplateHead(current) || ts.isTemplateMiddle(current) || ts.isTemplateTail(current)) found.push(current.text)
    if (ts.isIdentifier(current) && !seen.has(`${parsed.rel}:${current.text}`)) {
      seen.add(`${parsed.rel}:${current.text}`)
      let init: ts.Expression | null = null
      visit(parsed.sf, (item) => {
        if (ts.isVariableDeclaration(item) && ts.isIdentifier(item.name) && item.name.text === current.text && item.initializer) {
          init = item.initializer
        }
      })
      if (init) walk(init)
    }
    ts.forEachChild(current, walk)
  }
  walk(node)
  return found
}

function resolveWordValues(
  expr: ts.Expression,
  parsed: ParsedSource,
  seen = new Set<string>(),
): { status: "known"; values: string[] } | { status: "unknown" } {
  const direct = resolveAllStaticStrings(expr, parsed)
  if (direct.status === "known") return direct
  const inner = unwrapExpression(expr)
  if (
    inner.kind === ts.SyntaxKind.UndefinedKeyword ||
    inner.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isIdentifier(inner) && inner.text === "undefined")
  ) {
    return { status: "known", values: [""] }
  }
  if (
    ts.isBinaryExpression(inner) &&
    (inner.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ||
      inner.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  ) {
    const left = resolveWordValues(inner.left, parsed, seen)
    const right = resolveWordValues(inner.right, parsed, seen)
    if (left.status === "known" && right.status === "known") {
      return { status: "known", values: [...new Set([...left.values, ...right.values])] }
    }
    if (right.status === "known") return right
    return left
  }
  if (ts.isConditionalExpression(inner)) {
    const yes = resolveWordValues(inner.whenTrue, parsed, seen)
    const no = resolveWordValues(inner.whenFalse, parsed, seen)
    if (yes.status === "unknown" || no.status === "unknown") return { status: "unknown" }
    return { status: "known", values: [...new Set([...yes.values, ...no.values])] }
  }
  if (ts.isPropertyAccessExpression(inner)) {
    const objectName = ts.isIdentifier(inner.expression) ? inner.expression.text : ""
    const prop = inner.name.text
    if (!objectName) return { status: "unknown" }
    const fromProps = propertyStrings(prop)
    if (fromProps.length > 0) return { status: "known", values: fromProps }
    const binding = collectImports(parsed).find((item) => item.local === objectName)
    const file = binding ? exportedSource(modulePath(parsed.rel, binding.specifier) ?? "") : { rel: parsed.rel, source: parsed.source }
    if (!file) return { status: "unknown" }
    const target = binding ? parseSource(file.rel, file.source) : parsed
    let found: ts.Expression | null = null
    visit(target.sf, (node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === (binding?.imported ?? objectName) && node.initializer) {
        found = node.initializer
      }
    })
    const objectLiteral = found as ts.Expression | null
    if (!objectLiteral || !ts.isObjectLiteralExpression(objectLiteral)) return { status: "unknown" }
    for (const member of objectLiteral.properties) {
      if (ts.isPropertyAssignment(member) && member.name.getText() === prop) {
        return resolveWordValues(member.initializer, target, seen)
      }
    }
    return { status: "unknown" }
  }
  if (ts.isTemplateExpression(inner)) {
    let values = [inner.head.text]
    for (const span of inner.templateSpans) {
      const part = resolveWordValues(span.expression, parsed, seen)
      if (part.status === "unknown") return { status: "unknown" }
      const next: string[] = []
      for (const left of values) for (const right of part.values) next.push(left + right + span.literal.text)
      values = next
    }
    return { status: "known", values }
  }
  if (ts.isIdentifier(inner)) {
    const key = `${parsed.rel}:${enclosingComponent(inner)}:${inner.text}`
    if (seen.has(key)) return { status: "unknown" }
    seen.add(key)
    const localInit = (() => {
      let found: ts.Expression | null = null
      visit(parsed.sf, (node) => {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === inner.text && node.initializer) {
          found = node.initializer
        }
      })
      return found
    })()
    if (localInit) return resolveWordValues(localInit, parsed, seen)
    const binding = collectImports(parsed).find((item) => item.local === inner.text)
    if (binding) {
      const path = modulePath(parsed.rel, binding.specifier)
      const file = path ? exportedSource(path) : null
      if (!file) return { status: "unknown" }
      const imported = parseSource(file.rel, file.source)
      let found: ts.Expression | null = null
      visit(imported.sf, (node) => {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === binding.imported && node.initializer) {
          found = node.initializer
        }
      })
      if (!found) return { status: "unknown" }
      return resolveWordValues(found, imported, seen)
    }
    if (!repoSources) return { status: "unknown" }
    const component = enclosingComponent(inner)
    const values: string[] = []
    let saw = false
    for (const [rel, source] of repoSources) {
      if (!/\.(ts|tsx)$/.test(rel) || rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) continue
      const other = parseSource(rel, source)
      for (const element of elementsOf(other)) {
        if (element.realName !== component || !element.opening) continue
        if (inner.text === "children" && ts.isJsxElement(element.opening.parent)) {
          saw = true
          const read = wordsOf(other, element.opening)
          if (read.status === "unknown") return { status: "unknown" }
          values.push(...read.values)
          continue
        }
        const passed = attrExpression(element.opening, inner.text)
        if (!passed) {
          const fallback = defaultProp(parsed, component, inner.text)
          if (!fallback) continue
          saw = true
          const read = resolveWordValues(fallback, parsed, seen)
          if (read.status === "unknown") return { status: "unknown" }
          values.push(...read.values)
          continue
        }
        saw = true
        const read = resolveWordValues(passed, other, seen)
        if (read.status === "unknown") {
          const literals = wordLiterals(passed, other, new Set())
          if (literals.length === 0) {
            return { status: "unknown" }
          }
          values.push(...literals)
        } else values.push(...read.values)
      }
    }
    if (!saw) {
      const fallback = defaultProp(parsed, component, inner.text)
      if (fallback) return resolveWordValues(fallback, parsed, seen)
      return { status: "unknown" }
    }
    if (values.length === 0) return { status: "unknown" }
    return { status: "known", values: [...new Set(values)] }
  }
  if (ts.isCallExpression(inner)) {
    const callee = inner.expression
    const name = ts.isIdentifier(callee) ? callee.text : ""
    if (!name) return { status: "unknown" }
    const binding = collectImports(parsed).find((item) => item.local === name)
    const local = !binding
    const file = binding
      ? exportedSource(modulePath(parsed.rel, binding.specifier) ?? "")
      : { rel: parsed.rel, source: parsed.source }
    if (!file) return { status: "unknown" }
    const target = local ? parsed : parseSource(file.rel, file.source)
    const values: string[] = []
    let found = false
    visit(target.sf, (node) => {
      const match =
        (ts.isFunctionDeclaration(node) && node.name?.text === (binding?.imported ?? name) && node.body) ||
        (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === (binding?.imported ?? name))
      if (!match) return
      found = true
      visit(node, (innerNode) => {
        if (ts.isReturnStatement(innerNode) && innerNode.expression) {
          const read = resolveWordValues(innerNode.expression, target, seen)
          if (read.status === "known") values.push(...read.values)
        }
      })
    })
    if (!found || values.length === 0) return { status: "unknown" }
    return { status: "known", values: [...new Set(values)] }
  }
  return { status: "unknown" }
}

/** What's wrong with a button's words (BT-7, BT-10). */
function wordFaults(rel: string, text: string, kind: string): string[] {
  const faults: string[] = []
  const headerAdd = kind === "main" && /^(?:\+\s*)?Add\b/.test(text)
  if (
    /^(?:\+\s*)?(?:Add|New|Create)\b/.test(text) &&
    kind !== "add" &&
    !headerAdd &&
    !ADD_WORD_EXCEPTIONS.some((phrase) => text === phrase)
  ) {
    faults.push(`${rel}: Add words on a button that is not the add kind ${text}`)
  }
  if (
    /^Save\b/.test(text) &&
    text !== "Saving…" &&
    !(SAVE_PHRASES as readonly string[]).includes(text)
  ) {
    faults.push(`${rel}: Save with other words`)
  }
  return faults
}

/** Preview PDF: a corner control, or the main button of the row that draws it (DP-11). */
const DOCUMENT_PREVIEW = "components/shared/document/document-preview.tsx"
/** The shared parts that draw a card's corner controls. */
const CORNER_PARTS = [
  "components/shared/card-corner/card-corner.tsx",
  "components/shared/document/document-corner.tsx",
  DOCUMENT_PREVIEW,
]

/** The words of a row's other ways to save (BT-12). Null when one can't be read. */
function moreWords(parsed: ParsedSource, expr: ts.Expression): string[] | null {
  const words: string[] = []
  let unread = false
  const read = (node: ts.Node) => {
    if (ts.isSpreadAssignment(node)) unread = true
    const value = ts.isPropertyAssignment(node) && node.name.getText() === "label" ? node.initializer : null
    const short = ts.isShorthandPropertyAssignment(node) && node.name.text === "label" ? node.name : null
    if (value ?? short) {
      const resolved = resolveWordValues((value ?? short)!, parsed)
      const found = resolved.status === "known" ? resolved.values : wordLiterals((value ?? short)!, parsed, new Set())
      if (found.length === 0) unread = true
      words.push(...found)
    }
    ts.forEachChild(node, read)
  }
  read(expr)
  return unread || words.length === 0 ? null : words
}

function wordsOf(
  parsed: ParsedSource,
  opening: ts.JsxOpeningLikeElement,
): { status: "known"; values: string[] } | { status: "unknown" } {
  const parent = opening.parent
  if (!ts.isJsxElement(parent)) return { status: "known", values: [""] }
  return wordsIn(parsed, parent.children)
}

function wordsIn(
  parsed: ParsedSource,
  children: readonly ts.JsxChild[],
): { status: "known"; values: string[] } | { status: "unknown" } {
  const values = [""]
  const add = (piece: string[]): void => {
    const next: string[] = []
    for (const left of values) for (const right of piece) next.push(`${left}${right}`)
    values.length = 0
    values.push(...next)
  }
  for (const child of children) {
    if (ts.isJsxText(child)) {
      add([child.text])
      continue
    }
    if (ts.isJsxExpression(child)) {
      if (!child.expression) continue
      const resolved = resolveWordValues(child.expression, parsed)
      if (resolved.status === "unknown") {
        const literals = wordLiterals(child.expression, parsed, new Set())
        if (literals.length === 0) return { status: "unknown" }
        add(literals)
      } else add(resolved.values)
      continue
    }
    if (ts.isJsxSelfClosingElement(child)) continue
    if (ts.isJsxElement(child) || ts.isJsxFragment(child)) {
      const nested = wordsIn(parsed, child.children)
      if (nested.status === "unknown") return { status: "unknown" }
      add(nested.values)
    }
  }
  return { status: "known", values: values.map((value) => value.replace(/\s+/g, " ").trim()) }
}

function attrExpression(opening: ts.JsxOpeningLikeElement, name: string): ts.Expression | null {
  for (const prop of opening.attributes.properties) {
    if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== name) continue
    if (!prop.initializer) return null
    if (ts.isStringLiteral(prop.initializer)) return prop.initializer
    if (ts.isJsxExpression(prop.initializer)) return prop.initializer.expression ?? null
  }
  return null
}

function mainsIn(
  parsed: ParsedSource,
  node: ts.Node,
  functions: Map<string, ts.ConciseBody | ts.Block>,
  seen: Set<string>,
  elements: JsxElementInfo[],
): number {
  if (ts.isConditionalExpression(node)) {
    return Math.max(
      mainsIn(parsed, node.whenTrue, functions, seen, elements),
      mainsIn(parsed, node.whenFalse, functions, seen, elements),
    )
  }
  if (ts.isParenthesizedExpression(node)) {
    return mainsIn(parsed, node.expression, functions, seen, elements)
  }
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
    const tag = tagOf(parsed, node)
    if (tag === "Button") {
      const info = elements.find((element) => element.opening === openingOf(node))
      const kind = info ? attribute(info, "kind") : { status: "unknown" as const }
      return kind.status === "known" && kind.value === "main" ? 1 : 0
    }
    if (functions.has(tag) && !seen.has(tag)) {
      seen.add(tag)
      const total = returnedJsx(functions.get(tag)!).reduce(
        (sum, child) => sum + mainsIn(parsed, child, functions, seen, elements),
        0,
      )
      seen.delete(tag)
      return total
    }
  }
  let total = 0
  ts.forEachChild(node, (child) => {
    total += mainsIn(parsed, child, functions, seen, elements)
  })
  return total
}

/** Word lists that can appear together. A choice contributes each branch on its own. */
function secondaryWordGroups(
  parsed: ParsedSource,
  node: ts.Node,
  functions: Map<string, ts.ConciseBody | ts.Block>,
  seen: Set<string>,
): string[][] | null {
  if (ts.isParenthesizedExpression(node) || ts.isJsxExpression(node)) {
    const inner = ts.isJsxExpression(node) ? node.expression : node.expression
    if (!inner) return [[]]
    return secondaryWordGroups(parsed, inner, functions, seen)
  }
  if (ts.isConditionalExpression(node)) {
    const yes = secondaryWordGroups(parsed, node.whenTrue, functions, seen)
    const no = secondaryWordGroups(parsed, node.whenFalse, functions, seen)
    if (!yes || !no) return null
    return [...yes, ...no]
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    return secondaryWordGroups(parsed, node.right, functions, seen)
  }
  if (node.kind === ts.SyntaxKind.NullKeyword || node.kind === ts.SyntaxKind.UndefinedKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
    return [[]]
  }
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
    const tag = tagOf(parsed, node)
    if (tag === "Button" || tag === "AddButton") {
      const opening = openingOf(node)
      if (!opening) return null
      const read = wordsOf(parsed, opening)
      if (read.status === "unknown") return null
      return [[...new Set(read.values.filter(Boolean))].slice(0, 1)]
    }
    if (functions.has(tag) && !seen.has(tag)) {
      seen.add(tag)
      const groups = returnedJsx(functions.get(tag)!).flatMap(
        (child) => secondaryWordGroups(parsed, child, functions, seen) ?? [["?"]],
      )
      seen.delete(tag)
      if (groups.some((group) => group.includes("?"))) return null
      return groups
    }
    if (ts.isJsxElement(node)) {
      const groups: string[][] = [[]]
      for (const child of node.children) {
        const part = secondaryWordGroups(parsed, child, functions, seen)
        if (!part) return null
        const next: string[][] = []
        for (const left of groups) for (const right of part) next.push([...left, ...right])
        groups.length = 0
        groups.push(...next)
      }
      return groups
    }
    return [[]]
  }
  if (ts.isJsxFragment(node)) {
    const groups: string[][] = [[]]
    for (const child of node.children) {
      const part = secondaryWordGroups(parsed, child, functions, seen)
      if (!part) return null
      const next: string[][] = []
      for (const left of groups) for (const right of part) next.push([...left, ...right])
      groups.length = 0
      groups.push(...next)
    }
    return groups
  }
  if (ts.isJsxText(node)) return [[]]
  const groups: string[][] = [[]]
  let failed = false
  ts.forEachChild(node, (child) => {
    if (failed) return
    const part = secondaryWordGroups(parsed, child, functions, seen)
    if (!part) {
      failed = true
      return
    }
    const next: string[][] = []
    for (const left of groups) for (const right of part) next.push([...left, ...right])
    groups.length = 0
    groups.push(...next)
  })
  return failed ? null : groups
}

function wrapperSetsLook(element: JsxElementInfo): boolean {
  return element.classNames.some(
    (token) =>
      /^(?:w-(?!full$|auto$|fit$)|max-w-(?:\d+$|\[)|min-w-(?!0$))/.test(token) ||
      token.includes("[&>button]") ||
      token.includes("[&_button]") ||
      token.includes("[button]"),
  )
}

function looksLikeButtonString(text: string): boolean {
  const tokens = text.split(/\s+/)
  const height = tokens.some((token) => token === "min-h-11" || token === "h-11")
  const shape = tokens.some((token) => token === "inline-flex" || token.startsWith("rounded-lg"))
  const look = tokens.some((token) =>
    token === "border" || token === "bg-primary" || token === "border-border" || token === "border-dashed",
  )
  return height && shape && look
}

export function checkButtonSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)
  const elements = collectJsxElements(parsed)
  const functions = localFunctions(parsed)

  for (const [kind, look] of Object.entries(buttonKindLook)) {
    const conflicts = lookConflicts(buttonBaseLook, look)
    if (conflicts.length && rel === LOOK_FILE) {
      hits.push(`${rel}: base and ${kind} both set ${conflicts.join(", ")}`)
    }
  }

  for (const binding of collectImports(parsed)) {
    if (
      binding.specifier === "@/components/ui/button" ||
      binding.specifier.endsWith("/components/ui/button") ||
      (binding.specifier === "./button" && rel.startsWith("components/ui/"))
    ) {
      if (!isShared(rel) && rel !== "components/ui/button.tsx") {
        hits.push(`${rel}: components/ui/button imported outside the shared parts`)
      }
    }
  }

  visit(parsed.sf, (node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      if (callee.kind === ts.SyntaxKind.ImportKeyword) {
        const arg = node.arguments[0]
        if (arg && ts.isStringLiteral(arg) && arg.text.includes("components/ui/button") && !isShared(rel)) {
          hits.push(`${rel}: components/ui/button imported outside the shared parts`)
        }
      }
      const isCreate =
        (ts.isIdentifier(callee) && callee.text === "createElement") ||
        (ts.isPropertyAccessExpression(callee) && callee.name.text === "createElement")
      if (isCreate) {
        const first = node.arguments[0]
        if (first && ts.isStringLiteral(first) && first.text === "button" && !isShared(rel)) {
          hits.push(`${rel}: createElement("button")`)
        }
      }
    }
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      node.moduleSpecifier.text.includes("components/ui/button") &&
      !isShared(rel)
    ) {
      hits.push(`${rel}: components/ui/button imported outside the shared parts`)
    }
  })

  if (rel.startsWith("lib/ui/") && rel !== LOOK_FILE && rel !== "lib/ui/field-look.ts") {
    for (const text of collectTexts(parsed)) {
      if (looksLikeButtonString(text)) hits.push(`${rel}: button look written outside button-look.ts`)
    }
  }

  for (const element of elements) {
    const role = attribute(element, "role")
    const type = attribute(element, "type")
    const isSubmitInput =
      element.realName === "input" && type.status === "known" && type.value === "submit"
    const isRawButton =
      element.realName === "button" || (role.status === "known" && role.value === "button")
    const isButtonLink =
      (element.realName === "a" || element.realName === "Link") && looksLikeButton(element)
    if ((isRawButton || isButtonLink || isSubmitInput) && !isShared(rel)) {
      if (!exceptionFor(rel, element)) hits.push(`${rel}: hand-made button`)
      const lookText = elementLookText(element)
      if (
        lookText.includes("buttonLook") &&
        !lookOwners(rel) &&
        !exceptionFor(rel, element)
      ) {
        hits.push(`${rel}: buttonLook used outside the shared parts`)
      }
    }

    if (
      (element.realName === "button" || element.realName === "Button") &&
      !lookOwners(rel) &&
      rel !== LOOK_FILE
    ) {
      if (element.classNameUnknown && !exceptionFor(rel, element)) {
        hits.push(`${rel}: kind the guard can't read`)
      }
      if (LOOK_TOKENS.test(element.classNames.join(" ")) && !exceptionFor(rel, element)) {
        hits.push(`${rel}: button look written outside button-look.ts`)
      }
    }

    if (["Button", "AddButton", "IconButton"].includes(element.realName) && !isShared(rel)) {
      for (const banned of ["className", "style", "size", "variant", "width", "height"]) {
        if (element.attributes.has(banned)) hits.push(`${rel}: look passed to ${element.realName}`)
      }
      if (element.unknownSpread || element.spreadOnSharedPart) {
        hits.push(`${rel}: spread passed to ${element.realName}`)
      }
      const parent = element.parent
      if (parent && parent.realName !== "ButtonRow") {
        if (parent.classNameUnknown && parent.classNames.length === 0) {
          hits.push(`${rel}: kind the guard can't read`)
        }
        if (wrapperSetsLook(parent) || parent.styleNarrows || parent.attributes.has("style")) {
          hits.push(`${rel}: wrapper sets a shared button's width or look`)
        }
      }
    }

    if (element.realName === "IconButton") {
      const name = attribute(element, "name")
      if (name.status !== "known" || !name.value.trim()) {
        hits.push(`${rel}: icon with no accessible name`)
      } else if (/^(?:Remove|Delete)\b/.test(name.value)) {
        hits.push(`${rel}: IconButton used to remove or delete`)
      }
    }

    if (element.realName === "Button" && !isShared(rel)) {
      const words = element.opening ? wordsOf(parsed, element.opening) : { status: "unknown" as const, values: [] }
      const removeWords = words.status === "known" && words.values.some((text) => text === "Remove")
      if (removeWords) {
        let parent = element.parent
        let footer = false
        while (parent) {
          if (parent.realName === "ButtonRow" || parent.realName === "SidePanelFooter") footer = true
          parent = parent.parent
        }
        const owners = enclosingComponents(element.opening)
        if (
          !footer &&
          !owners.includes("SidePanelFooter") &&
          !owners.includes("ConfirmDialog") &&
          !owners.includes("ButtonRow")
        ) {
          hits.push(`${rel}: Remove drawn beside or inside an entry`)
        }
      }
    }

    if (element.realName === "Button") {
      const words = element.opening ? wordsOf(parsed, element.opening) : { status: "unknown" as const, values: [] }
      if (words.status === "known" && words.values.some((text) => text.startsWith("Edit"))) {
        const kind = attribute(element, "kind")
        const owners = enclosingComponents(element.opening)
        const panelFooter =
          kind.status === "known" &&
          kind.value === "main" &&
          owners.includes("SidePanelFooter")
        if (!panelFooter) hits.push(`${rel}: Edit drawn as an ordinary button`)
      }
    }

    if (element.realName === "Button" && element.opening && !isShared(rel)) {
      const kind = attribute(element, "kind")
      if (
        kind.status === "known" &&
        kind.value === "main" &&
        !insideNamed(element.opening, "ButtonRow") &&
        rel !== DOCUMENT_PREVIEW
      ) {
        hits.push(`${rel}: main button outside a ButtonRow`)
      }
    }

    if (
      (element.realName === "Link" || element.realName === "button" || element.realName === "a") &&
      element.opening &&
      insideCard(element.opening) &&
      !insideNamed(element.opening, "form") &&
      !insideNamed(element.opening, "ListEntryInput")
    ) {
      const words = wordsOf(parsed, element.opening)
      if (words.status === "known" && words.values.some((text) => text.trim() === "Edit" || text.trim().startsWith("Edit "))) {
        hits.push(`${rel}: blue Edit in a card`)
      }
    }

    // Blue words open something. They never add (BT-5, BT-7).
    if (["Link", "a", "ValueLink", "CardCornerLink", "CardCornerButton"].includes(element.realName) && element.opening) {
      if (writtenIn(element.opening).some((text) => /^(\+|Add\b|Create\b|New\b)/.test(text)) && !insideNamed(element.opening, "DropdownMenuItem") && !ADDS_ANOTHER_WAY.has(rel)) {
        hits.push(`${rel}: adding without an add button`)
      }
    }

    // A foot has a main button and one other (BT-13). Remove has its own line.
    if (element.realName === "ButtonRow" && element.opening) {
      const others = element.opening.attributes.properties.find((item) => ts.isJsxAttribute(item) && item.name.getText() === "secondary")
      if (others && buttonsShown(others) > 1) hits.push(`${rel}: more than two buttons in a row`)
    }

    if (element.realName === "Button") {
      const kind = attribute(element, "kind")
      if (kind.status !== "known") hits.push(`${rel}: kind the guard can't read`)
      if (kind.status === "known" && kind.value === "add" && !isShared(rel)) {
        hits.push(`${rel}: Add on the wrong kind`)
      }
    }

    if (element.realName === "Button" || element.realName === "AddButton") {
      if (!element.opening) {
        hits.push(`${rel}: kind the guard can't read`)
      } else {
        const words = wordsOf(parsed, element.opening)
        if (words.status === "unknown") hits.push(`${rel}: words the guard can't read`)
        if (words.status === "known") {
          const kind = element.realName === "AddButton" ? "add" : attribute(element, "kind").status === "known"
            ? (attribute(element, "kind") as { status: "known"; value: string }).value
            : ""
          for (const text of words.values) hits.push(...wordFaults(rel, text, kind))
        }
      }
    }

    if (element.realName === "AddButton" && element.parent) {
      const parent = element.parent
      const row =
        parent.classNames.includes("flex") &&
        !parent.classNames.includes("flex-col") &&
        !parent.classNames.some((token) => token.startsWith("sm:flex-col"))
      const siblings = elements.filter(
        (child) => child.parent === parent && child !== element && child.realName !== "AddButton",
      )
      if (row && siblings.length > 0) hits.push(`${rel}: Add button beside something else`)
      if (!row && siblings.some((child) => ACTION_BUTTONS.has(child.realName) && !exceptionFor(rel, child))) {
        // stacked with another action is still two buttons; the two-button rule covers it
      }
    }
  }

  const seenGroups = new Set<ts.Node>()
  for (const element of elements) {
    if (!element.opening) continue
    if (ROW_PARTS.has(element.realName) || isShared(rel)) continue
    const node = element.opening.parent
    if (!ts.isJsxElement(node) || seenGroups.has(node)) continue
    seenGroups.add(node)
    const count = node.children.reduce(
      (sum, child) => sum + buttonsTogether(parsed, child, functions, new Set(), elements, rel),
      0,
    )
    if (!ACTION_BUTTONS.has(element.realName) && count >= 2) {
      hits.push(`${rel}: two or more buttons outside a ButtonRow`)
    }
  }

  for (const element of elements) {
    if (element.realName !== "ButtonRow" || !element.opening) continue
    let mains = 0
    for (const slot of ["main", "secondary", "remove"]) {
      const expr = attrExpression(element.opening, slot)
      if (!expr) continue
      mains += mainsIn(parsed, expr, functions, new Set(), elements)
    }
    if (mains >= 2) hits.push(`${rel}: two main buttons in one area`)
    const more = attrExpression(element.opening, "more")
    if (more && !isShared(rel)) {
      const found = moreWords(parsed, more)
      if (found == null) hits.push(`${rel}: words the guard can't read`)
      for (const text of found ?? []) {
        hits.push(...wordFaults(rel, text, "secondary"))
        if (!/^(Save|Finalise) and [a-z]/.test(text)) {
          hits.push(`${rel}: "${text}" isn't another way to do what the main button does`)
        }
      }
    }
    const secondary = attrExpression(element.opening, "secondary")
    if (secondary) {
      const groups = secondaryWordGroups(parsed, secondary, functions, new Set())
      if (groups == null) hits.push(`${rel}: words the guard can't read`)
      else if (groups.some((words) => new Set(words).size !== words.length)) {
        hits.push(`${rel}: two secondary buttons with the same words`)
      }
    }
  }

  for (const element of elements) {
    if (!["PageHeader", "SectionCard", "SidePanel"].includes(element.realName) || !element.opening) continue
    const parentNode = element.opening.parent
    const root =
      ts.isJsxElement(parentNode) && parentNode.openingElement === element.opening
        ? parentNode
        : element.opening
    if (mainsIn(parsed, root, functions, new Set(), elements) >= 2) {
      hits.push(`${rel}: two main buttons in one area`)
    }
  }

  const cornerControls = new Set([
    "CardEditLink",
    "CardEditButton",
    "CardCornerLink",
    "CardCornerButton",
    "StatusBadge",
    "DocumentCorner",
    "DocumentPreview",
    "ClientMenu",
  ])
  for (const element of elements) {
    if (!["SectionCard", "CardGroup", "ResultHeader", "FoldingCard", "FundingFoldingCard"].includes(element.realName)) {
      continue
    }
    if (!element.opening) continue
    const expr = attrExpression(element.opening, "corner")
    if (!expr) continue
    const names = cornerNames(parsed, expr, functions, new Set())
    if (names == null) hits.push(`${rel}: corner the guard can't read`)
    else if (names.some((name) => !cornerControls.has(name))) {
      hits.push(`${rel}: corner holds something that is not a corner control`)
    }
  }

  if (!CORNER_PARTS.includes(rel)) {
    for (const element of elements) {
      if (!["CardEditLink", "CardEditButton", "CardCornerLink", "CardCornerButton"].includes(element.realName)) {
        continue
      }
      if (!insideCornerAttribute(element)) hits.push(`${rel}: corner control drawn outside a corner`)
    }
  }

  hits.push(...repeatedGroupTitles(rel, parsed, elements))

  return [...new Set(hits)]
}

/** The one add that is still a corner button: it goes when there is one picker for organisations. */
const ADDS_ANOTHER_WAY = new Set(["components/contacts/professional-form.tsx"])

/** The words written straight inside an element, each side of a choice on its own. */
function writtenIn(opening: ts.Node): string[] {
  const words: string[] = []
  const element = opening.parent
  if (!ts.isJsxElement(element)) return words
  for (const child of element.children) {
    if (ts.isJsxText(child)) words.push(child.text.trim())
    else if (ts.isJsxExpression(child)) {
      visit(child, (node) => {
        if (ts.isStringLiteralLike(node)) words.push(node.text.trim())
      })
    }
  }
  return words.filter(Boolean)
}

/** The most buttons this can draw at once: of a choice, the larger side. */
function buttonsShown(node: ts.Node): number {
  if (ts.isConditionalExpression(node)) {
    return Math.max(buttonsShown(node.whenTrue), buttonsShown(node.whenFalse))
  }
  const itself =
    (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText() === "Button" ? 1 : 0
  let total = itself
  node.forEachChild((child) => {
    total += buttonsShown(child)
  })
  return total
}

function insideNamed(opening: ts.Node, name: string): boolean {
  let node: ts.Node | undefined = opening.parent
  while (node) {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText()
      if (tag === name || tag.endsWith(`.${name}`)) return true
    }
    if (ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText()
      if (tag === name || tag.endsWith(`.${name}`)) return true
    }
    node = node.parent
  }
  return false
}

function insideCard(opening: ts.Node): boolean {
  return insideNamed(opening, "SectionCard") || insideNamed(opening, "CardGroup")
}

function titleOf(element: JsxElementInfo): string | null {
  const title = attribute(element, "title")
  return title.status === "known" ? title.value : null
}

function repeatedGroupTitles(rel: string, parsed: ParsedSource, elements: JsxElementInfo[]): string[] {
  const hits: string[] = []
  for (const card of elements) {
    if (!["SectionCard", "FoldingCard"].includes(card.realName) || !card.opening) continue
    const cardTitle = titleOf(card)
    if (!cardTitle) continue
    const parentNode = card.opening.parent
    const root = ts.isJsxElement(parentNode) && parentNode.openingElement === card.opening ? parentNode : card.opening
    visit(root, (node) => {
      if (!ts.isJsxElement(node) && !ts.isJsxSelfClosingElement(node)) return
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const tag = opening.tagName.getText()
      if (tag === "CardGroup" || tag.endsWith(".CardGroup")) {
        const group = elements.find((item) => item.opening === opening)
        if (group && titleOf(group) === cardTitle) hits.push(`${rel}: group repeats the card title`)
      }
    })
    if (!repoSources) continue
    for (const child of elements) {
      if (!child.opening || child === card) continue
      if (!insideElement(child.opening, card.opening)) continue
      const file = componentFile(child.realName)
      if (!file) continue
      const other = parseSource(file.rel, file.source)
      for (const group of elementsOf(other)) {
        if (group.realName === "CardGroup" && titleOf(group) === cardTitle) {
          hits.push(`${rel}: group repeats the card title`)
        }
      }
    }
  }
  void parsed
  return hits
}

function insideElement(opening: ts.Node, cardOpening: ts.Node): boolean {
  let node: ts.Node | undefined = opening.parent
  while (node) {
    if (node === cardOpening || (ts.isJsxElement(node) && node.openingElement === cardOpening)) return true
    node = node.parent
  }
  return false
}

function componentFile(name: string): { rel: string; source: string } | null {
  if (!repoSources) return null
  for (const [rel, source] of repoSources) {
    if (!rel.endsWith(".tsx") || rel.endsWith(".selftest.tsx")) continue
    if (source.includes(`export function ${name}`) || source.includes(`export function ${name}(`)) {
      return { rel, source }
    }
  }
  return null
}

function insideCornerAttribute(element: JsxElementInfo): boolean {
  let node: ts.Node | undefined = element.opening ?? undefined
  while (node) {
    const parent: ts.Node | undefined = node.parent
    if (
      parent &&
      ts.isJsxExpression(parent) &&
      parent.parent &&
      ts.isJsxAttribute(parent.parent) &&
      ts.isIdentifier(parent.parent.name) &&
      parent.parent.name.text === "corner"
    ) {
      return true
    }
    if (parent && (ts.isJsxElement(parent) || ts.isJsxSelfClosingElement(parent) || ts.isJsxOpeningElement(parent))) {
      const opening = ts.isJsxElement(parent) ? parent.openingElement : ts.isJsxOpeningElement(parent) ? parent : parent
      const tag = opening.tagName.getText()
      if (tag === "CardCorner" || tag.endsWith(".CardCorner")) return true
    }
    node = parent
  }
  return false
}

function cornerNames(
  parsed: ParsedSource,
  node: ts.Node,
  functions: Map<string, ts.ConciseBody | ts.Block>,
  seen: Set<string>,
): string[] | null {
  if (ts.isJsxExpression(node)) {
    if (!node.expression) return []
    return cornerNames(parsed, node.expression, functions, seen)
  }
  if (ts.isJsxText(node)) return node.text.trim() ? null : []
  const expr = ts.isExpression(node) ? unwrapExpression(node) : node
  if (ts.isJsxElement(expr) || ts.isJsxSelfClosingElement(expr)) {
    const opening = ts.isJsxElement(expr) ? expr.openingElement : expr
    const local = opening.tagName.getText()
    const name = local.includes(".") ? local.split(".").pop()! : local
    if (name === "form" && ts.isJsxElement(expr)) {
      const names: string[] = []
      for (const child of expr.children) {
        const part = cornerNames(parsed, child, functions, seen)
        if (!part) return null
        names.push(...part)
      }
      return names
    }
    if (
      ![
        "CardEditLink",
        "CardEditButton",
        "CardCornerLink",
        "CardCornerButton",
        "StatusBadge",
        "DocumentCorner",
    "DocumentPreview",
        "ClientMenu",
      ].includes(name) &&
      functions.has(name) &&
      !seen.has(name)
    ) {
      seen.add(name)
      const names: string[] = []
      for (const child of returnedJsx(functions.get(name)!)) {
        const part = cornerNames(parsed, child, functions, seen)
        if (!part) return null
        names.push(...part)
      }
      seen.delete(name)
      return names
    }
    return [name]
  }
  if (ts.isJsxFragment(expr)) {
    const names: string[] = []
    for (const child of expr.children) {
      if (ts.isJsxText(child) && !child.text.trim()) continue
      const part = cornerNames(parsed, child, functions, seen)
      if (!part) return null
      names.push(...part)
    }
    return names
  }
  if (ts.isParenthesizedExpression(expr)) return cornerNames(parsed, expr.expression, functions, seen)
  if (ts.isConditionalExpression(expr)) {
    const left = cornerNames(parsed, expr.whenTrue, functions, seen)
    const right = cornerNames(parsed, expr.whenFalse, functions, seen)
    if (!left || !right) return null
    return [...left, ...right]
  }
  if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    return cornerNames(parsed, expr.right, functions, seen)
  }
  if (expr.kind === ts.SyntaxKind.NullKeyword || expr.kind === ts.SyntaxKind.FalseKeyword) return []
  if (ts.isIdentifier(expr)) {
    if (expr.text === "undefined") return []
    const init = constInitializer(parsed, expr.text)
    if (!init) return null
    return cornerNames(parsed, init, functions, seen)
  }
  return null
}

function constInitializer(parsed: ParsedSource, name: string): ts.Expression | null {
  let found: ts.Expression | null = null
  visit(parsed.sf, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && node.initializer) {
      found = node.initializer
    }
  })
  return found
}

function caught(source: string, needle: string, rel = "app/broken/page.tsx") {
  const hits = checkButtonSource(rel, source)
  assert.ok(hits.some((hit) => hit.includes(needle)), `${needle}: ${hits.join(" | ") || "(none)"}`)
  console.log(`broken ${needle}:`, hits.join(" | "))
}

caught(`export function Page() { return <button className="h-11">Save</button> }`, "hand-made")
caught(`export function Page() { return <button type="button">Go</button> }`, "hand-made", "components/session-notes/broken.tsx")
caught(`export function Page() { return <button type="button">Go</button> }`, "hand-made", "components/client-background/broken.tsx")
caught(`export function Page() { return <button type="button">Go</button> }`, "hand-made", "app/q/broken.tsx")
caught(`import Link from "next/link"; export function Page() { return <Link href="/x" className="bg-primary">Go</Link> }`, "hand-made")
caught(`import { Button as B } from "@/components/ui/button"; export function Page() { return <B /> }`, "imported outside")
caught(`import * as Buttons from "@/components/ui/button"; export function Page() { return <Buttons.Button /> }`, "imported outside")
caught(`export async function load() { return await import("@/components/ui/button") }`, "imported outside")
caught(`export function Page() { return <Button kind="main" className="h-12">Save</Button> }`, "look passed")
caught(
  `export function Page() { return <button type="button" className={\`inline-flex h-9\`}>Save</button> }`,
  "button look",
)
caught(
  `export function Page() { return <button type="button" className={"inline-flex " + "h-9"}>Save</button> }`,
  "button look",
)
caught(
  `export function Page() { return <button type="button" className={"inline-flex".concat(" h-9")}>Save</button> }`,
  "button look",
)
caught(`export function Page() { return <div style={{ height: 48 }}><Button kind="main">Save</Button></div> }`, "wrapper")
caught(`import { createElement } from "react"; export function Page() { return createElement("button") }`, "createElement")
caught(`export function Page() { return <div role="button">Go</div> }`, "hand-made")
caught(`export function Page() { return <div className="w-1/2"><Button kind="main">Save</Button></div> }`, "wrapper")
caught(`export function Page() { return <div><Button kind="main">Save</Button><Button kind="secondary">Cancel</Button></div> }`, "ButtonRow")
caught(`import Link from "next/link"; export function Page() { return <Link href="/x">+ Referral</Link> }`, "adding without an add button")
caught(`export function Page() { return <SectionCard title="Funding" corner={<CardCornerLink href="/x">Add funding approval</CardCornerLink>} /> }`, "adding without an add button")
caught(`export function Page() { return <ButtonRow main={<Button kind="main">Save</Button>} secondary={<><Button kind="secondary">Cancel</Button><Button kind="secondary">Print</Button></>} /> }`, "more than two buttons")
assert.deepEqual(
  checkButtonSource("app/ok/page.tsx", `export function Page() { return <ButtonRow main={<Button kind="main">Save</Button>} secondary={x ? <Button kind="secondary">Cancel</Button> : <Button kind="secondary">Back</Button>} /> }`),
  []
)
caught(`function Pair() { return <><Button kind="main">Save</Button><Button kind="secondary">Cancel</Button></> } export function Page() { return <div><Pair /></div> }`, "ButtonRow")
caught(`function MainBit() { return <Button kind="main">Save</Button> } function OtherBit() { return <Button kind="secondary">Cancel</Button> } export function Page() { return <div><MainBit /><OtherBit /></div> }`, "ButtonRow")
caught(`export function Page() { return <ButtonRow main={<Button kind="main">Save</Button>} secondary={<Button kind="main">Also</Button>} /> }`, "two main")
caught(`export function Page() { return <button className="text-primary">+ Add person</button> }`, "hand-made")
caught(`export function Page() { return <Button kind="main">Save changes</Button> }`, "Save with other")
caught(`export function Page() { return <Button kind="main">New client</Button> }`, "Add words")
caught(`export function Page() { return <IconButton name=""><span>×</span></IconButton> }`, "accessible name")
caught(`export function Page() { return <Button kind={kind}>Save</Button> }`, "can't read")
caught(`export function Page() { return <input type="submit" className="rounded border" /> }`, "hand-made")
caught(`export function Page() { return <div className="max-w-40"><Button kind="main">Save</Button></div> }`, "wrapper")
caught(`export function Page() { return <div className="[&>button]:h-8"><Button kind="main">Save</Button></div> }`, "wrapper")
caught(`export function Page() { const L = "Save person"; return <Button kind="main">{L}</Button> }`, "Save with other")
caught(`export function Page({ x }) { return <ButtonRow main={<Button kind="main">Save</Button>} more={[{ label: x.words, action: x.go }]} /> }`, "can't read")
const withMore = (more: string) =>
  `export function Page({ x }) { return <ButtonRow main={<Button kind="main">Save</Button>} more={${more}} /> }`
caught(withMore(`[{ label: "Save and send", action: x.go }, { ...x }]`), "can't read")
caught(withMore(`[{ label: "Delete client", action: x.go }]`), "another way")
caught(withMore(`[{ label: "Cancel", action: x.go }]`), "another way")
caught(withMore(`[{ label: "Save and shout", action: x.go }]`), "Save with other")
caught(`export function Page() { return <Button kind="secondary">+ Add client</Button> }`, "Add")
caught(`export const look = "inline-flex min-h-11 rounded-lg border bg-primary px-3"`, "look written", "lib/ui/other-look.ts")
caught(`export function Page() { return <button type="button">Go</button> }`, "hand-made", "components/shared/broken.tsx")
caught(`export function Page() { return <button type="button">Go</button> }`, "hand-made", "components/calendar/broken.tsx")
caught(`import { buttonLook } from "@/lib/ui/button-look"; export function Page() { return <button className={buttonLook("main")}>Save</button> }`, "buttonLook")
caught(`export function Page() { return <ButtonRow main={<Button kind="main">Save</Button>} secondary={<><Button kind="secondary">Cancel</Button><Button kind="secondary">Cancel</Button></>} /> }`, "same words")
caught(`export function Page() { return <div className="flex"><AddButton>+ Add person</AddButton><span>Note</span></div> }`, "beside")
caught(
  `export function Page() { return <div className="flex">{["a","b"].map(x => <Button key={x} kind="secondary">Go</Button>)}</div> }`,
  "ButtonRow",
)
caught(`export function Page() { return <IconButton name="Remove fee row"><span>×</span></IconButton> }`, "remove or delete")
caught(`export function Page() { return <div><Button kind="delete">Remove</Button></div> }`, "Remove drawn")
caught(`export function Page() { return <Button kind="secondary">Edit</Button> }`, "Edit drawn")
caught(`export function Page() { return <Button kind="secondary">Edit details</Button> }`, "Edit drawn")
caught(`export function Page() { return <Button kind="main">Save</Button> }`, "ButtonRow")
caught(
  `import Link from "next/link"; import { SectionCard } from "@/components/shared/section-card"; export function Page() { return <SectionCard title="Details"><Link href="/x">Edit</Link></SectionCard> }`,
  "blue Edit",
)
caught(
  `import { CardGroup } from "@/components/shared/section-card"; export function Page() { return <CardGroup title="Details"><button type="button">Edit</button></CardGroup> }`,
  "blue Edit",
)
caught(
  `import { SectionCard, CardGroup } from "@/components/shared/section-card"; export function Page() { return <SectionCard title="Demographics"><CardGroup title="Demographics" /></SectionCard> }`,
  "repeats the card title",
)
caught(`const edit = <Button kind="secondary">Edit</Button>; export function Page() { return edit }`, "Edit drawn")
caught(`function EditButton() { return <Button kind="secondary">Edit</Button> } export function Page() { return <EditButton /> }`, "Edit drawn")
caught(
  `import { CardGroup } from "@/components/shared/section-card"; export function Page() { return <CardGroup title="Practice" corner={<Button kind="secondary">Edit</Button>} /> }`,
  "corner holds",
)
caught(
  `import { SectionCard } from "@/components/shared/section-card"; import { CardEditLink } from "@/components/shared/card-corner"; export function Page() { return <SectionCard title="Details"><CardEditLink href="/x" /></SectionCard> }`,
  "outside a corner",
)

assert.deepEqual(lookConflicts(buttonBaseLook, buttonKindLook.secondary), [])
assert.deepEqual(lookConflicts(buttonBaseLook, buttonKindLook.add), [])
assert.deepEqual(lookConflicts(buttonBaseLook, buttonKindLook.main), [])
assert.deepEqual(lookConflicts(buttonBaseLook, buttonKindLook.delete), [])
assert.ok(lookConflicts("border-transparent w-full", "border-border").includes("border-colour"))
console.log("base and kind set different things: ok")

assert.deepEqual(
  checkButtonSource(
    "app/ok/page.tsx",
    `import { Button, ButtonRow } from "@/components/shared/buttons"; export function Page() { return <ButtonRow main={<Button kind="main">Save</Button>} secondary={<Button kind="secondary">Cancel</Button>} /> }`,
  ),
  [],
)
console.log("correct ButtonRow: ok")

repoSources = new Map()
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  repoSources.set(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
}
const used = new Set<string>()
const failures: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  const source = repoSources.get(rel) ?? readFileSync(join(REPO_ROOT, rel), "utf8")
  const hits = checkButtonSource(rel, source)
  failures.push(...hits)
  if (!/\.(ts|tsx)$/.test(rel) || rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) continue
  const parsed = parseSource(rel, source)
  for (const element of collectJsxElements(parsed)) {
    const match = exceptionFor(rel, element)
    if (match) used.add(`${match.path}|${match.component}|${match.classes}`)
  }
}
for (const item of EXCEPTIONS) {
  const key = `${item.path}|${item.component}|${item.classes}`
  if (!used.has(key)) failures.push(`exception matches nothing: ${item.path} ${item.component} ${item.classes}`)
}

assert.deepEqual(failures, [], failures.join("\n"))
console.log("button-guard.selftest.ts: ok")
