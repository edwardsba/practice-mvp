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
const WHOLE_LISTS = new Set(["getActiveClients", "getProfessionals", "getProfessionalOrganisations"])
const LIST_READERS = new Set([
  "app/clients/page.tsx",
  "app/contacts/professionals/page.tsx",
  "app/contacts/organisations/page.tsx",
  "components/client-background/intake-link-lines.tsx",
])

const LIST_FIELDS = new Set(["SelectField", "SingleChoiceField", "MultiChoiceField", "RadioOptionList", "Dropdown", "LockedField", "TextField", "SearchField", "ListField"])
const ID_NAMES = /^(clientId|professionalId|organisationId|referrerId|prescriberId)$/
const FIELD_IDS = /(?:^|_)(?:client|professional|organisation|referrer|prescriber|insurer|plan_manager|prescribing_doctor)(?:_id)?$/
const HAND_OVER = /created_(?:organisation|referrer|professional|client)_id/

function endsInId(node: ts.Node | undefined): boolean {
  if (!node) return false
  if (ts.isJsxExpression(node)) return endsInId(node.expression)
  if (ts.isPropertyAccessExpression(node)) return ID_NAMES.test(node.name.text)
  if (ts.isIdentifier(node)) return ID_NAMES.test(node.text)
  if (ts.isBinaryExpression(node)) return endsInId(node.left)
  if (ts.isNonNullExpression(node) || ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) {
    return endsInId(node.expression)
  }
  return false
}

export function checkPickers(rel: string, source: string): string[] {
  if (!/\.tsx?$/.test(rel) || /\.selftest\.tsx?$/.test(rel)) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)

  for (const binding of collectImports(parsed)) {
    if (WHOLE_LISTS.has(binding.imported) && !LIST_READERS.has(rel)) {
      hits.push(`${rel}: ${binding.imported} sends the whole list to a page that isn't the list`)
    }
    if (binding.specifier.endsWith("lib/pickers/actions") && !PICKER_DATA.has(rel)) {
      hits.push(`${rel}: a second picker (${binding.specifier})`)
    }
  }

  for (const element of collectJsxElements(parsed)) {
    const mode = element.attributes.get("mode")
    if (element.realName === "RecordPanel" && !CHOOSING.has(rel) && !(mode?.status === "known" && mode.value !== "choose")) {
      hits.push(`${rel}: the choosing step opened outside RecordPicker`)
    }
    if (!LIST_FIELDS.has(element.realName)) continue
    for (const name of ["id", "name"]) {
      const value = element.attributes.get(name)
      if (value?.status === "known" && typeof value.value === "string" && FIELD_IDS.test(value.value)) {
        // A box for what the app is told about a person, such as their name, is not a choice of person.
        if (element.realName === "TextField" && !/_id$/.test(value.value)) continue
        // A locked box says who it is. With a button beside it, it chooses.
        if (element.realName === "LockedField" && !element.attributes.has("action")) continue
        hits.push(`${rel}: ${element.realName} "${value.value}" chooses a record`)
        break
      }
    }
  }

  visit(parsed.sf, (node) => {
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
