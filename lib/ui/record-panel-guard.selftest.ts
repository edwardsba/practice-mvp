/**
 * Guard (PN-1, PN-2, PN-5): one side panel, one pop-up, one full-size view.
 * Fails by default. Names its owner files one by one. No page exceptions.
 * Reads code with the shared TypeScript tools (GU-10). Plants stay in memory.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectImports,
  collectJsxElements,
  parseSource,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const AGENTS_HINT =
  "Read docs/design-guide.md — PN-1, PN-2, PN-5. Use SidePanel, ConfirmDialog and FullSizeView."

/** Files that may import the dialog primitive, the sheet, or draw a dialog role. */
const OWNERS = new Set([
  "components/ui/dialog.tsx",
  "components/ui/sheet.tsx",
  "components/ui/confirm-dialog.tsx",
  "components/app-nav.tsx",
  "components/shared/side-panel.tsx",
  "components/shared/full-size/full-size-view.tsx",
  "components/client-background/tree-add-control.tsx",
])

const DIALOG_IMPORT = /(?:^|\/)(?:components\/ui\/)?dialog(?:\.tsx)?$/
const SHEET_IMPORT = /(?:^|\/)(?:components\/ui\/)?sheet(?:\.tsx)?$/

function isSelftest(rel: string): boolean {
  return rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")
}

function fullScreenLayer(classes: string[]): boolean {
  const set = new Set(classes)
  if (!set.has("fixed")) return false
  if (set.has("inset-0") || set.has("inset-[0]") || set.has("inset-[0px]")) return true
  if (set.has("inset-x-0") && set.has("inset-y-0")) return true
  if ((set.has("h-screen") || set.has("h-dvh") || set.has("min-h-screen") || set.has("min-h-dvh")) && (set.has("w-screen") || set.has("w-full"))) {
    return true
  }
  return set.has("top-0") && set.has("right-0") && set.has("bottom-0") && set.has("left-0")
}

/** Existing component lookups, listed for Ben. Each jumps to a part already on the page. */
const GET_ELEMENT_EXCEPTIONS: Record<string, string> = {
  "components/client-background/interview-page.tsx": "Scrolls to the interview section already on the page.",
  "components/email-templates/email-template-form.tsx": "Focuses the message box already on the page.",
  "components/funding/claims-funding-page.tsx": "Scrolls to the hash target already on the page.",
  "components/assessments/form/client-questionnaire-form.tsx": "Scrolls to the question already on the page.",
  "components/assessments/practitioner-assessment-form.tsx": "Scrolls to the section already on the page.",
  "components/client-background/worth-checking.tsx": "Scrolls to the worth-checking item already on the page.",
  "components/client-background/client-background-page.tsx": "Scrolls to the background section already on the page.",
  "components/assessments/form/list-entry-input.tsx": "Focuses the list entry already on the page.",
  "app/q/client-assessment-form.tsx": "Scrolls to the client section already on the page.",
  "app/clients/[client_id]/edit/scroll-to-open-panel.tsx": "Scrolls to the open panel already on the page.",
}

function specifierHits(specifier: string): string | null {
  const clean = specifier.replace(/\\/g, "/")
  if (DIALOG_IMPORT.test(clean) || clean.endsWith("/dialog") || clean === "./dialog") {
    return "ui/dialog"
  }
  if (SHEET_IMPORT.test(clean) || clean.endsWith("/sheet") || clean === "./sheet") {
    return "ui/sheet"
  }
  return null
}

function collectDynamicImports(parsed: ReturnType<typeof parseSource>): string[] {
  const specs: string[] = []
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specs.push(node.arguments[0].text)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return specs
}

function stringLiterals(parsed: ReturnType<typeof parseSource>): string[] {
  const values: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      values.push(node.text)
    }
    if (ts.isTemplateExpression(node)) {
      values.push(node.head.text)
      for (const span of node.templateSpans) values.push(span.literal.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return values
}

function jsxHasChildNamed(
  opening: ts.JsxOpeningLikeElement | null,
  names: Set<string>,
): boolean {
  if (!opening || !ts.isJsxOpeningElement(opening)) return false
  const parent = opening.parent
  if (!ts.isJsxElement(parent)) return false
  const visit = (node: ts.Node): boolean => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText()
      if (names.has(tag.split(".").pop() ?? tag)) return true
    }
    return ts.forEachChild(node, visit) ?? false
  }
  return parent.children.some((child) => visit(child))
}

