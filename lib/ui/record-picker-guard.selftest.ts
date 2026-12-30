/**
 * Guard (FD-16): a client, a professional or an organisation is chosen in one way only,
 * with RecordPicker. No page exceptions. Plants stay in memory (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, collectImports, collectJsxElements, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const HINT = "Read docs/design-guide.md, FD-16. Choose people and organisations with RecordPicker."

/** The panel's choosing step is opened by the field, and by Link on a client's answer (FM-10), which is not a field. */
const CHOOSING = new Set([
  "components/shared/record-picker/record-picker.tsx",
  "components/client-background/intake-link-lines.tsx",
])
const PICKER_DATA = new Set([
  "components/shared/record-picker/record-picker.tsx",
  "components/shared/record-panel/record-panel.tsx",
])

/** Whole-practice lists. For list pages, and for matching a clinic's name on a client's answer. */
const WHOLE_LISTS = /\b(getActiveClients|getProfessionals|getProfessionalOrganisations|pickerRows)\b/
const LIST_OWNERS = new Set(["app/clients/actions.ts", "lib/actions/contacts.ts", "lib/pickers/rows.ts", "lib/pickers/actions.ts"])
const LIST_READERS = new Set([
  "app/clients/page.tsx",
  "app/contacts/professionals/page.tsx",
  "app/contacts/organisations/page.tsx",
  "components/client-background/intake-link-lines.tsx",
])

const LIST_FIELDS = new Set(["SelectField", "SingleChoiceField", "MultiChoiceField", "RadioOptionList", "Dropdown", "LockedField", "TextField", "SearchField", "ListField"])
const ID_NAMES = /(?:client|professional|organisation|referrer|prescriber)Id$/i
const FIELD_IDS = /(?:^|_|-)(?:client|professional|organisation|referrer|prescriber|insurer|plan_?manager|prescribing_?doctor|gp|doctor|clinic)(?:_?id)?(?:[_-]?\d*)$/i
const HAND_OVER = /created_(?:organisation|referrer|professional|client)_id|(?:organisations|professionals|clients)\/new\?returnTo/

function endsInId(node: ts.Node | undefined): boolean {
  if (!node) return false
  if (ts.isJsxExpression(node)) return endsInId(node.expression)
  if (ts.isPropertyAccessExpression(node)) return ID_NAMES.test(node.name.text)
  if (ts.isIdentifier(node)) return ID_NAMES.test(node.text)
  if (ts.isBinaryExpression(node)) return endsInId(node.left) || endsInId(node.right)
  if (ts.isConditionalExpression(node)) return endsInId(node.whenTrue) || endsInId(node.whenFalse)
  if (ts.isTemplateExpression(node)) return node.templateSpans.some((span) => endsInId(span.expression))
  if (ts.isCallExpression(node)) return node.arguments.some(endsInId) || (ts.isPropertyAccessExpression(node.expression) && endsInId(node.expression.expression))
  if (ts.isNonNullExpression(node) || ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) {
    return endsInId(node.expression)
  }
  return false
}

/** The id or name as written, with a number in place of anything worked out. */
function idText(opening: ts.JsxOpeningLikeElement | null, name: string): string | null {
  const found = opening?.attributes.properties.find(
    (item): item is ts.JsxAttribute => ts.isJsxAttribute(item) && item.name.getText() === name
  )?.initializer
  const value = found && ts.isJsxExpression(found) ? found.expression : found
  if (!value) return null
  if (ts.isStringLiteralLike(value)) return value.text
  if (ts.isTemplateExpression(value)) return value.head.text + value.templateSpans.map((span) => `0${span.literal.text}`).join("")
  return null
}

/** Rows that carry the picker's own shape, { id, label }, into another control. */
const PICKER_ROWS = /pickers\/(?:search|rows)$/

