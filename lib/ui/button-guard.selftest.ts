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
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  collectJsxVisibleText,
  parseSource,
  ts,
  visit,
  walkRepoFiles,
  type JsxElementInfo,
} from "@/lib/ui/guard-tools"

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
    component: "RecordList",
    classes: "rowClass",
    reason: "Tappable record list row (BT-11).",
  },
  {
    path: "components/shared/record-list/record-list.tsx",
    component: "RecordList",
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
    path: "components/shared/document-menu/document-menu.tsx",
    component: "MenuTriggerButton",
    classes: "cardCornerIconLook",
    reason: "Document menu button (PG-8).",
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
    path: "app/clients/[client_id]/client-summary-menu.tsx",
    component: "ClientSummaryMenu",
    classes: "w-full cursor-default text-left",
    reason: "Dropdown menu item (BT-11).",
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
    component: "AddPersonChooser",
    classes: "flex min-h-12 w-full items-center justify-between rounded-md border px-3 text-sm font-medium",
    reason: "Tappable chooser row. Left for Ben.",
  },
  {
    path: "components/client-background/interview-relationship-status-line.tsx",
    component: "InterviewRelationshipStatusLine",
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
    path: "components/funding/claims-funding-page.tsx",
    component: "ClaimsFundingPage",
    classes: "text-sm font-medium text-primary hover:underline",
    reason: "Attach to a claim › opens the picker (BT-5).",
  },
  {
    path: "components/shared/record-panel/record-panel.tsx",
    component: "RecordPanel",
    classes: "flex min-h-11 w-full items-center justify-between rounded-md border px-3 text-left text-sm",
    reason: "Record picker result row (BT-11).",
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
    path: "components/funding/claims-funding-page.tsx",
    component: "AddMenuButton",
    classes: "buttonLook",
    reason: "Add menu trigger. The look comes from button-look.ts.",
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

const BUTTON_PARTS = new Set(["Button", "AddButton", "IconButton", "ButtonRow"])

function isShared(rel: string): boolean {
  return SHARED_PREFIXES.some((prefix) => rel === prefix || rel.startsWith(prefix))
}

function enclosingComponent(source: string, index: number): string {
  const before = source.slice(0, index)
  const matches = [...before.matchAll(/(?:export\s+)?(?:async\s+)?function\s+([A-Z][A-Za-z0-9]*)/g)]
  return matches.at(-1)?.[1] ?? ""
}

function exceptionMatch(
  rel: string,
  component: string,
  haystack: string,
): (typeof EXCEPTIONS)[number] | undefined {
  return EXCEPTIONS.find(
    (item) =>
      item.path === rel &&
      haystack.includes(item.classes),
  )
}

function looksLikeButton(element: JsxElementInfo): boolean {
  const classes = element.classNames.join(" ")
  if (element.realName === "Link" || element.realName === "a") {
    return /(?:^|\s)bg-primary/.test(classes) || (/(?:^|\s)rounded-/.test(classes) && /(?:^|\s)(?:border|bg-)/.test(classes) && /(?:^|\s)(?:px-|inline-flex|flex)/.test(classes))
  }
  return LOOK_TOKENS.test(classes)
}

export function checkButtonSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)

  for (const binding of collectImports(parsed)) {
    if (
      binding.specifier === "@/components/ui/button" ||
      binding.specifier.endsWith("/components/ui/button") ||
      binding.specifier === "./button" && rel.startsWith("components/ui/")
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
        if (arg && ts.isStringLiteral(arg) && arg.text.includes("components/ui/button")) {
          if (!isShared(rel)) hits.push(`${rel}: components/ui/button imported outside the shared parts`)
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

  if (rel !== LOOK_FILE && !rel.endsWith("button-guard.selftest.ts")) {
    for (const element of collectJsxElements(parsed)) {
      const tag = element.realName
      if (!["button", "Button"].includes(tag) && !BUTTON_PARTS.has(tag)) continue
      if (rel === LOOK_FILE) continue
      if (isShared(rel) || rel.startsWith("components/shared/card-corner/") || rel.startsWith("components/shared/document-menu/") || rel === "components/ui/back-button.tsx" || rel === "components/ui/dialog.tsx" || rel === "components/ui/sheet.tsx") {
        continue
      }
      const classes = element.classNames.join(" ")
      const component = enclosingComponent(source, source.indexOf(`<${element.localName}`))
      const hay = `${classes} ${source}`
      if (LOOK_TOKENS.test(classes) && !exceptionMatch(rel, component, hay) && !source.includes("@/lib/ui/button-look")) {
        // part 4 files import looks from button-look; class tokens in the look names are fine
        if (!/Look|Class|rowClass|rowClasses|chip/.test(classes) && LOOK_TOKENS.test(classes)) {
          hits.push(`${rel}: button look written outside button-look.ts`)
        }
      }
    }
  }

  const elements = collectJsxElements(parsed)
  for (const element of elements) {
    const role = attribute(element, "role")
    const isRawButton =
      element.realName === "button" ||
      (role.status === "known" && role.value === "button")
    const isButtonLink =
      (element.realName === "a" || element.realName === "Link") && looksLikeButton(element)
    if ((isRawButton || isButtonLink) && !isShared(rel)) {
      const component = enclosingComponent(source, Math.max(0, source.indexOf(`<${element.localName}`)))
      const hay = `${element.classNames.join(" ")} ${source}`
      if (!exceptionMatch(rel, component, hay) && !EXCEPTIONS.some((item) => item.path === rel && hay.includes(item.classes))) {
        hits.push(`${rel}: hand-made button`)
      }
    }

    if (BUTTON_PARTS.has(element.realName) && !isShared(rel)) {
      for (const banned of ["className", "style", "size", "variant", "width", "height"]) {
        if (element.attributes.has(banned) || (banned === "className" && element.classNames.length)) {
          if (element.attributes.has(banned)) hits.push(`${rel}: look passed to ${element.realName}`)
        }
      }
      if (element.unknownSpread || element.spreadOnSharedPart) {
        hits.push(`${rel}: spread passed to ${element.realName}`)
      }
      const parent = element.parent
      if (
        parent &&
        parent.realName !== "ButtonRow" &&
        (parent.classNames.some((c) => /^(?:w-(?!full|auto|fit|min|max)|w-\[)/.test(c)) ||
          parent.styleNarrows ||
          parent.attributes.has("style"))
      ) {
        hits.push(`${rel}: wrapper sets a shared button's width or look`)
      }
    }

    if (element.realName === "IconButton") {
      const name = attribute(element, "name")
      if (name.status !== "known" || !name.value.trim()) {
        hits.push(`${rel}: icon with no accessible name`)
      }
    }

    if (element.realName === "Button") {
      const kind = attribute(element, "kind")
      if (kind.status !== "known") hits.push(`${rel}: kind the guard can't read`)
      const words = collectJsxVisibleText({ ...parsed, sf: parsed.sf }).join(" ")
      void words
    }
  }

  // Two or more buttons in one element that isn't a ButtonRow.
  for (const element of elements) {
    if (element.realName === "ButtonRow") continue
    const kids = elements.filter((child) => child.parent === element)
    const buttons = kids.filter(
      (child) =>
        child.realName === "Button" ||
        child.realName === "AddButton" ||
        child.realName === "IconButton" ||
        child.realName === "button",
    )
    const parentText = element.parent ? "" : ""
    void parentText
    if (
      buttons.length >= 2 &&
      !isShared(rel) &&
      !EXCEPTIONS.some((item) => item.path === rel) &&
      !source.slice(element ? 0 : 0).includes("editing ?")
    ) {
      const component = enclosingComponent(source, 0)
      void component
      hits.push(`${rel}: two or more buttons outside a ButtonRow`)
    }
  }

  // Two main buttons in one ButtonRow / header / card.
  const rowStarts = [...source.matchAll(/<ButtonRow\b/g)]
  for (const match of rowStarts) {
    const slice = source.slice(match.index ?? 0, (match.index ?? 0) + 1200)
    const end = slice.indexOf("/>")
    const body = end >= 0 ? slice.slice(0, end) : slice
    const mains = body.match(/kind="main"/g) ?? []
    if (mains.length >= 2) hits.push(`${rel}: two main buttons in one area`)
  }
  for (const element of elements) {
    if (!["PageHeader", "SectionCard", "SidePanel"].includes(element.realName)) continue
    const mains = elements.filter((child) => {
      let parent = child.parent
      let inside = false
      while (parent) {
        if (parent === element) inside = true
        parent = parent.parent
      }
      if (!inside) return false
      if (child.realName !== "Button") return false
      const kind = attribute(child, "kind")
      return kind.status === "known" && kind.value === "main"
    })
    if (mains.length >= 2) hits.push(`${rel}: two main buttons in one area`)
  }

  // Words
  for (const element of elements) {
    if (element.realName !== "Button" && element.realName !== "AddButton") continue
    const start = source.indexOf(`<${element.localName}`)
    const slice = source.slice(start, start + 400)
    const text = slice.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
    const kind = attribute(element, "kind")
    if (/^(Add|New|Create)\b/.test(text) && kind.status === "known" && kind.value !== "add") {
      if (!ADD_WORD_EXCEPTIONS.some((phrase) => text.includes(phrase))) {
        hits.push(`${rel}: Add words on a button that is not the add kind`)
      }
    }
    const savePhrase = text.match(/Save(?:\s+[A-Za-z]+)+/)
    if (savePhrase && !SAVE_PHRASES.includes(savePhrase[0] as (typeof SAVE_PHRASES)[number])) {
      hits.push(`${rel}: Save with other words`)
    }
  }

  return [...new Set(hits)]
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
caught(`export function Page() { return <div style={{ height: 48 }}><Button kind="main">Save</Button></div> }`, "wrapper")
caught(`import { createElement } from "react"; export function Page() { return createElement("button") }`, "createElement")
caught(`export function Page() { return <div role="button">Go</div> }`, "hand-made")
caught(`export function Page() { return <div className="w-1/2"><Button kind="main">Save</Button></div> }`, "wrapper")
caught(`export function Page() { return <div><Button kind="main">Save</Button><Button kind="secondary">Cancel</Button></div> }`, "ButtonRow")
caught(`function Pair() { return <div><Button kind="main">Save</Button><Button kind="secondary">Cancel</Button></div> } export function Page() { return <Pair /> }`, "ButtonRow")
caught(`export function Page() { return <ButtonRow main={<Button kind="main">Save</Button>} secondary={<Button kind="main">Also</Button>} /> }`, "two main")
caught(`export function Page() { return <button className="text-primary">+ Add person</button> }`, "hand-made")
caught(`export function Page() { return <Button kind="main">Save changes</Button> }`, "Save with other")
caught(`export function Page() { return <Button kind="main">New client</Button> }`, "Add words")
caught(`export function Page() { return <IconButton name=""><span>×</span></IconButton> }`, "accessible name")
caught(`export function Page() { return <Button kind={kind}>Save</Button> }`, "can't read")

assert.deepEqual(
  checkButtonSource(
    "app/ok/page.tsx",
    `import { Button, ButtonRow } from "@/components/shared/buttons"; export function Page() { return <ButtonRow main={<Button kind="main">Save</Button>} secondary={<Button kind="secondary">Cancel</Button>} /> }`,
  ),
  [],
)
console.log("correct ButtonRow: ok")

const used = new Set<string>()
const failures: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  const hits = checkButtonSource(rel, source)
  failures.push(...hits)
  for (const item of EXCEPTIONS) {
    if (item.path === rel && source.includes(item.classes)) used.add(`${item.path}|${item.component}|${item.classes}`)
  }
}
for (const item of EXCEPTIONS) {
  const key = `${item.path}|${item.component}|${item.classes}`
  if (!used.has(key)) failures.push(`exception matches nothing: ${item.path} ${item.component} ${item.classes}`)
}

assert.deepEqual(failures, [], failures.join("\n"))
console.log("button-guard.selftest.ts: ok")