const HEADER_IMPORT = /(?:^|\/)page-header(?:\/index|\/page-header)?$/
const PLACE_IMPORT = /(?:^|\/)panel-place$/
/** One address opens each of these, wherever it is asked for. */
const HOSTED_PANELS = /(?:^|\/)(?:background-panel|add-assessment-panel|agreement-needed-panel|email-panel)$/

/** PN-9: what a panel shows is worked out from the page underneath, never set by a record or a page. */
function placeHits(rel: string, parsed: ReturnType<typeof parseSource>): string[] {
  const hits: string[] = []
  const isPage = rel.startsWith("app/") || rel.startsWith("components/shared/page-header/")
  const specifiers = [...collectImports(parsed).map((binding) => binding.specifier), ...collectDynamicImports(parsed)]
  for (const specifier of new Set(specifiers)) {
    if (!isPage && HEADER_IMPORT.test(specifier)) hits.push(`${rel}: a page heading belongs to its page, in app/`)
    if (HOSTED_PANELS.test(specifier) && rel !== "components/shared/record-panel/panel-host.tsx") {
      hits.push(`${rel}: this panel opens from its address, in PanelHost`)
    }
  }
  if (specifiers.includes("next/link") && rel !== "components/shared/page-link.tsx") {
    hits.push(`${rel}: a link that doesn't keep the page's place: use components/shared/page-link`)
  }
  if (!/^components\/shared\/(?:page-link\.tsx|leaving\/)/.test(rel)) {
    const moves = (node: ts.Node) => {
      const named = (ts.isPropertyAssignment(node) && node.name.getText() === "scroll") || (ts.isJsxAttribute(node) && node.name.getText() === "scroll")
      if (named) hits.push(`${rel}: a page that says where it scrolls when something opens`)
      ts.forEachChild(node, moves)
    }
    moves(parsed.sf)
  }
  if (rel !== "components/shared/record-panel/record-panel.tsx") {
    for (const element of collectJsxElements(parsed)) {
      if (element.realName === "SidePanel" && element.attributes.has("goesBack")) {
        hits.push(`${rel}: only the record panel says what is behind a form`)
      }
    }
  }
  if (rel !== "components/shared/side-panel.tsx") {
    for (const binding of collectImports(parsed)) {
      if (PLACE_IMPORT.test(binding.specifier) && /PanelPlaceProvider/.test(parsed.sf.text)) {
        hits.push(`${rel}: only SidePanel says where a panel is`)
        break
      }
    }
  }
  if (rel === "components/shared/record-panel/record-types.tsx") {
    const look = (node: ts.Node) => {
      if (ts.isPropertyAssignment(node) && node.name.getText() === "renderDetails") {
        const inside = (child: ts.Node) => {
          if (ts.isJsxAttribute(child) && /^(show|hide|with|without|in[A-Z]|edit|onEdit)/.test(child.name.getText())) {
            hits.push(`${rel}: ${child.name.getText()} sets what one record's panel shows`)
          }
          ts.forEachChild(child, inside)
        }
        inside(node.initializer)
      }
      ts.forEachChild(node, look)
    }
    look(parsed.sf)
  }
  return hits
}