export function checkPickers(rel: string, source: string): string[] {
  if (!/\.tsx?$/.test(rel) || /\.selftest\.tsx?$/.test(rel)) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)

  // By name, wherever it is written: a named, renamed, whole-file, delayed or passed-on import.
  if (!LIST_OWNERS.has(rel) && !LIST_READERS.has(rel)) {
    visit(parsed.sf, (node) => {
      if (ts.isIdentifier(node) && WHOLE_LISTS.test(node.text)) {
        hits.push(`${rel}: ${node.text} sends the whole list to a page that isn't the list`)
      }
    })
  }
  if (!PICKER_DATA.has(rel) && !rel.startsWith("lib/pickers/")) {
    visit(parsed.sf, (node) => {
      if (ts.isStringLiteralLike(node) && /pickers\/actions$/.test(node.text)) hits.push(`${rel}: a second picker (${node.text})`)
    })
  }

  for (const element of collectJsxElements(parsed)) {
    const mode = element.attributes.get("mode")
    if (element.realName === "RecordPanel" && !CHOOSING.has(rel) && !(mode?.status === "known" && mode.value !== "choose")) {
      hits.push(`${rel}: the choosing step opened outside RecordPicker`)
    }
    if (!LIST_FIELDS.has(element.realName)) continue
    if (element.realName !== "TextField" && collectImports(parsed).some((item) => PICKER_ROWS.test(item.specifier)) && element.attributes.has("options") && /\b(clients?|professionals?|organisations?|referrers?|pickerRows?)\b/i.test(element.opening?.attributes.getText() ?? "")) {
      hits.push(`${rel}: ${element.realName} filled from the picker's rows`)
    }
    for (const name of ["id", "name"]) {
      const value = { value: idText(element.opening, name) }
      if (value.value && FIELD_IDS.test(value.value)) {
        // A box for what the app is told about a person, such as their name, is not a choice of person.
        if (element.realName === "TextField" && !/id$/i.test(value.value)) continue
        // A locked box says who it is. With a button beside it, it chooses.
        if (element.realName === "LockedField" && !element.attributes.has("action")) continue
        hits.push(`${rel}: ${element.realName} "${value.value}" chooses a record`)
        break
      }
    }
  }

  visit(parsed.sf, (node) => {
    // A list drawn by hand, where tapping a row picks a record.
    if (ts.isJsxAttribute(node) && node.name.getText() === "onClick" && !/^(?:app\/|components\/).*(?:page|table|list)\.tsx$/.test(rel)) {
      const tag = node.parent.parent.tagName.getText()
      if (tag === "button" && node.initializer && /\b(?:pick|choose|select|onChange|onPick|onChoose|onSelect|set\w*)\(\s*\w+\.(?:client|professional|organisation)Id\b/.test(node.initializer.getText())) {
        hits.push(`${rel}: a hand-made list of records`)
      }
    }
    // Rows of a list whose answer is a person or an organisation.
    if (ts.isPropertyAssignment(node) && node.name.getText() === "value" && endsInId(node.initializer)) {
      const siblings = node.parent.properties.map((property) => property.name?.getText())
      if (siblings.includes("label")) hits.push(`${rel}: options made from ${node.initializer.getText()}`)
    }
    if (ts.isJsxAttribute(node) && node.name.getText() === "value" && endsInId(node.initializer)) {
      const tag = node.parent.parent.tagName.getText()
      if (/^(option|SelectItem|RadioGroupItem|AnswerRow)$/.test(tag)) hits.push(`${rel}: ${tag} made from a record`)
    }
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) && HAND_OVER.test(node.text)) {
      hits.push(`${rel}: a new record handed over through the address (${node.text})`)
    }
  })
  return [...new Set(hits)]
}

