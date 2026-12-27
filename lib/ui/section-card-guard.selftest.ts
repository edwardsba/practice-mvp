/**
 * Guard (PG-3, PG-4, PG-9): one page column, one section card, one folding card.
 * Fails by default. Reads code with the shared TypeScript tools (GU-10).
 * A named exception is one element, with its reason, never a whole file.
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import {
  getPageEntry,
  listRegistryKeys,
  matchRegistryKey,
} from "@/lib/navigation/page-registry"
import { sectionFolding } from "@/lib/ui/section-folding"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  parseSource,
  resolveAllStaticStrings,
  ts,
  walkRepoFiles,
  type JsxElementInfo,
  type ParsedSource,
} from "@/lib/ui/guard-tools"

const CARD_PARTS = new Set([
  "SectionCard",
  "SectionCards",
  "FoldingCard",
  "CardGroup",
  "FundingFoldingCard",
])

const STACKS = new Set(["SectionCards", "PageBody"])

const CARD_OWNERS = new Set([
  "SectionCard",
  "FoldingCard",
  "FundingFoldingCard",
])

/** Shared parts may draw their own edge. A page may not. */
const SHARED_EDGE = new Set([
  "SectionCard",
  "SectionCards",
  "FoldingCard",
  "CardGroup",
  "FundingFoldingCard",
  "PageBody",
  "PageHeader",
  "BackButton",
  "CardCorner",
  "CardEditLink",
  "CardEditButton",
  "CardCornerLink",
  "CardCornerButton",
  "RecordList",
  "RecordCard",
  "RecordCardList",
  "DetailList",
  "DetailLine",
  "Button",
  "Input",
  "Textarea",
  "Checkbox",
  "Badge",
  "Dialog",
  "DialogContent",
  "DialogTrigger",
  "Sheet",
  "SheetContent",
  "DropdownMenu",
  "DropdownMenuTrigger",
  "DropdownMenuContent",
  "Select",
  "SelectTrigger",
  "SidePanel",
  "ConfirmDialog",
  "TextField",
  "LongTextField",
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
  "DateField",
  "DateRangeField",
  "DateTimeField",
  "MonthYearField",
  "TimeField",
  "FlexibleDateField",
  "Card",
  "CardHeader",
  "CardContent",
  "CardTitle",
  "CardAction",
  "Table",
  "AppShell",
])

const NOT_A_FOLD_PART = new Set([
  "SidePanel",
  "Dialog",
  "DialogContent",
  "DialogTrigger",
  "Sheet",
  "SheetContent",
  "DropdownMenu",
  "DropdownMenuTrigger",
  "DropdownMenuContent",
  "Select",
  "SelectTrigger",
  "SelectField",
  "ConfirmDialog",
  "FoldingCard",
  "FundingFoldingCard",
  "FoldHeading",
  "CardCornerButton",
  "DocumentMenu",
  "AppNav",
])

type Exception = {
  file: string
  component: string
  classes: string
  reason: string
}