export function checkPanelSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (isSelftest(rel)) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const owner = OWNERS.has(rel)

  hits.push(...placeHits(rel, parsed))

  if (!owner) {
    for (const binding of collectImports(parsed)) {
      const named = specifierHits(binding.specifier)
      if (named) hits.push(`${rel}: ${named}`)
      if (
        binding.specifier === "radix-ui" ||
        binding.specifier.startsWith("@radix-ui/")
      ) {
        if (
          binding.imported === "Dialog" ||
          binding.local === "Dialog" ||
          binding.local === "DialogPrimitive" ||
          binding.local === "SheetPrimitive" ||
          binding.imported === "AlertDialog" ||
          binding.imported === "Sheet"
        ) {
          hits.push(`${rel}: dialog or sheet primitive from radix-ui`)
        }
      }
    }
    for (const spec of collectDynamicImports(parsed)) {
      const named = specifierHits(spec)
      if (named) hits.push(`${rel}: ${named}`)
      if (spec === "radix-ui" || spec.startsWith("@radix-ui/")) {
        hits.push(`${rel}: dialog or sheet primitive from radix-ui`)
      }
    }

    for (const element of collectJsxElements(parsed)) {
      if (element.realName === "dialog") hits.push(`${rel}: raw dialog`)
      const role = element.attributes.get("role")
      if (role?.status === "known" && role.value === "dialog") {
        hits.push(`${rel}: role="dialog"`)
      }
      const modal = element.attributes.get("aria-modal")
      if (modal && modal.status !== "absent") {
        hits.push(`${rel}: aria-modal`)
      }
      if (fullScreenLayer(element.classNames)) {
        hits.push(`${rel}: fixed inset-0`)
      }
    }
    for (const text of stringLiterals(parsed)) {
      if (fullScreenLayer(text.split(/\s+/))) {
        hits.push(`${rel}: fixed inset-0`)
      }
    }
    for (const element of collectJsxElements(parsed)) {
      const role = element.attributes.get("role")
      if (role?.status === "unknown") {
        const consts = stringLiterals(parsed)
        if (consts.includes("dialog")) hits.push(`${rel}: role="dialog"`)
      }
    }
  }

  for (const element of collectJsxElements(parsed)) {
    if (element.realName === "ConfirmDialog") {
      const fieldNames = new Set([
        "TextField",
        "LongTextField",
        "SelectField",
        "SearchField",
        "FileField",
        "TickField",
        "SingleChoiceField",
        "MultiChoiceField",
        "form",
        "input",
        "textarea",
        "select",
      ])
      if (jsxHasChildNamed(element.opening, fieldNames)) {
        hits.push(`${rel}: field inside ConfirmDialog`)
      }
      if (
        element.opening &&
        ts.isJsxOpeningElement(element.opening) &&
        ts.isJsxElement(element.opening.parent) &&
        element.opening.parent.children.some(
          (child) =>
            ts.isJsxElement(child) ||
            ts.isJsxSelfClosingElement(child) ||
            (ts.isJsxExpression(child) && child.expression && !ts.isStringLiteral(child.expression)),
        )
      ) {
        const kids = element.opening.parent.children.filter(
          (child) => !(ts.isJsxText(child) && !child.text.trim()),
        )
        if (kids.length > 0) hits.push(`${rel}: children inside ConfirmDialog`)
      }
    }

    if (element.realName === "SidePanel") {
      for (const banned of ["variant", "width", "className", "header"]) {
        if ((element.attributes.get(banned)?.status ?? "absent") !== "absent") {
          hits.push(`${rel}: SidePanel ${banned}`)
        }
      }
    }
  }

  if (
    rel !== "components/ui/confirm-dialog.tsx" &&
    stringLiterals(parsed).some((text) => text.includes("Discard changes?"))
  ) {
    hits.push(`${rel}: Discard changes? outside its wording file`)
  }

  const inPanelOrPopup =
    collectJsxElements(parsed).some(
      (element) =>
        element.realName === "SidePanel" ||
        element.realName === "ConfirmDialog" ||
        element.realName === "RecordPanel",
    ) || /SidePanel|ConfirmDialog|RecordPanel/.test(source)
  if (
    inPanelOrPopup &&
    /\/contacts\/professionals\/new/.test(source) &&
    rel !== "app/contacts/professionals/page.tsx"
  ) {
    hits.push(`${rel}: link leaves a form to add a record`)
  }

  // SendOrOpenHere is one ButtonRow, shared with the cards (CP-14). Checked at the end.
  const footerOk = new Set(["SidePanelFooter", "ButtonRow", "SendOrOpenHere"])
  for (const element of collectJsxElements(parsed)) {
    if (element.realName !== "SidePanel") continue
    const footer = element.attributes.get("footer")
    if (!footer || footer.status === "absent") continue
    if (element.opening) {
      const attr = element.opening.attributes.properties.find(
        (prop) => ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name) && prop.name.text === "footer",
      )
      if (attr && ts.isJsxAttribute(attr) && attr.initializer && ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
        const expr = attr.initializer.expression
        const names: string[] = []
        const visit = (node: ts.Node) => {
          if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
            names.push(node.tagName.getText())
          }
          ts.forEachChild(node, visit)
        }
        visit(expr)
        if (names.length > 0 && !names.some((name) => footerOk.has(name))) {
          hits.push(`${rel}: panel footer is not the shared one`)
        }
      }
    }
  }

  const keydownOwner = "components/shared/overlay-stack.ts"
  if (rel !== keydownOwner) {
    const visitKeys = (node: ts.Node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "addEventListener" &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0]) &&
        node.arguments[0].text === "keydown"
      ) {
        hits.push(`${rel}: keydown listener outside the overlay stack`)
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left) &&
        node.left.name.text === "onkeydown"
      ) {
        hits.push(`${rel}: keydown listener outside the overlay stack`)
      }
      ts.forEachChild(node, visitKeys)
    }
    visitKeys(parsed.sf)
  }

  if ((rel.startsWith("components/") || rel.startsWith("app/")) && !GET_ELEMENT_EXCEPTIONS[rel]) {
    const visitSubmit = (node: ts.Node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "getElementById"
      ) {
        hits.push(`${rel}: document.getElementById in a panel or form`)
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "requestSubmit"
      ) {
        hits.push(`${rel}: requestSubmit in a panel or form`)
      }
      ts.forEachChild(node, visitSubmit)
    }
    visitSubmit(parsed.sf)
  }

  const layerFiles = new Set([
    "components/shared/side-panel.tsx",
    "components/ui/confirm-dialog.tsx",
    "components/shared/full-size/full-size-view.tsx",
    "components/ui/dialog.tsx",
    "components/ui/dropdown-menu.tsx",
  ])
  if (layerFiles.has(rel) && !source.includes("LayerBoundary")) {
    hits.push(`${rel}: layer without the shared boundary`)
  }
  if (rel === "components/shared/overlay-stack.ts") {
    const layoutAt = source.indexOf("useLayoutEffect")
    const registerAt = source.indexOf("registerOverlay(")
    const stateAt = source.indexOf("useState")
    if (layoutAt < 0 || registerAt < 0 || (stateAt >= 0 && stateAt < registerAt && source.slice(stateAt, registerAt).includes("registerOverlay"))) {
      hits.push(`${rel}: stack registration outside a layout effect`)
    }
  } else if (source.includes("registerOverlay(")) {
    hits.push(`${rel}: stack registration outside a layout effect`)
  }

  const localButtonBodies = new Set<string>()
  const visitFns = (node: ts.Node) => {
    if (
      (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) &&
      node.body
    ) {
      const name =
        ts.isFunctionDeclaration(node) && node.name
          ? node.name.text
          : ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)
            ? node.parent.name.text
            : null
      if (name) {
        let hasRow = false
        const look = (child: ts.Node) => {
          if (ts.isJsxSelfClosingElement(child) || ts.isJsxOpeningElement(child)) {
            const tag = child.tagName.getText().split(".").pop() ?? ""
            if (tag === "ButtonRow" || tag === "SidePanelFooter") hasRow = true
          }
          ts.forEachChild(child, look)
        }
        look(node.body)
        if (hasRow) localButtonBodies.add(name)
      }
    }
    ts.forEachChild(node, visitFns)
  }
  visitFns(parsed.sf)

  for (const element of collectJsxElements(parsed)) {
    if (element.realName !== "SidePanel") continue
    if (!element.opening || !ts.isJsxOpeningElement(element.opening)) continue
    const parent = element.opening.parent
    if (!ts.isJsxElement(parent)) continue
    const visitChild = (node: ts.Node, insideForm: boolean) => {
      if (ts.isJsxElement(node)) {
        const tag = node.openingElement.tagName.getText().split(".").pop() ?? ""
        const nextInsideForm = insideForm || tag === "form" || tag === "SaveForm"
        visitChild(node.openingElement, insideForm)
        node.children.forEach((child) => visitChild(child, nextInsideForm))
        return
      }
      if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
        const tag = node.tagName.getText().split(".").pop() ?? ""
        const nextInsideForm = insideForm || tag === "form" || tag === "SaveForm"
        if (
          !nextInsideForm &&
          (tag === "ButtonRow" || tag === "SidePanelFooter" || localButtonBodies.has(tag))
        ) {
          hits.push(`${rel}: ButtonRow in the body of a SidePanel`)
        }
        const classAttr = node.attributes.properties.find(
          (prop) => ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name) && prop.name.text === "className",
        )
        const classText =
          classAttr && ts.isJsxAttribute(classAttr) && classAttr.initializer
            ? classAttr.initializer.getText()
            : ""
        if (/\boverflow-y-auto\b|\boverflow-auto\b/.test(classText)) {
          const named =
            tag === "table" ||
            tag === "textarea" ||
            tag === "LongTextField" ||
            tag === "TextField"
          if (!named) hits.push(`${rel}: scrolling box inside a SidePanel`)
        }
        return
      }
      ts.forEachChild(node, (child) => visitChild(child, insideForm))
    }
    parent.children.forEach((child) => visitChild(child, false))
  }

  const visitClosed = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
      const text = node.getText()
      const keepsState = /\buseState\b|\buseActionState\b|\buseReducer\b/.test(text)
      const returnsNull = /if\s*\(\s*!open\b[\s\S]*?return\s+null/.test(text)
      if (keepsState && returnsNull) {
        const stateAt = text.search(/\buseState\b|\buseActionState\b|\buseReducer\b/)
        const nullAt = text.search(/if\s*\(\s*!open\b[\s\S]*?return\s+null/)
        if (stateAt >= 0 && nullAt > stateAt) {
          hits.push(`${rel}: form state stays when the panel is closed`)
        }
      }
    }
    ts.forEachChild(node, visitClosed)
  }
  visitClosed(parsed.sf)

  return [...new Set(hits)]
}