// --- every plant is caught ---
const broken: Array<[string, string]> = [
  ["dropdown of clients", `const a = <SelectField id="x" label="Who">{rows.map((row) => <option value={row.clientId}>{row.name}</option>)}</SelectField>`],
  ["options of professionals", `const a = <SelectField id="x" label="Who" options={rows.map((row) => ({ value: row.professionalId, label: row.name }))} />`],
  ["options built elsewhere", `const options = rows.map(({ organisationId, name }) => ({ value: organisationId, label: name }))`],
  ["options with a fallback", `const options = rows.map((row) => ({ value: row.organisationId ?? "", label: row.name }))`],
  ["rows named for a record", `const a = <SingleChoiceField id="med_prescribing_doctor" label="Doctor" options={options} />`],
  ["dropdown named for a record", `const a = <SelectField id="x" name="referrer_id" label="R" options={options} />`],
  ["renamed dropdown", `import { SelectField as Pick } from "@/components/shared/fields"\nconst a = <Pick id="insurance_organisation_id" label="R" options={options} />`],
  ["locked box with a button", `const a = <LockedField id="medical_professional" label="Professional" action={b} />`],
  ["choosing step on a page", `const a = <RecordPanel mode="choose" recordType="client" title="t" onChosen={f} onClose={f} />`],
  ["choosing step, mode hidden", `const a = <RecordPanel {...props} />`],
  ["second picker", `import { listPickerRows } from "@/lib/pickers/actions"`],
  ["whole list for a form", `import { getActiveClients } from "@/app/clients/actions"`],
  ["whole list, renamed", `import { getProfessionalOrganisations as all } from "@/lib/actions/contacts"`],
  ["camelCase id", `const a = <SelectField id="clientId" label="Who" options={options} />`],
  ["a GP", `const a = <SelectField id="gp_id" label="GP" options={options} />`],
  ["numbered field", "const a = <SelectField id={`organisation_${index}`} label=\"O\" options={options} />"],
  ["a longer id name", `const o = rows.map((row) => ({ value: row.supervisingProfessionalId, label: row.name }))`],
  ["id in a template", "const o = rows.map((row) => ({ value: `${row.clientId}`, label: row.name }))"],
  ["id in a choice of two", `const o = rows.map((row) => ({ value: row.on ? row.clientId : "", label: row.name }))`],
  ["id made into text", `const o = rows.map((row) => ({ value: String(row.clientId), label: row.name }))`],
  ["hand-made list", `const a = <button type="button" onClick={() => pick(row.clientId)}>{row.name}</button>`],
  ["whole file import", `import * as contacts from "@/lib/actions/contacts"\nconst rows = await contacts.getProfessionals(id)`],
  ["delayed import", `const { listPickerRows } = await import("@/lib/pickers/actions")`],
  ["passed on", `export { getActiveClients as everyone } from "@/app/clients/actions"`],
  ["picker rows on a page", `import { pickerRows } from "@/lib/pickers/rows"`],
  ["old way back", "const url = `/contacts/organisations/new?returnTo=${here}`"],
  ["the picker's rows in a dropdown", `import type { PickerRow } from "@/lib/pickers/search"\nconst a = <SelectField id="x" label="Who" options={clients.map((r) => ({ value: r.id, label: r.label }))} />`],
  ["handed over in the address", "const url = `${path}?created_referrer_id=${id}`"],
]
for (const [name, source] of broken) {
  assert.ok(checkPickers("components/example/plant.tsx", source).length > 0, `not caught, broken example: ${name}`)
}

// --- ordinary code is left alone ---
const fine: Array<[string, string]> = [
  ["the picker", `const a = <RecordPicker id="client_id" name="client_id" type="client" label="Client" value={clientId} />`],
  ["a claim", `const a = <SelectField id="claim_id" label="Claim" options={claims.map((c) => ({ value: c.claimId, label: c.name }))} />`],
  ["a role", `const a = <SelectField id="profession_id" label="Profession" options={rows} />`],
  ["a hidden id", `const a = <input type="hidden" name="client_id" value={clientId} />`],
  ["a name typed in", `const a = <TextField id="organisation_name" label="Name" value={name} />`],
  ["a locked name", `const a = <LockedField id="details_client" label="Client" value={name} />`],
  ["a relative who referred", `const a = <SelectField id="referrer_relationship_id" label="Who" options={people} />`],
  ["a panel that adds", `const a = <RecordPanel mode="add" recordType="client" practiceId={p} onClose={f} />`],
]
for (const [name, source] of fine) {
  assert.deepEqual(checkPickers("components/example/fine.tsx", source), [], `wrongly caught: ${name}`)
}

const files = walkRepoFiles(["app", "components", "lib"])
assert.ok(files.includes("components/shared/record-picker/record-picker.tsx"), "the guard reads the app")
const hits = files.flatMap((rel) => checkPickers(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
assert.deepEqual(hits, [], `${hits.join("\n")}\n${HINT}`)
console.log("record-picker-guard.selftest.ts: ok")