/** One element: file, the component it sits in, and its exact classes. */
const EXCEPTIONS: Exception[] = [
  {
    file: "components/report/assessment-summary-methodology-note.tsx",
    component: "AssessmentSummaryMethodologyNote",
    classes: "no-print rounded-md border p-3 text-sm",
    reason: "waiting for Ben",
  },
  {
    file: "components/assessments/form/question-panel.tsx",
    component: "QuestionPanel",
    classes:
      "space-y-3 rounded-xl border bg-card p-4 shadow-sm border-destructive outline outline-2 outline-destructive/70",
    reason: "question cards (AT-7)",
  },
  {
    file: "components/assessments/practitioner-assessment-form.tsx",
    component: "PractitionerAssessmentFormInner",
    classes: "mt-4 rounded-lg border bg-card p-4",
    reason: "one-section form has no section card (FM-15)",
  },
  {
    file: "app/q/client-assessment-form.tsx",
    component: "ClientAssessmentForm",
    classes:
      "scroll-mt-20 space-y-5 scroll-mt-20 space-y-5 rounded-lg border bg-card p-4",
    reason: "client form section cards (CP-9)",
  },
  {
    file: "app/q/client-assessment-form.tsx",
    component: "ClientAssessmentForm",
    classes: "rounded-lg border bg-card p-4 text-sm text-muted-foreground",
    reason: "client form section cards (CP-9)",
  },
  {
    file: "components/assessments/form/list-entry-input.tsx",
    component: "ListEntryInput",
    classes: "space-y-3 rounded-lg border bg-card p-4 border-destructive",
    reason: "entry cards on client forms (CP-7)",
  },
  {
    file: "components/assessments/form/list-entry-input.tsx",
    component: "ListEntryInput",
    classes:
      "space-y-3 rounded-lg border bg-card p-4 border-destructive space-y-3 rounded-md border p-3 border-destructive",
    reason: "entry cards on client forms (CP-7)",
  },
  {
    file: "components/assessments/form/list-entry-input.tsx",
    component: "ListEntryInput",
    classes: "space-y-3 rounded-md border p-3 border-destructive",
    reason: "entry cards on client forms (CP-7)",
  },
  {
    file: "components/assessments/form/list-entry-input.tsx",
    component: "collapsedLine",
    classes:
      "flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2 border-destructive",
    reason: "field control",
  },
  {
    file: "components/assessments/form/assessment-form-core.tsx",
    component: "renderElement",
    classes:
      "space-y-2 rounded-md p-1 outline outline-2 outline-destructive/70",
    reason: "question error outline, not a section card",
  },
  {
    file: "components/assessments/form/assessment-form-core.tsx",
    component: "AssessmentFormCore",
    classes: "space-y-5 rounded-lg border bg-card p-4 space-y-5",
    reason: "client form subgroup cards (CP-9)",
  },
  {
    file: "components/client-background/interview-answer-buttons.tsx",
    component: "InterviewAnswerButtons",
    classes: "inline-flex flex-wrap gap-1 rounded-md border p-0.5",
    reason: "interview Yes/No control, not a section card",
  },
  {
    file: "components/client-background/smart-history-forms.tsx",
    component: "NewIssueForm",
    classes: "space-y-3 rounded-md border border-dashed p-3",
    reason: "inside a side panel",
  },
  {
    file: "components/email/questionnaire-link-panel.tsx",
    component: "QuestionnaireLinkPanel",
    classes: "w-full rounded-lg border border-primary/20 bg-muted/40 p-4",
    reason: "inside a side panel",
  },
  {
    file: "app/practitioner/practitioner-form.tsx",
    component: "PractitionerForm",
    classes: "h-16 w-auto rounded border object-contain p-1",
    reason: "signature image preview, not a section card",
  },
  {
    file: "app/clients/[client_id]/assessments/import-sage-sr-dialog.tsx",
    component: "ImportSageSrPanel",
    classes: "space-y-3 rounded-lg border p-3",
    reason: "inside a side panel",
  },
  {
    file: "app/clients/[client_id]/assessments/start/start-assessment-list.tsx",
    component: "StartAssessmentList",
    classes: "divide-y rounded-lg border",
    reason: "a list of choices, not a section card",
  },
  {
    file: "app/clients/[client_id]/assessments/start/start-assessment-row.tsx",
    component: "StartAssessmentRow",
    classes: "shrink-0 rounded-md border px-2 py-0.5 text-xs",
    reason: "status chip on a choice row",
  },
  {
    file: "app/clients/[client_id]/assessments/start/start-assessment-row.tsx",
    component: "StartAssessmentRow",
    classes:
      "size-4 shrink-0 rounded-full border border-muted-foreground border-primary bg-primary",
    reason: "choice mark, not a section card",
  },
  {
    file: "components/assessments/answers/assessment-result-score-tables.tsx",
    component: "SageSrDiagnosisTable",
    classes: "rounded-lg border",
    reason: "score tables",
  },
  {
    file: "components/assessments/answers/assessment-result-score-tables.tsx",
    component: "SageSrResponseTable",
    classes: "rounded-lg border",
    reason: "score tables",
  },
  {
    file: "components/assessments/answers/assessment-result-score-tables.tsx",
    component: "SageSrTraitTable",
    classes: "rounded-lg border",
    reason: "score tables",
  },
  {
    file: "components/assessments/answers/assessment-result-score-tables.tsx",
    component: "SageSrCriteriaTable",
    classes: "rounded-lg border",
    reason: "score tables",
  },
  {
    file: "components/assessments/answers/assessment-result-score-tables.tsx",
    component: "SageSrTraitItemsTable",
    classes: "rounded-lg border",
    reason: "score tables",
  },
  {
    file: "components/assessments/answers/assessment-result-score-tables.tsx",
    component: "PsfQuestionsTable",
    classes: "rounded-lg border",
    reason: "score tables",
  },
  {
    file: "components/assessments/form/client-questionnaire-form.tsx",
    component: "ClientQuestionnaireForm",
    classes:
      "rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm leading-snug",
    reason: "client form notice, not a section card",
  },
  {
    file: "components/assessments/form/element-control.tsx",
    component: "ElementControl",
    classes:
      "flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2",
    reason: "field control",
  },
  {
    file: "components/calendar/calendar-controls.tsx",
    component: "CalendarControls",
    classes: "inline-flex rounded-lg border bg-background p-0.5",
    reason: "the calendar",
  },
  {
    file: "components/calendar/calendar-month-view.tsx",
    component: "CalendarMonthView",
    classes:
      "flex h-[calc(100dvh-200px)] flex-col overflow-hidden rounded-lg border bg-background sm:h-[calc(100dvh-280px)]",
    reason: "the calendar",
  },
  {
    file: "components/calendar/calendar-month-view.tsx",
    component: "CalendarMonthView",
    classes:
      "block truncate rounded border px-1 text-[10px] font-medium border-muted-foreground/20 bg-muted/40 text-muted-foreground line-through block truncate rounded border px-1 text-[10px] font-medium border-primary/20 bg-primary/10 text-primary",
    reason: "the calendar",
  },
  {
    file: "components/calendar/calendar-month-view.tsx",
    component: "CalendarMonthView",
    classes:
      "block truncate rounded border px-2 text-xs font-medium border-muted-foreground/20 bg-muted/40 text-muted-foreground line-through block truncate rounded border px-2 text-xs font-medium border-primary/20 bg-primary/10 text-primary",
    reason: "the calendar",
  },
  {
    file: "components/calendar/calendar-timed-grid.tsx",
    component: "TimedGridTable",
    classes: "rounded-lg border bg-background",
    reason: "the calendar",
  },
  {
    file: "components/client-background/tree-add-control.tsx",
    component: "TreeAddChoiceRow",
    classes:
      "flex flex-wrap justify-end gap-1.5 rounded-lg border border-border bg-background p-1.5 shadow-sm",
    reason: "the tree add control",
  },
  {
    file: "components/email/questionnaire-link-panel.tsx",
    component: "QuestionnaireLinkPanel",
    classes:
      "mb-3 break-all rounded-md border bg-background px-3 py-2 font-mono text-sm",
    reason: "inside a side panel",
  },
  {
    file: "components/session-notes/btp-targets-table.tsx",
    component: "BtpTargetsTable",
    classes: "rounded-lg border",
    reason: "a table",
  },
  {
    file: "components/session-notes/ongoing-assessments-table.tsx",
    component: "OngoingAssessmentsTable",
    classes: "rounded-lg border",
    reason: "a table",
  },
  {
    file: "components/session-notes/risk-assessment-table.tsx",
    component: "RiskAssessmentTable",
    classes: "rounded-lg border",
    reason: "a table",
  },
  {
    file: "components/shared/record-list/record-list.tsx",
    component: "TableView",
    classes: "rounded-lg border",
    reason: "RecordList",
  },
  {
    file: "components/shared/record-list/record-list.tsx",
    component: "RecordList",
    classes: "overflow-hidden rounded-lg border",
    reason: "RecordList",
  },
  {
    file: "components/shared/side-panel.tsx",
    component: "SidePanel",
    classes:
      "absolute inset-y-0 right-0 flex h-dvh w-full animate-[side-panel-in_200ms_ease-out] flex-col bg-background shadow-xl outline-none sm:w-[560px]",
    reason: "side panel",
  },
  {
    file: "app/clients/[client_id]/reports/new/report-form.tsx",
    component: "ReportForm",
    classes:
      "className={`report-print-area rounded-xl border ${documentPaperClass} p-8 shadow-sm`}",
    reason: "the white paper a document is shown on",
  },
  {
    file: "app/clients/[client_id]/reports/sage-sr/[report_id]/page.tsx",
    component: "SavedSageSrDiagnosticReportPage",
    classes:
      "className={`rounded-xl border ${documentPaperClass} p-8 shadow-sm`}",
    reason: "the white paper a document is shown on",
  },
  {
    file: "app/clients/[client_id]/reports/sage-sr/[report_id]/sage-sr-diagnostic-report-editor.tsx",
    component: "SageSrDiagnosticReportEditor",
    classes:
      "className={`rounded-xl border ${documentPaperClass} p-8 shadow-sm`}",
    reason: "the white paper a document is shown on",
  },
  {
    file: "components/client-background/caregivers-section.tsx",
    component: "CaregiversSection",
    classes:
      'className={cn(\n                                    treeLayer3AvatarClassName,\n                                    person.deceased\n                                      ? treeDeceasedBorderClass\n                                      : "bg-muted"\n                                  )}',
    reason: "tree avatar, not a section card",
  },
  {
    file: "components/client-background/relationship-panel-shared.tsx",
    component: "PersonAvatar",
    classes:
      'className={cn(\n        "flex shrink-0 items-center justify-center rounded-full text-sm font-medium",\n        size === "md" ? "size-10" : "size-8 text-xs",\n        deceased ? treeDeceasedBorderClass : "bg-muted"\n      )}',
    reason: "tree avatar, not a section card",
  },
  {
    file: "components/client-background/relationship-tree-section.tsx",
    component: "TreeNode",
    classes:
      'className={cn(\n                layer4 ? treeLayer4AvatarClassName : treeLayer3AvatarClassName,\n                node.deceased ? treeDeceasedBorderClass : "bg-muted",\n              )}',
    reason: "tree avatar, not a section card",
  },
  {
    file: "components/documents/pdf-viewer.tsx",
    component: "PdfViewer",
    classes:
      'className={cn(\n        "h-full min-h-0 w-full overflow-y-auto rounded-lg border bg-muted/30",\n        className\n      )}',
    reason: "the PDF viewer",
  },
  {
    file: "components/documents/pdf-viewer.tsx",
    component: "PdfViewer",
    classes: "className={`rounded border ${pdfViewerPageClass} shadow-sm`}",
    reason: "the PDF viewer",
  },
  {
    file: "components/shared/section-status-pill.tsx",
    component: "SectionNumberBadge",
    classes:
      'className={cn(\n        "inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border text-sm font-semibold",\n        sectionProgressClass(section),\n        className\n      )}',
    reason: "progress chip, not a section card",
  },
]

const usedExceptions = new Set<string>()
const elementCache = new WeakMap<ParsedSource, JsxElementInfo[]>()

function elementsOf(parsed: ParsedSource): JsxElementInfo[] {
  const cached = elementCache.get(parsed)
  if (cached) return cached
  const elements = collectJsxElements(parsed)
  elementCache.set(parsed, elements)
  return elements
}