type Plant = { name: string; rel: string; source: string; reason: string }

const PLANTS: Plant[] = [
  {
    name: "radix dialog",
    rel: "components/broken.tsx",
    source: `import { Dialog as DialogPrimitive } from "radix-ui"\nexport function Panel() { return <DialogPrimitive.Root /> }`,
    reason: "radix-ui",
  },
  {
    name: "sheet import",
    rel: "components/broken.tsx",
    source: `import { Sheet } from "@/components/ui/sheet"\nexport function Panel() { return <Sheet /> }`,
    reason: "ui/sheet",
  },
  {
    name: "dialog import renamed",
    rel: "components/broken.tsx",
    source: `import { Dialog as Popup } from "@/components/ui/dialog"\nexport function Panel() { return <Popup /> }`,
    reason: "ui/dialog",
  },
  {
    name: "dialog relative import",
    rel: "components/broken.tsx",
    source: `import { Dialog } from "../ui/dialog"\nexport function Panel() { return <Dialog /> }`,
    reason: "ui/dialog",
  },
  {
    name: "dialog dynamic import",
    rel: "components/broken.tsx",
    source: `export async function load() { return import("@/components/ui/dialog") }`,
    reason: "ui/dialog",
  },
  {
    name: "sheet through a constant",
    rel: "components/broken.tsx",
    source: `import { Sheet as Drawer } from "@/components/ui/sheet"\nexport function Panel() { return <Drawer /> }`,
    reason: "ui/sheet",
  },
  {
    name: "role dialog",
    rel: "components/broken.tsx",
    source: `export function Box() { return <div role="dialog" /> }`,
    reason: 'role="dialog"',
  },
  {
    name: "role through a constant",
    rel: "components/broken.tsx",
    source: `const ROLE = "dialog"\nexport function Box() { return <div role={ROLE} /> }`,
    reason: 'role="dialog"',
  },
  {
    name: "aria-modal",
    rel: "components/broken.tsx",
    source: `export function Box() { return <div aria-modal="true" /> }`,
    reason: "aria-modal",
  },
  {
    name: "raw dialog element",
    rel: "components/broken.tsx",
    source: `export function Box() { return <dialog /> }`,
    reason: "raw dialog",
  },
  {
    name: "fixed inset-0",
    rel: "components/broken.tsx",
    source: `export function Box() { return <div className="fixed inset-0" /> }`,
    reason: "fixed inset-0",
  },
  {
    name: "fixed inset-0 through cn and a constant",
    rel: "components/broken.tsx",
    source: `const LOOK = "fixed inset-0"\nexport function Box() { return <div className={cn(LOOK)} /> }`,
    reason: "fixed inset-0",
  },
  {
    name: "field inside ConfirmDialog",
    rel: "components/broken.tsx",
    source: `export function Ask() { return <ConfirmDialog open title="Q" confirmLabel="Yes" onConfirm={() => {}} onOpenChange={() => {}}><TextField id="x" label="X" value="" onChange={() => {}} /></ConfirmDialog> }`,
    reason: "field inside ConfirmDialog",
  },
  {
    name: "children inside ConfirmDialog",
    rel: "components/broken.tsx",
    source: `export function Ask() { return <ConfirmDialog open title="Q" confirmLabel="Yes" onConfirm={() => {}} onOpenChange={() => {}}><p>Extra</p></ConfirmDialog> }`,
    reason: "children inside ConfirmDialog",
  },
  {
    name: "SidePanel variant",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel variant="section-form" title="A" onDismiss={() => {}}>x</SidePanel> }`,
    reason: "SidePanel variant",
  },
  {
    name: "SidePanel width",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel width={440} title="A" onDismiss={() => {}}>x</SidePanel> }`,
    reason: "SidePanel width",
  },
  {
    name: "SidePanel own header",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel header={<h2>A</h2>} title="A" onDismiss={() => {}}>x</SidePanel> }`,
    reason: "SidePanel header",
  },
  {
    name: "panel footer not shared",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel title="A" onDismiss={() => {}} footer={<footer><button>Save</button></footer>}>x</SidePanel> }`,
    reason: "panel footer is not the shared one",
  },
  {
    name: "Discard changes wording",
    rel: "components/broken.tsx",
    source: `export const title = "Discard changes?"`,
    reason: "Discard changes?",
  },
  {
    name: "link leaves a form",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel title="A" onDismiss={() => {}}><a href="/contacts/professionals/new">Add</a></SidePanel> }`,
    reason: "link leaves a form",
  },
  {
    name: "link through a constant",
    rel: "components/broken.tsx",
    source: `const HREF = "/contacts/professionals/new"\nexport function P() { return <RecordPanel /><a href={HREF}>Add</a> }`,
    reason: "link leaves a form",
  },
  {
    name: "ButtonRow in panel body",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel title="A" onDismiss={() => {}}><ButtonRow /></SidePanel> }`,
    reason: "ButtonRow in the body of a SidePanel",
  },
  {
    name: "ButtonRow through a component",
    rel: "components/broken.tsx",
    source: `function Body() { return <ButtonRow /> }\nexport function P() { return <SidePanel title="A" onDismiss={() => {}}><Body /></SidePanel> }`,
    reason: "ButtonRow in the body of a SidePanel",
  },
  {
    name: "scrolling box in panel",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel title="A" onDismiss={() => {}}><div className="overflow-y-auto">x</div></SidePanel> }`,
    reason: "scrolling box inside a SidePanel",
  },
  {
    name: "overflow auto in panel",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel title="A" onDismiss={() => {}}><div className="overflow-auto">x</div></SidePanel> }`,
    reason: "scrolling box inside a SidePanel",
  },
  {
    name: "getElementById in panel",
    rel: "components/broken.tsx",
    source: `export function P() { const form = document.getElementById("f"); return <SidePanel title="A" onDismiss={() => {}}>{String(form)}</SidePanel> }`,
    reason: "document.getElementById",
  },
  {
    name: "requestSubmit in panel",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel title="A" onDismiss={() => {}}><button onClick={() => document.querySelector("form")?.requestSubmit()}>Save</button></SidePanel> }`,
    reason: "requestSubmit",
  },
  {
    name: "keydown outside stack",
    rel: "components/broken.tsx",
    source: `export function P() { window.addEventListener("keydown", () => {}) }`,
    reason: "keydown listener outside the overlay stack",
  },
  {
    name: "state then closed null",
    rel: "components/broken.tsx",
    source: `export function P({ open }: { open: boolean }) { const [value, setValue] = useState(""); if (!open) return null; return <SidePanel title="A" onDismiss={() => {}}>{value}{setValue.name}</SidePanel> }`,
    reason: "form state stays when the panel is closed",
  },
  {
    name: "fixed edges",
    rel: "components/broken.tsx",
    source: `export function Box() { return <div className="fixed top-0 right-0 bottom-0 left-0" /> }`,
    reason: "fixed inset-0",
  },
  {
    name: "fixed inset axes",
    rel: "components/broken.tsx",
    source: `export function Box() { return <div className="fixed inset-x-0 inset-y-0" /> }`,
    reason: "fixed inset-0",
  },
  {
    name: "fixed inset arbitrary",
    rel: "components/broken.tsx",
    source: `export function Box() { return <div className="fixed inset-[0]" /> }`,
    reason: "fixed inset-0",
  },
  {
    name: "document keydown",
    rel: "components/broken.tsx",
    source: `export function P() { document.addEventListener("keydown", () => {}) }`,
    reason: "keydown listener outside the overlay stack",
  },
  {
    name: "onkeydown assignment",
    rel: "components/broken.tsx",
    source: `export function P() { window.onkeydown = () => {} }`,
    reason: "keydown listener outside the overlay stack",
  },
  {
    name: "document.body keydown",
    rel: "components/broken.tsx",
    source: `export function P() { document.body.addEventListener("keydown", () => {}) }`,
    reason: "keydown listener outside the overlay stack",
  },
  {
    name: "getElementById in a component",
    rel: "components/broken.tsx",
    source: `export function P() { return document.getElementById("x") }`,
    reason: "document.getElementById",
  },
  {
    name: "layer without boundary",
    rel: "components/ui/dialog.tsx",
    source: `export function DialogContent() { return <div /> }`,
    reason: "layer without the shared boundary",
  },
  {
    name: "stack registration in state",
    rel: "components/shared/overlay-stack.ts",
    source: `export function useOverlayLayer() { useState(() => { registerOverlay({}) }) }`,
    reason: "stack registration outside a layout effect",
  },
  {
    name: "a link of its own",
    rel: "components/broken.tsx",
    source: `import Link from "next/link"\nexport function P() { return <Link href="/x?panel=edit-claim">Edit</Link> }`,
    reason: "a link that doesn't keep the page's place",
  },
  {
    name: "a page that sets its own scroll",
    rel: "components/broken.tsx",
    source: `export function P() { return <PageLink scroll={false} href="/x">Edit</PageLink> }`,
    reason: "says where it scrolls",
  },
  {
    name: "a page that sets what is behind a form",
    rel: "components/broken.tsx",
    source: `export function P() { return <SidePanel title="A" goesBack onDismiss={() => {}}>x</SidePanel> }`,
    reason: "only the record panel says what is behind",
  },
  {
    name: "page heading in a record's details",
    rel: "components/broken.tsx",
    source: `import { PageHeader } from "@/components/shared/page-header"\nexport function P() { return <PageHeader page="/calendar" title="A" /> }`,
    reason: "a page heading belongs to its page",
  },
  {
    name: "a setting for one record's panel",
    rel: "components/shared/record-panel/record-types.tsx",
    source: `export const T = { renderDetails: (data) => <ProfessionalDetails data={data} showReferrals={false} /> }`,
    reason: "sets what one record's panel shows",
  },
  {
    name: "a page that says where its panel is",
    rel: "components/broken.tsx",
    source: `import { PanelPlaceProvider } from "@/components/shared/panel-place"\nexport function P() { return <PanelPlaceProvider>x</PanelPlaceProvider> }`,
    reason: "only SidePanel says where a panel is",
  },
  {
    name: "Background opened its own way",
    rel: "components/broken.tsx",
    source: `import { BackgroundPanel } from "@/components/client-background/background-panel"\nexport function P() { return <BackgroundPanel /> }`,
    reason: "opens from its address",
  },
]

const REQUIRED = PLANTS.map((plant) => plant.name)

assert.deepEqual(
  REQUIRED.filter((name) => !PLANTS.some((plant) => plant.name === name)),
  [],
  "a required plant is missing from the guard",
)

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkPanelSource(plant.rel, plant.source)
  if (!hits.some((hit) => hit.includes(plant.reason))) {
    missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
  }
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)
console.log(`plants caught: ${PLANTS.length}`)

const started = Date.now()
const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/record-panel-guard.selftest.ts") continue
  const hits = checkPanelSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
  if (hits.length) offenders.push(...hits)
}
assert.deepEqual(offenders, [], `${offenders.join("\n")}\n${AGENTS_HINT}`)
const elapsed = Date.now() - started
assert.equal(
  readFileSync(join(REPO_ROOT, "components/onboarding/send-or-open-here.tsx"), "utf8").match(/<ButtonRow\b/g)?.length,
  1,
  "SendOrOpenHere is one shared button row"
)
assert.ok(elapsed < 10_000, `panel guard took ${elapsed} ms`)
console.log(`ok — panel guard ${elapsed} ms`)

const dynamicActionImports: string[] = []
for (const rel of walkRepoFiles(["components/shared/record-panel"])) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  if (/await\s+import\(\s*["']@\/lib\/actions\//.test(source)) dynamicActionImports.push(rel)
}
assert.deepEqual(
  dynamicActionImports,
  [],
  `components/shared/record-panel/ must import server actions statically, not with await import():\n${dynamicActionImports
    .map((f) => `  - ${f}`)
    .join("\n")}`
)
console.log("ok — record-panel files do not dynamically import lib/actions")