function exceptionKey(row: Exception): string {
  return `${row.file}|${row.component}|${row.classes}`
}

function componentsDrawingCards(parsed: ParsedSource): Set<string> {
  const names = new Set<string>()
  const visit = (node: ts.Node, current: string) => {
    let next = current
    if (ts.isFunctionDeclaration(node) && node.name) next = node.name.text
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(unwrapFn(node.initializer)) ||
        ts.isFunctionExpression(unwrapFn(node.initializer)))
    ) {
      next = node.name.text
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText()
      if (CARD_OWNERS.has(tag) && next) names.add(next)
    }
    ts.forEachChild(node, (child) => visit(child, next))
  }
  visit(parsed.sf, "")
  return names
}

function unwrapFn(expr: ts.Expression): ts.Expression {
  let current = expr
  while (ts.isParenthesizedExpression(current)) current = current.expression
  return current
}

function enclosingComponent(
  parsed: ParsedSource,
  element: JsxElementInfo,
): string {
  const same = elementsOf(parsed).filter(
    (item) => item.localName === element.localName,
  )
  const target = same.indexOf(element)
  let seen = -1
  let found = ""
  const visit = (node: ts.Node, current: string) => {
    let next = current
    if (ts.isFunctionDeclaration(node) && node.name) next = node.name.text
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(unwrapFn(node.initializer)) ||
        ts.isFunctionExpression(unwrapFn(node.initializer)))
    ) {
      next = node.name.text
    }
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === element.localName
    ) {
      seen += 1
      if (seen === target) found = next
    }
    ts.forEachChild(node, (child) => visit(child, next))
  }
  visit(parsed.sf, "")
  return found
}

function sameClasses(actual: string, expected: string): boolean {
  const left = actual.split(/\s+/).filter(Boolean).sort().join(" ")
  const right = expected.split(/\s+/).filter(Boolean).sort().join(" ")
  return left === right
}

function excepted(file: string, component: string, classes: string): boolean {
  const hit = EXCEPTIONS.find(
    (row) =>
      row.file === file &&
      row.component === component &&
      sameClasses(classes, row.classes),
  )
  if (!hit) return false
  usedExceptions.add(exceptionKey(hit))
  return true
}

function pageUsesAppShell(parsed: ParsedSource): boolean {
  return elementsOf(parsed).some((element) => element.realName === "AppShell")
}

/** A card written inside a prop. Its JSX parent is null, because props are read that way. */
function propHost(
  parsed: ParsedSource,
  cardIndex: number,
): { component: string; prop: string } | null {
  let seen = -1
  let found: { component: string; prop: string } | null = null
  const visit = (
    node: ts.Node,
    host: { component: string; prop: string } | null,
  ) => {
    if (found) return
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name)) {
      const parent = node.parent.parent
      const tag =
        ts.isJsxOpeningElement(parent) || ts.isJsxSelfClosingElement(parent)
          ? parent.tagName.getText()
          : ""
      ts.forEachChild(node, (child) =>
        visit(
          child,
          tag ? { component: tag, prop: node.name.getText() } : host,
        ),
      )
      return
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText()
      if (CARD_OWNERS.has(name) || name === "CardGroup") {
        seen += 1
        if (seen === cardIndex) found = host
      }
    }
    ts.forEachChild(node, (child) => visit(child, host))
  }
  visit(parsed.sf, null)
  return found
}

function classTokens(classes: string[]): string[] {
  return classes.flatMap((token) => token.split(/\s+/).filter(Boolean))
}

function visibleEdge(tokens: string[]): boolean {
  return tokens.some((token) => {
    const bare = token.replace(
      /^(?:sm|md|lg|xl|dark|focus|focus-visible|hover|aria-invalid):/,
      "",
    )
    if (
      token.includes("focus-visible:") ||
      token.includes("focus:") ||
      token.startsWith("hover:")
    )
      return false
    if (bare === "border" || /^border-\d/.test(bare)) return true
    if (bare === "border-x" || bare === "border-y") {
      return tokens.includes("border-x") && tokens.includes("border-y")
    }
    if (bare.startsWith("border-")) {
      if (/^border-[tblr](?:-|$)/.test(bare)) return false
      if (bare === "border-collapse" || bare.startsWith("border-spacing"))
        return false
      if (/^border-(?:solid|dashed|dotted|double|hidden|none)$/.test(bare))
        return true
      return false
    }
    if (bare === "ring" || /^ring-\d/.test(bare) || bare.startsWith("ring-")) {
      if (bare.startsWith("ring-offset")) return false
      return true
    }
    if (
      bare === "outline" ||
      /^outline-\d/.test(bare) ||
      bare.startsWith("outline-")
    ) {
      if (bare === "outline-none") return false
      return true
    }
    if (bare === "shadow" || bare.startsWith("shadow-")) {
      if (bare === "shadow-none") return false
      return true
    }
    return false
  })
}

function styleHasEdge(element: JsxElementInfo, parsed: ParsedSource): boolean {
  const style = attribute(element, "style")
  if (style.status === "absent") return false
  if (style.status === "unknown") {
    // An object style may still be readable from the element source via the parser walk below.
    return styleEdgeFromSource(element, parsed)
  }
  return /border|outline|box-shadow|boxShadow/.test(style.value)
}

function styleEdgeFromSource(
  element: JsxElementInfo,
  parsed: ParsedSource,
): boolean {
  let edge = false
  const visit = (node: ts.Node, owner: string) => {
    let next = owner
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      next = node.tagName.getText()
    if (
      !ts.isJsxAttribute(node) ||
      node.name.getText() !== "style" ||
      next !== element.localName
    ) {
      ts.forEachChild(node, (child) => visit(child, next))
      return
    }
    const init = node.initializer
    if (!init || !ts.isJsxExpression(init) || !init.expression) {
      edge = true
      return
    }
    const expr = init.expression
    if (!ts.isObjectLiteralExpression(expr)) {
      const name =
        ts.isCallExpression(expr) && ts.isIdentifier(expr.expression)
          ? expr.expression.text
          : ""
      const body = name
        ? parsed.source.slice(
            parsed.source.indexOf(`function ${name}`),
            parsed.source.indexOf(`function ${name}`) + 400,
          )
        : expr.getText()
      if (/border|outline|boxShadow/.test(body) || !name) edge = true
      return
    }
    for (const prop of expr.properties) {
      if (!ts.isPropertyAssignment(prop)) {
        edge = true
        continue
      }
      const name = prop.name.getText().replace(/['"]/g, "")
      if (
        [
          "border",
          "borderWidth",
          "outline",
          "boxShadow",
          "borderStyle",
        ].includes(name)
      )
        edge = true
    }
  }
  visit(parsed.sf, "")
  return edge
}

function rawTag(name: string): boolean {
  return /^[a-z]/.test(name)
}

function insideCard(element: JsxElementInfo): boolean {
  let parent = element.parent
  while (parent) {
    if (CARD_OWNERS.has(parent.realName) || parent.realName === "CardGroup")
      return true
    parent = parent.parent
  }
  return false
}

function readPages(
  element: JsxElementInfo,
  parsed: ParsedSource,
): string[] | null {
  const page = attribute(element, "page")
  if (page.status === "known") return [page.value]
  const same = elementsOf(parsed).filter(
    (item) => item.localName === element.localName,
  )
  const target = same.indexOf(element)
  let seen = -1
  let found: string[] | null = null
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === element.localName
    ) {
      seen += 1
      if (seen !== target) return
      for (const prop of node.attributes.properties) {
        if (!ts.isJsxAttribute(prop) || prop.name.getText() !== "page") continue
        if (!prop.initializer) continue
        if (ts.isStringLiteral(prop.initializer)) {
          found = [prop.initializer.text]
          continue
        }
        if (
          ts.isJsxExpression(prop.initializer) &&
          prop.initializer.expression
        ) {
          const resolved = resolveAllStaticStrings(
            prop.initializer.expression,
            parsed,
          )
          if (resolved.status === "known") found = resolved.values
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return found
}

function importPath(fromRel: string, specifier: string): string | null {
  let base: string
  if (specifier.startsWith("@/")) base = specifier.slice(2)
  else if (specifier.startsWith(".")) {
    const dir = fromRel.split("/").slice(0, -1).join("/")
    base = join(dir, specifier).replaceAll("\\", "/")
  } else return null
  for (const ext of ["", ".tsx", ".ts", ".jsx", ".js"]) {
    const candidate = `${base}${ext}`
    try {
      if (statSync(join(REPO_ROOT, candidate)).isFile()) return candidate
    } catch {
      // next
    }
  }
  return null
}

function cardImport(specifier: string): boolean {
  return (
    specifier === "@/components/ui/card" ||
    specifier.endsWith("/components/ui/card") ||
    specifier.endsWith("/ui/card")
  )
}

function dynamicCardImport(parsed: ParsedSource): boolean {
  let hit = false
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0]) &&
      cardImport(node.arguments[0].text)
    ) {
      hit = true
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hit
}

function mayDrawEdge(source: string): boolean {
  if (
    /\b(?:ring|outline|shadow)(?:-|\b)/.test(source) ||
    /(?:Ring|Outline|Shadow)/.test(source)
  )
    return true
  const withoutSides = source.replace(/border-[tblrxy](?:-[a-z0-9]+)?/g, "")
  return /\bborder\b/.test(withoutSides) || /Border/.test(withoutSides)
}

function pageWidthToken(tokens: string[]): boolean {
  return tokens.some((token) => /^max-w-(?:xl|2xl|3xl)$/.test(token))
}

/** A shared part may pass its own className through. A page may not hide a box that way. */
function classNameFromCall(
  element: JsxElementInfo,
  parsed: ParsedSource,
): boolean {
  let hit = false
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === element.localName
    ) {
      for (const prop of node.attributes.properties) {
        if (!ts.isJsxAttribute(prop) || prop.name.getText() !== "className")
          continue
        const text = prop.getText()
        if (/\w+\(/.test(text) && !/\b(?:cn|clsx)\(/.test(text)) hit = true
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hit
}

function classNameText(element: JsxElementInfo, parsed: ParsedSource): string {
  const same = elementsOf(parsed).filter(
    (item) => item.localName === element.localName,
  )
  const target = same.indexOf(element)
  let seen = -1
  let text = ""
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === element.localName
    ) {
      seen += 1
      if (seen === target) {
        for (const prop of node.attributes.properties) {
          if (ts.isJsxAttribute(prop) && prop.name.getText() === "className")
            text = prop.getText()
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return text
}

function notAFold(element: JsxElementInfo): boolean {
  if (NOT_A_FOLD_PART.has(element.realName)) return true
  let parent = element.parent
  while (parent) {
    if (NOT_A_FOLD_PART.has(parent.realName)) return true
    parent = parent.parent
  }
  const popup = attribute(element, "aria-haspopup")
  if (popup.status !== "absent") return true
  const role = attribute(element, "role")
  if (
    role.status === "known" &&
    (role.value === "menuitem" ||
      role.value === "tab" ||
      role.value === "combobox" ||
      role.value === "menu")
  ) {
    return true
  }
  const parentRole = element.parent
    ? attribute(element.parent, "role")
    : { status: "absent" as const }
  if (parentRole.status === "known" && parentRole.value === "menu") {
    return true
  }
  if (
    attribute(element, "aria-controls").status !== "absent" &&
    attribute(element, "aria-expanded").status !== "absent"
  ) {
    return true
  }
  return false
}

function hidesToggledContent(parsed: ParsedSource): boolean {
  return (
    /hidden=\{/.test(parsed.source) || /<[^>]*\shidden[\s>]/.test(parsed.source)
  )
}

function hidesContent(parsed: ParsedSource): boolean {
  let hides = false
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText()
      if (name === "hidden" || name === "aria-hidden" || name === "inert")
        hides = true
    }
    if (ts.isJsxAttribute(node) && node.name.getText() === "className") {
      const text = node.getText()
      if (/(?:^|[\s"'`])hidden(?:$|[\s"'`])/.test(text)) hides = true
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hides
}

export function checkSectionCardSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const sharedCard =
    rel.startsWith("components/shared/section-card/") ||
    rel.startsWith("components/ui/") ||
    rel === "components/shared/card-corner/card-corner.tsx"

  for (const binding of collectImports(parsed)) {
    if (cardImport(binding.specifier) && !sharedCard) {
      hits.push(
        `${rel}: components/ui/card imported outside the shared card parts`,
      )
    }
  }
  if (dynamicCardImport(parsed) && !sharedCard) {
    hits.push(
      `${rel}: components/ui/card imported outside the shared card parts`,
    )
  }
  for (const stmt of parsed.sf.statements) {
    if (
      !ts.isExportDeclaration(stmt) ||
      !stmt.moduleSpecifier ||
      !ts.isStringLiteral(stmt.moduleSpecifier)
    )
      continue
    if (cardImport(stmt.moduleSpecifier.text) && !sharedCard) {
      hits.push(`${rel}: components/ui/card re-exported`)
    }
  }

  const elements = elementsOf(parsed)
  const fileHides = hidesContent(parsed)
  const drawnCards = componentsDrawingCards(parsed)
  const rootCards = new Map<string, number>()
  const cardElements = elements.filter(
    (element) =>
      CARD_OWNERS.has(element.realName) || element.realName === "CardGroup",
  )
  for (const [cardIndex, card] of cardElements.entries()) {
    if (!CARD_OWNERS.has(card.realName)) continue
    if (card.parent || nearestStack(card)) continue
    if (propHost(parsed, cardIndex)) continue
    const owner = enclosingComponent(parsed, card) || rel
    rootCards.set(owner, (rootCards.get(owner) ?? 0) + 1)
  }
  for (const [owner, count] of rootCards) {
    if (count > 1 && !returnsAreSeparate(parsed, owner)) {
      hits.push(`${rel}: ${owner} draws cards outside SectionCards or PageBody`)
    }
  }

  for (const element of elements) {
    const component = enclosingComponent(parsed, element)
    const classes = classTokens(element.classNames).join(" ")
    const slot = attribute(element, "data-slot")
    if (slot.status === "known" && slot.value === "card" && !sharedCard) {
      hits.push(`${rel}: data-slot="card" written by hand`)
    }

    if (CARD_PARTS.has(element.realName)) {
      if (
        attribute(element, "className").status !== "absent" ||
        element.classNames.length > 0 ||
        element.classNameUnknown
      ) {
        hits.push(`${rel}: className passed to ${element.realName}`)
      }
      if (attribute(element, "style").status !== "absent") {
        hits.push(`${rel}: style passed to ${element.realName}`)
      }
      if (element.unknownSpread)
        hits.push(`${rel}: spread passed to ${element.realName}`)
    }

    if (element.realName === "PageBody") {
      const pages = readPages(element, parsed)
      if (!pages || pages.length !== 1)
        hits.push(`${rel}: PageBody page cannot be read`)
    }

    if (
      drawnCards.has(element.realName) &&
      insideCard(element) &&
      element.realName !== "ApprovalCard"
    ) {
      hits.push(`${rel}: ${element.realName} inside another card`)
    }

    if (CARD_OWNERS.has(element.realName) || element.realName === "CardGroup") {
      let parent = element.parent
      let nested = false
      while (parent) {
        if (
          CARD_OWNERS.has(element.realName) &&
          CARD_OWNERS.has(parent.realName) &&
          !(
            element.realName === "FundingFoldingCard" &&
            parent.realName === "FundingFoldingCard"
          )
        ) {
          hits.push(`${rel}: ${element.realName} inside another card`)
          nested = true
          break
        }
        parent = parent.parent
      }
      if (
        !nested &&
        CARD_OWNERS.has(element.realName) &&
        element.parent &&
        !nearestStack(element) &&
        (pageUsesAppShell(parsed) || !rel.endsWith("/page.tsx"))
      ) {
        hits.push(`${rel}: a card's parent must be the stack`)
      }
    }

    if (
      element.realName === "FoldingCard" ||
      element.realName === "FundingFoldingCard"
    ) {
      const pages = readPages(element, parsed)
      if (!pages) hits.push(`${rel}: ${element.realName} page cannot be read`)
      else {
        for (const page of pages) {
          const key = matchRegistryKey(page)
          if (!key) {
            hits.push(`${rel}: ${element.realName} page cannot be read`)
            continue
          }
          const folding = sectionFolding(getPageEntry(key).type)
          if (element.realName === "FoldingCard" && folding !== "allowed") {
            hits.push(`${rel}: FoldingCard on a page that may not fold`)
          }
          if (
            element.realName === "FundingFoldingCard" &&
            folding !== "funding-only"
          ) {
            hits.push(`${rel}: FundingFoldingCard on a page that may not fold`)
          }
        }
      }
    }

    const control = new Set([
      "button",
      "a",
      "Link",
      "input",
      "select",
      "textarea",
      "label",
      "fieldset",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
      "option",
    ])
    const shared =
      SHARED_EDGE.has(element.realName) ||
      CARD_PARTS.has(element.realName) ||
      sharedCard
    if (!shared && rawTag(element.realName) && !control.has(element.realName)) {
      const sourceClasses = classNameText(element, parsed)
      if (
        element.classNameUnknown &&
        attribute(element, "className").status !== "absent" &&
        (mayDrawEdge(sourceClasses) || classNameFromCall(element, parsed))
      ) {
        if (!excepted(rel, component, sourceClasses)) {
          hits.push(`${rel}: classes cannot be read`)
        }
      }
      const edge =
        visibleEdge(classTokens(element.classNames)) ||
        styleHasEdge(element, parsed)
      const allowed =
        excepted(rel, component, classes) ||
        (element.classNameUnknown && excepted(rel, component, sourceClasses))
      if (edge && !allowed) {
        hits.push(`${rel}: hand-made box`)
      }
      if (insideCard(element) && edge && !allowed) {
        hits.push(`${rel}: bordered box inside a section card`)
      }
    }

    if (
      !shared &&
      pageWidthToken(classTokens(element.classNames)) &&
      rel !== "lib/ui/page-width.ts" &&
      element.realName !== "DialogContent" &&
      element.realName !== "SheetContent"
    ) {
      const paper =
        classes.includes("report-document") ||
        classes.includes("session-note-document")
      const sticky =
        classes.includes("fixed") ||
        classes.includes("sticky") ||
        ancestorHas(element, "fixed") ||
        ancestorHas(element, "sticky")
      if (!paper && !sticky && !excepted(rel, component, classes)) {
        hits.push(`${rel}: page width set outside PageBody`)
      }
    }

    if (!sharedCard && !notAFold(element)) {
      const expanded = attribute(element, "aria-expanded")
      if (expanded.status !== "absent" && element.realName !== "FoldHeading") {
        hits.push(`${rel}: hand-made fold`)
      }
      if (
        element.realName === "details" &&
        !excepted(rel, component, classes)
      ) {
        hits.push(`${rel}: hand-made fold`)
      }
      const click = attribute(element, "onClick")
      if (
        (element.realName === "button" || element.realName === "Button") &&
        click.status !== "absent" &&
        expanded.status === "absent" &&
        fileHides &&
        hidesToggledContent(parsed) &&
        attribute(element, "aria-haspopup").status === "absent"
      ) {
        hits.push(`${rel}: hand-made fold`)
      }
    }
  }

  hits.push(...createElementBoxes(rel, parsed))
  hits.push(...handMadeFolds(rel, parsed))
  hits.push(...cornerControlsOutOfPlace(rel, parsed))
  hits.push(...fragmentLandingsInSource(rel, parsed))
  for (const binding of collectImports(parsed)) {
    if (
      (binding.imported === "CardCorner" || binding.local === "CardCorner") &&
      !rel.startsWith("components/shared/")
    ) {
      hits.push(`${rel}: CardCorner imported outside components/shared`)
    }
  }

  return [...new Set(hits)]
}

function createElementBoxes(rel: string, parsed: ParsedSource): string[] {
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      const isCreate =
        (ts.isIdentifier(callee) && callee.text === "createElement") ||
        (ts.isPropertyAccessExpression(callee) &&
          callee.name.text === "createElement")
      const props = node.arguments[1]
      if (isCreate && props && ts.isObjectLiteralExpression(props)) {
        for (const prop of props.properties) {
          if (
            !ts.isPropertyAssignment(prop) ||
            prop.name.getText() !== "className"
          )
            continue
          const resolved = resolveAllStaticStrings(prop.initializer, parsed)
          const classes =
            resolved.status === "known"
              ? resolved.values.join(" ")
              : prop.initializer.getText()
          if (
            resolved.status !== "known" &&
            /border|ring|outline|shadow/.test(classes)
          ) {
            hits.push(`${rel}: classes cannot be read`)
          }
          if (visibleEdge(classes.split(/\s+/).filter(Boolean))) {
            hits.push(`${rel}: hand-made box`)
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hits
}

function handMadeFolds(rel: string, parsed: ParsedSource): string[] {
  if (rel.startsWith("components/shared/section-card/")) return []
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node)
    ) {
      const text = node.getText()
      const states: { state: string; set: string }[] = []
      const findState = (inner: ts.Node) => {
        if (
          ts.isVariableDeclaration(inner) &&
          inner.initializer &&
          ts.isCallExpression(inner.initializer) &&
          inner.initializer.expression.getText().endsWith("useState") &&
          ts.isArrayBindingPattern(inner.name) &&
          inner.name.elements.length >= 2
        ) {
          const state = inner.name.elements[0]
          const set = inner.name.elements[1]
          if (
            state &&
            set &&
            ts.isBindingElement(state) &&
            ts.isBindingElement(set) &&
            ts.isIdentifier(state.name) &&
            ts.isIdentifier(set.name)
          ) {
            states.push({ state: state.name.text, set: set.name.text })
          }
        }
        ts.forEachChild(inner, findState)
      }
      findState(node)
      for (const { state, set } of states) {
        const toggled =
          text.includes(`${set}(!${state})`) ||
          text.includes(`${set}(! ${state})`) ||
          new RegExp(`${set}\\(\\s*\\(?\\s*\\w+\\s*\\)?\\s*=>\\s*!`).test(text)
        if (!toggled) continue
        if (!/<button\b|<Button\b/.test(text)) continue
        if (/aria-expanded|aria-haspopup|createPortal/.test(text)) continue
        const decides =
          new RegExp(`\\b${state}\\s*\\?`).test(text) ||
          new RegExp(`\\b${state}\\s*&&`).test(text) ||
          new RegExp(`hidden=\\{!?${state}`).test(text) ||
          (text.includes(state) && /className=\{[^}]*hidden/.test(text))
        if (!decides) continue
        const opensShared =
          /\b(SidePanel|Dialog|Sheet|DropdownMenu|ConfirmDialog|SendEmailPanel|RecordPanel)\b/.test(
            text,
          ) && new RegExp(`\\b(open|isOpen)=\\{${state}\\}`).test(text)
        if (opensShared) continue
        hits.push(`${rel}: hand-made fold`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hits
}

function insideNamedAttribute(
  parsed: ParsedSource,
  element: JsxElementInfo,
  attributeName: string,
): boolean {
  const same = elementsOf(parsed).filter(
    (item) => item.localName === element.localName,
  )
  const target = same.indexOf(element)
  let seen = -1
  let found = false
  const visit = (node: ts.Node, inAttr: boolean) => {
    if (found) return
    if (ts.isJsxAttribute(node) && node.name.getText() === attributeName) {
      ts.forEachChild(node, (child) => visit(child, true))
      return
    }
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === element.localName
    ) {
      seen += 1
      if (seen === target) found = inAttr
    }
    ts.forEachChild(node, (child) => visit(child, inAttr))
  }
  visit(parsed.sf, false)
  return found
}

function cornerControlsOutOfPlace(rel: string, parsed: ParsedSource): string[] {
  if (rel.startsWith("components/shared/")) return []
  const controls = new Set([
    "CardEditLink",
    "CardEditButton",
    "CardCornerLink",
    "CardCornerButton",
    "DocumentMenu",
    "ClientMenu",
  ])
  const hits: string[] = []
  for (const element of elementsOf(parsed)) {
    if (!controls.has(element.realName)) continue
    if (insideNamedAttribute(parsed, element, "corner")) continue
    const owner = enclosingComponent(parsed, element)
    const returnedOnlyIntoCorner =
      owner &&
      elementsOf(parsed).some(
        (use) =>
          use.realName === owner && insideNamedAttribute(parsed, use, "corner"),
      )
    if (returnedOnlyIntoCorner) continue
    hits.push(`${rel}: ${element.realName} is not in a corner`)
  }
  return hits
}

const SPACING_LANDS = new Set([
  "PageBody",
  "SectionCards",
  "SectionCard",
  "FoldingCard",
  "FundingFoldingCard",
  "CardGroup",
  "SidePanel",
  "InterviewEditorShell",
  "Subsection",
  "SectionValuePanel",
  "form",
])

function setsSpacing(element: JsxElementInfo): boolean {
  if (SPACING_LANDS.has(element.realName)) return true
  return element.classNames.some(
    (name) =>
      name.startsWith("space-y-") ||
      name.startsWith("space-x-") ||
      name.startsWith("gap-"),
  )
}

function fragmentReturners(
  parsed: ParsedSource,
  cardComponents: Set<string> = componentsDrawingCards(parsed),
): Set<string> {
  const names = new Set<string>()
  const drawing = cardComponents
  const visit = (node: ts.Node, current: string) => {
    let next = current
    if (ts.isFunctionDeclaration(node) && node.name) next = node.name.text
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(unwrapFn(node.initializer)) ||
        ts.isFunctionExpression(unwrapFn(node.initializer)))
    ) {
      next = node.name.text
    }
    const returned =
      ts.isReturnStatement(node) && node.expression
        ? unwrapFn(node.expression)
        : null
    if (next && returned && ts.isJsxFragment(returned)) {
      const text = returned.getText()
      const drawsCard =
        drawing.has(next) ||
        [...drawing].some((name) => new RegExp(`\\b${name}\\b`).test(text)) ||
        /\b(SectionCard|FoldingCard|FundingFoldingCard|SectionCards|CardGroup)\b/.test(
          text,
        )
      if (drawsCard) names.add(next)
    }
    ts.forEachChild(node, (child) => visit(child, next))
  }
  visit(parsed.sf, "")
  return names
}

function fragmentUseLands(use: JsxElementInfo): boolean {
  let parent = use.parent
  if (!parent) return true
  while (parent) {
    if (SPACING_LANDS.has(parent.realName)) return true
    if (parent.parent && !setsSpacing(parent)) return false
    parent = parent.parent
  }
  return true
}

function fragmentLandingsInSource(rel: string, parsed: ParsedSource): string[] {
  const hits: string[] = []
  const names = fragmentReturners(parsed)
  if (names.size === 0) return hits
  for (const use of elementsOf(parsed)) {
    if (!names.has(use.realName) && !names.has(use.localName)) continue
    if (!use.parent) continue
    if (!fragmentUseLands(use)) {
      hits.push(`${rel}: fragment lands outside the stack`)
    }
  }
  return hits
}

function followFragmentLandings(): string[] {
  const hits: string[] = []
  const files = walkRepoFiles(["app", "components"]).filter(
    (rel) => !rel.endsWith(".selftest.ts") && !rel.endsWith(".selftest.tsx"),
  )
  const parsedFiles = new Map<string, ParsedSource>()
  for (const rel of files) {
    parsedFiles.set(rel, parseSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
  }
  const cardComponents = new Set<string>()
  for (const parsed of parsedFiles.values()) {
    for (const name of componentsDrawingCards(parsed)) cardComponents.add(name)
  }
  for (const rel of files) {
    const parsed = parsedFiles.get(rel)!
    const names = fragmentReturners(parsed, cardComponents)
    if (names.size === 0) continue
    for (const other of files) {
      const otherParsed = parsedFiles.get(other)!
      const locals = new Set<string>()
      if (other === rel) {
        for (const name of names) locals.add(name)
      }
      for (const binding of collectImports(otherParsed)) {
        if (importPath(other, binding.specifier) !== rel) continue
        if (names.has(binding.imported) || binding.imported === "default") {
          locals.add(binding.local)
        }
      }
      if (locals.size === 0) continue
      for (const use of elementsOf(otherParsed)) {
        if (!locals.has(use.localName) && !locals.has(use.realName)) continue
        if (!fragmentUseLands(use)) {
          hits.push(`${other}: fragment lands outside the stack`)
          continue
        }
        if (!use.parent) {
          const owner = enclosingComponent(otherParsed, use)
          if (!owner) continue
          let placed = false
          for (const hostFile of files) {
            const hostParsed = parsedFiles.get(hostFile)!
            for (const call of elementsOf(hostParsed)) {
              if (call.realName !== owner && call.localName !== owner) continue
              if (fragmentUseLands(call)) placed = true
            }
          }
          if (!placed) hits.push(`${other}: fragment lands outside the stack`)
        }
      }
    }
  }
  return [...new Set(hits)]
}

function allowedBetweenCardAndStack(parent: JsxElementInfo): boolean {
  if (parent.realName === "form") return true
  const id = attribute(parent, "id")
  return (
    id.status !== "absent" &&
    attribute(parent, "className").status === "absent" &&
    attribute(parent, "style").status === "absent" &&
    !parent.classNameUnknown
  )
}

function nearestStack(element: JsxElementInfo): boolean {
  let parent = element.parent
  while (parent) {
    if (STACKS.has(parent.realName)) return true
    if (CARD_OWNERS.has(parent.realName)) return false
    if (!allowedBetweenCardAndStack(parent)) return false
    parent = parent.parent
  }
  return false
}

function followCardParents(): string[] {
  const hits: string[] = []
  const files = walkRepoFiles(["app", "components"]).filter(
    (rel) => !rel.endsWith(".selftest.ts") && !rel.endsWith(".selftest.tsx"),
  )
  const parsedFiles = new Map<string, ParsedSource>()
  for (const rel of files)
    parsedFiles.set(
      rel,
      parseSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")),
    )

  for (const rel of files) {
    const parsed = parsedFiles.get(rel)!
    const cards = elementsOf(parsed).filter(
      (element) =>
        CARD_OWNERS.has(element.realName) || element.realName === "CardGroup",
    )
    for (const [cardIndex, card] of cards.entries()) {
      if (!CARD_OWNERS.has(card.realName)) continue
      if (nearestStack(card) || card.parent) continue
      const host = propHost(parsed, cardIndex)
      if (host) {
        if (!propLandsInStack(rel, host, parsedFiles, files)) {
          hits.push(
            `${rel}: ${card.realName} is not in SectionCards or PageBody`,
          )
        }
        continue
      }
      const owner = enclosingComponent(parsed, card)
      if (!owner) {
        if (pageUsesAppShell(parsed) || !rel.endsWith("/page.tsx")) {
          hits.push(
            `${rel}: ${card.realName} is not in SectionCards or PageBody`,
          )
        }
        continue
      }
      let seen = false
      for (const other of files) {
        const otherParsed = parsedFiles.get(other)!
        for (const binding of collectImports(otherParsed)) {
          const target = importPath(other, binding.specifier)
          if (target !== rel) continue
          if (
            binding.imported !== owner &&
            binding.local !== owner &&
            binding.imported !== "default"
          )
            continue
          seen = true
          for (const use of elementsOf(otherParsed)) {
            if (use.realName !== owner && use.localName !== binding.local)
              continue
            if (!elementIsStacked(other, use, parsedFiles, files)) {
              hits.push(
                `${other}: ${owner} draws a card outside SectionCards or PageBody`,
              )
            }
          }
        }
      }
      if (!seen && !rel.startsWith("components/shared/section-card/")) {
        const localUse = elementsOf(parsed).some(
          (use) =>
            use.realName === owner &&
            elementIsStacked(rel, use, parsedFiles, files),
        )
        if (
          !localUse &&
          (pageUsesAppShell(parsed) || !rel.endsWith("page.tsx"))
        ) {
          hits.push(
            `${rel}: ${card.realName} is not in SectionCards or PageBody`,
          )
        }
      }
    }
  }
  return hits
}

function returnsAreSeparate(parsed: ParsedSource, owner: string): boolean {
  let returns = 0
  let crowded = false
  const visit = (node: ts.Node, current: string) => {
    let next = current
    if (ts.isFunctionDeclaration(node) && node.name) next = node.name.text
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(unwrapFn(node.initializer)) ||
        ts.isFunctionExpression(unwrapFn(node.initializer)))
    ) {
      next = node.name.text
    }
    if (next === owner && ts.isReturnStatement(node) && node.expression) {
      returns += 1
      const cards = collectJsxElements(
        parseSource(parsed.rel, node.expression.getText()),
      ).filter((element) => CARD_OWNERS.has(element.realName))
      if (cards.length > 1) crowded = true
    }
    ts.forEachChild(node, (child) => visit(child, next))
  }
  visit(parsed.sf, "")
  return returns > 1 && !crowded
}

function elementIndex(parsed: ParsedSource, use: JsxElementInfo): number {
  const uses = elementsOf(parsed).filter(
    (element) =>
      element.localName === use.localName && element.realName === use.realName,
  )
  return uses.indexOf(use)
}

function propHostForUse(
  parsed: ParsedSource,
  use: JsxElementInfo,
): { component: string; prop: string } | null {
  const target = elementIndex(parsed, use)
  let seen = -1
  let found: { component: string; prop: string } | null = null
  const visit = (
    node: ts.Node,
    host: { component: string; prop: string } | null,
  ) => {
    if (found) return
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name)) {
      const parent = node.parent.parent
      const tag =
        ts.isJsxOpeningElement(parent) || ts.isJsxSelfClosingElement(parent)
          ? parent.tagName.getText()
          : ""
      ts.forEachChild(node, (child) =>
        visit(
          child,
          tag ? { component: tag, prop: node.name.getText() } : host,
        ),
      )
      return
    }
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === use.localName
    ) {
      seen += 1
      if (seen === target) found = host
    }
    ts.forEachChild(node, (child) => visit(child, host))
  }
  visit(parsed.sf, null)
  return found
}

function propRenderedInStack(
  parsed: ParsedSource,
  component: string,
  prop: string,
): boolean {
  let stacked = false
  let foundProp = false
  const visit = (node: ts.Node, current: string, inStack: boolean) => {
    let next = current
    let stack = inStack
    if (ts.isFunctionDeclaration(node) && node.name) next = node.name.text
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(unwrapFn(node.initializer)) ||
        ts.isFunctionExpression(unwrapFn(node.initializer)))
    ) {
      next = node.name.text
    }
    if (
      ts.isJsxElement(node) &&
      STACKS.has(node.openingElement.tagName.getText())
    )
      stack = true
    if (ts.isJsxSelfClosingElement(node) && STACKS.has(node.tagName.getText()))
      stack = true
    if (next === component && ts.isIdentifier(node) && node.text === prop) {
      const parent = node.parent
      const rendered =
        ts.isJsxExpression(parent) ||
        (ts.isJsxElement(parent) === false &&
          ts.isPropertyAccessExpression(parent) === false)
      if (
        rendered &&
        !ts.isParameter(parent) &&
        !ts.isBindingElement(parent) &&
        !ts.isPropertyAssignment(parent)
      ) {
        foundProp = true
        if (stack) stacked = true
      }
    }
    ts.forEachChild(node, (child) => visit(child, next, stack))
  }
  visit(parsed.sf, "", false)
  return foundProp && stacked
}

function propLandsInStack(
  fromRel: string,
  host: { component: string; prop: string },
  parsedFiles: Map<string, ParsedSource>,
  files: string[],
): boolean {
  const from = parsedFiles.get(fromRel)
  if (from && propRenderedInStack(from, host.component, host.prop)) return true
  for (const rel of files) {
    const parsed = parsedFiles.get(rel)!
    if (propRenderedInStack(parsed, host.component, host.prop)) return true
    for (const binding of collectImports(parsed)) {
      if (
        binding.local !== host.component &&
        binding.imported !== host.component
      )
        continue
      if (propRenderedInStack(parsed, binding.local, host.prop)) return true
    }
  }
  return false
}

function elementIsStacked(
  rel: string,
  use: JsxElementInfo,
  parsedFiles: Map<string, ParsedSource>,
  files: string[],
): boolean {
  if (nearestStack(use) || STACKS.has(use.parent?.realName ?? "")) return true
  if (insideNamed(use, "SidePanel") || insideNamed(use, "InterviewEditorShell"))
    return true
  if (insideNamed(use, "FundingFoldingCard") || insideNamed(use, "ClaimCard"))
    return true
  const parsed = parsedFiles.get(rel)
  if (!parsed) return false
  if (!pageUsesAppShell(parsed) && rel.endsWith("/page.tsx")) return true
  const host = propHostForUse(parsed, use)
  if (host && propLandsInStack(rel, host, parsedFiles, files)) return true
  return callerIsStacked(rel, use, parsedFiles, files)
}

function ancestorHas(element: JsxElementInfo, token: string): boolean {
  let parent = element.parent
  while (parent) {
    if (parent.classNames.join(" ").includes(token)) return true
    parent = parent.parent
  }
  return false
}

function insideNamed(element: JsxElementInfo, name: string): boolean {
  let parent = element.parent
  while (parent) {
    if (parent.realName === name) return true
    parent = parent.parent
  }
  return false
}

function callerIsStacked(
  rel: string,
  use: JsxElementInfo,
  parsedFiles: Map<string, ParsedSource>,
  files: string[],
): boolean {
  if (nearestStack(use) || STACKS.has(use.parent?.realName ?? "")) return true
  if (use.parent) return false
  const parsed = parsedFiles.get(rel)
  if (!parsed) return false
  const owner = enclosingComponent(parsed, use)
  if (!owner) return false
  for (const other of files) {
    const otherParsed = parsedFiles.get(other)!
    for (const binding of collectImports(otherParsed)) {
      if (importPath(other, binding.specifier) !== rel) continue
      for (const call of elementsOf(otherParsed)) {
        if (call.localName !== binding.local && call.realName !== owner)
          continue
        if (nearestStack(call) || STACKS.has(call.parent?.realName ?? ""))
          return true
      }
    }
  }
  return false
}

function checkSignedInPages(): string[] {
  const hits: string[] = []
  for (const key of listRegistryKeys()) {
    const rel = `app${key}/page.tsx`
    if (!existsSync(join(REPO_ROOT, rel))) continue
    const source = readFileSync(join(REPO_ROOT, rel), "utf8")
    if (!source.includes("<AppShell")) continue
    const parsed = parseSource(rel, source)
    const bodies = elementsOf(parsed).filter(
      (element) => element.realName === "PageBody",
    )
    if (bodies.length === 0) {
      hits.push(`${rel}: signed-in page has no PageBody`)
      continue
    }
    for (const body of bodies) {
      const pages = readPages(body, parsed)
      if (!pages || pages[0] !== key)
        hits.push(`${rel}: PageBody page is not this route`)
    }
  }
  return hits
}

// --- broken examples ---

function caught(source: string, needle: string, file = "app/example/page.tsx") {
  const hits = checkSectionCardSource(file, source)
  assert.ok(
    hits.some((hit) => hit.includes(needle)),
    `${needle}: ${hits.join(" | ")}`,
  )
  console.log(`broken ${needle}:`, hits.join(" | "))
}

caught(
  `import { SectionCard } from "@/components/shared/section-card"\nexport function Page() { return <SectionCard title="A"><div className="border">x</div></SectionCard> }`,
  "bordered box",
)
caught(
  `import * as C from "@/components/ui/card"\nexport function Page() { return <C.Card /> }`,
  "components/ui/card",
)
caught(
  `export async function Page() { const C = await import("@/components/ui/card"); return null }`,
  "components/ui/card",
)
caught(
  `export function Page() { return <div className="ring-1">x</div> }`,
  "hand-made box",
)
caught(
  `export function Page() { return <div style={{ border: "1px solid black" }}>x</div> }`,
  "hand-made box",
)
caught(
  `export function Page() { return <p className="border p-2">x</p> }`,
  "hand-made box",
)
caught(
  `export function Page() { return <ul className="border">x</ul> }`,
  "hand-made box",
)
caught(
  `function box() { return "rounded-lg border p-4" }\nexport function Page() { return <div className={box()}>x</div> }`,
  "classes cannot be read",
)
caught(
  `export function Page() { return <div className="rounded-lg border p-4">Hi</div> }`,
  "hand-made box",
  "components/session-notes/example.tsx",
)
caught(
  `export function Page() { return <div className="rounded-lg border p-4">Hi</div> }`,
  "hand-made box",
  "components/report/example.tsx",
)
caught(
  `export function Page() { return <div className="rounded-lg border p-4">Hi</div> }`,
  "hand-made box",
  "app/q/example.tsx",
)
caught(
  `import { ChevronRight } from "lucide-react"\nexport function Page() { const [open, setOpen] = useState(false); return <><button aria-expanded={open} onClick={() => setOpen(!open)}><ChevronRight /></button>{open ? <p>Body</p> : null}</> }`,
  "hand-made fold",
)
caught(
  `export function Page() { const [open, setOpen] = useState(false); return <><button onClick={() => setOpen(!open)}>More</button><div hidden={!open}>Body</div></> }`,
  "hand-made fold",
)
caught(
  `import { SectionCard } from "@/components/shared/section-card"\nfunction Inner() { return <SectionCard title="B" /> }\nexport function Page() { return <SectionCard title="A"><Inner /></SectionCard> }`,
  "inside another card",
)
caught(
  `import { SectionCard } from "@/components/shared/section-card"\nexport function Page() { return <><SectionCard title="A" /><SectionCard title="B" /></> }`,
  "outside SectionCards or PageBody",
)
caught(
  `import { SectionCard } from "@/components/shared/section-card"\nexport function Page() { return <div className="max-w-xl"><SectionCard title="A" /></div> }`,
  "page width",
)
caught(
  `import { FoldingCard } from "@/components/shared/section-card"\nexport function Page({ page }: { page: string }) { return <FoldingCard page={page} title="A" /> }\n// page="/clients/[client_id]/background"`,
  "cannot be read",
)
caught(
  `import { useState } from "react"\nfunction More() { const [open, setOpen] = useState(false); return <><button onClick={() => setOpen(!open)}>More</button>{open ? <p>x</p> : null}</> }\nexport function Page() { return <More /> }`,
  "hand-made fold",
)
caught(
  `import { SectionCard, SectionCards } from "@/components/shared/section-card"\nexport function Page() { return <SectionCards><div className="mt-8"><SectionCard title="A" /></div></SectionCards> }`,
  "a card's parent must be the stack",
  "components/example.tsx",
)
caught(
  `export function Page() { return <div className="border-x border-y">x</div> }`,
  "hand-made box",
)
caught(
  `import { createElement } from "react"\nexport function Page() { return createElement("div", { className: "rounded-lg border p-4" }) }`,
  "hand-made box",
)
caught(
  `import { PageBody } from "@/components/shared/page-body"\nimport { SectionCard } from "@/components/shared/section-card"\nfunction Pair() { return <><SectionCard title="A" /><SectionCard title="B" /></> }\nexport function Page() { return <PageBody page="/clients/[client_id]"><div><Pair /></div></PageBody> }`,
  "fragment lands outside the stack",
)

const correct = `
import { PageBody } from "@/components/shared/page-body"
import { SectionCard, SectionCards, FoldingCard, CardGroup } from "@/components/shared/section-card"
export function Page() {
  return (
    <PageBody page="/clients/[client_id]/background">
      <SectionCards>
        <SectionCard title="Summary">
          <CardGroup title="Compared over time">Body</CardGroup>
        </SectionCard>
        <FoldingCard page="/clients/[client_id]/background" title="A">Answers</FoldingCard>
      </SectionCards>
    </PageBody>
  )
}
`
assert.deepEqual(
  checkSectionCardSource("app/example/page.tsx", correct),
  [],
  "correct example must pass",
)

const failures: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) continue
  failures.push(
    ...checkSectionCardSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")),
  )
}
failures.push(...followCardParents())
failures.push(...followFragmentLandings())
failures.push(...checkSignedInPages())

const stale = EXCEPTIONS.filter((row) => !usedExceptions.has(exceptionKey(row)))
assert.deepEqual(failures, [], failures.join("\n"))
assert.deepEqual(
  stale.map((row) => `${row.file} ${row.classes}`),
  [],
  "an exception that matches nothing fails the guard",
)
function cardGroupOnlyChild(rel: string, source: string): string[] {
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  for (const element of collectJsxElements(parsed)) {
    if (element.realName !== "CardGroup" || !element.parent) continue
    const parent = element.parent
    if (!/^[a-z]/.test(parent.realName)) continue
    const host = element.opening?.parent?.parent
    if (!host || (host.kind !== ts.SyntaxKind.JsxElement && host.kind !== ts.SyntaxKind.JsxFragment)) {
      continue
    }
    const parentStart = parent.opening?.getStart() ?? -1
    const siblings = collectJsxElements(parsed).filter(
      (child) => (child.parent?.opening?.getStart() ?? -2) === parentStart,
    )
    if (siblings.length === 1) hits.push(`${rel}: CardGroup is the only child of a plain element`)
  }
  return hits
}

const wrappedGroup = cardGroupOnlyChild(
  "components/broken.tsx",
  `import { CardGroup } from "@/components/shared/section-card"\nexport function P() { return <div><CardGroup title="A">Body</CardGroup></div> }`,
)
assert.ok(wrappedGroup.some((hit) => hit.includes("only child")), wrappedGroup.join(" | ") || "no hit")

const groupHits: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  groupHits.push(...cardGroupOnlyChild(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(groupHits, [], groupHits.join("\n"))
console.log("section-card-guard.selftest.ts: ok")
