/**
 * Offline generator: BACKGROUND_SR v5 migration SQL from BACKGROUND_SR_ELEMENTS.
 * Never connects to the database.
 *
 * Run: npx tsx db/generate-background-sr-sql.ts
 */

import { writeFileSync } from "node:fs"
import { resolve } from "node:path"

import {
  BACKGROUND_SR_ASSESSMENT_CODE,
  BACKGROUND_SR_ASSESSMENT_NAME,
  BACKGROUND_SR_CLIENT_DISPLAY_NAME,
  BACKGROUND_SR_CLIENT_LAYOUT,
  BACKGROUND_SR_ELEMENTS,
  BACKGROUND_SR_V5_ADDED_KEYS,
  BACKGROUND_SR_V5_REMOVED_KEYS,
} from "../lib/assessments/definitions/background-sr"
import { TB1_NAMES_BY_CODE } from "./tb1-assessment-names"

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

function sqlNullableString(value: string | null | undefined): string {
  return value == null ? "NULL" : sqlString(value)
}

function sqlShowWhen(
  showWhen: {
    key: string
    in?: string[]
    list?: { any?: Record<string, unknown>; none?: Record<string, unknown> }
  } | null
): string {
  if (!showWhen) return "NULL"
  const payload: Record<string, unknown> = { key: showWhen.key }
  if (showWhen.list) payload.list = showWhen.list
  else if (showWhen.in) payload.in = showWhen.in
  return `${sqlString(JSON.stringify(payload))}::jsonb`
}

function sqlListConfig(config: unknown): string {
  if (config == null) return "NULL"
  return `${sqlString(JSON.stringify(config))}::jsonb`
}

const code = sqlString(BACKGROUND_SR_ASSESSMENT_CODE)
const removedSqlList = BACKGROUND_SR_V5_REMOVED_KEYS.map(sqlString).join(",\n    ")
const totalOptions = BACKGROUND_SR_ELEMENTS.reduce(
  (sum, el) => sum + el.options.length,
  0
)

const lines: string[] = []

lines.push(`-- Round BR.6: BACKGROUND_SR v5 + assessment_definitions.client_layout (CP-2, CP-3, CP-7, CP-9, CP-10, AS-6, PV-1).`)
lines.push(`-- Generated from lib/assessments/definitions/background-sr.ts by db/generate-background-sr-sql.ts.`)
lines.push(`-- Claude reviews and applies; agents never run migrations.`)
lines.push(`--`)
lines.push(`-- ADDS:`)
lines.push(`--   - Column assessment_definitions.client_layout text NOT NULL DEFAULT 'paged' (set to 'one_page' for BACKGROUND_SR).`)
lines.push(`--   - ${BACKGROUND_SR_V5_ADDED_KEYS.length} template elements (assessment_instance_id IS NULL):`)
lines.push(`--       ${BACKGROUND_SR_V5_ADDED_KEYS.join(", ")}`)
lines.push(`--`)
lines.push(`-- DELETES (template rows only, assessment_instance_id IS NULL; existing assessment_responses stay untouched):`)
lines.push(`--   - ${BACKGROUND_SR_V5_REMOVED_KEYS.length} template elements and their template options:`)
lines.push(`--       ${BACKGROUND_SR_V5_REMOVED_KEYS.join(", ")}`)
lines.push(`--`)
lines.push(`-- UPDATES:`)
lines.push(`--   - Kept template elements are updated in place (ON CONFLICT element_key) so their`)
lines.push(`--     assessment_element_id UUIDs are preserved and existing test responses stay joined.`)
lines.push(``)

lines.push(`-- 1. Per-assessment client layout setting ('paged' default; 'one_page' for BACKGROUND_SR).`)
lines.push(`ALTER TABLE assessment_definitions`)
lines.push(`  ADD COLUMN IF NOT EXISTS client_layout text NOT NULL DEFAULT 'paged';`)
lines.push(``)

{
  const names = TB1_NAMES_BY_CODE.BACKGROUND_SR
  lines.push(`-- 2. Ensure BACKGROUND_SR definition exists and uses the one-page client layout.`)
  lines.push(`INSERT INTO assessment_definitions (`)
  lines.push(`  assessment_code,`)
  lines.push(`  assessment_name,`)
  lines.push(`  client_display_name,`)
  lines.push(`  client_layout,`)
  lines.push(`  assessment_type,`)
  lines.push(`  template,`)
  lines.push(`  formal_name,`)
  lines.push(`  nickname,`)
  lines.push(`  client_facing_name,`)
  lines.push(`  instructions,`)
  lines.push(`  scoring_enabled,`)
  lines.push(`  client_completable,`)
  lines.push(`  practitioner_completable,`)
  lines.push(`  is_active`)
  lines.push(`) VALUES (`)
  lines.push(`  ${code},`)
  lines.push(`  ${sqlString(BACKGROUND_SR_ASSESSMENT_NAME)},`)
  lines.push(`  ${sqlString(BACKGROUND_SR_CLIENT_DISPLAY_NAME)},`)
  lines.push(`  ${sqlString(BACKGROUND_SR_CLIENT_LAYOUT)},`)
  lines.push(`  'client_self_report',`)
  lines.push(`  ${sqlString(names.template)},`)
  lines.push(`  ${sqlString(names.formalName)},`)
  lines.push(`  ${sqlString(names.nickname)},`)
  lines.push(`  ${sqlNullableString(names.clientFacingName)},`)
  lines.push(`  ${sqlNullableString(names.instructions)},`)
  lines.push(`  false,`)
  lines.push(`  true,`)
  lines.push(`  false,`)
  lines.push(`  true`)
  lines.push(`)`)
  // DO UPDATE must not overwrite TB.1 name/template/instructions columns.
  lines.push(`ON CONFLICT (assessment_code) DO UPDATE SET`)
  lines.push(`  assessment_name = EXCLUDED.assessment_name,`)
  lines.push(`  client_display_name = EXCLUDED.client_display_name,`)
  lines.push(`  client_layout = EXCLUDED.client_layout,`)
  lines.push(`  assessment_type = EXCLUDED.assessment_type,`)
  lines.push(`  scoring_enabled = EXCLUDED.scoring_enabled,`)
  lines.push(`  client_completable = EXCLUDED.client_completable,`)
  lines.push(`  practitioner_completable = EXCLUDED.practitioner_completable,`)
  lines.push(`  is_active = EXCLUDED.is_active,`)
  lines.push(`  updated_at = NOW();`)
  lines.push(``)
}

lines.push(`-- 3. Remove obsolete v4 template options and elements (NEVER delete assessment_responses).`)
lines.push(`DELETE FROM assessment_options o`)
lines.push(`USING assessment_elements e, assessment_definitions d`)
lines.push(`WHERE o.assessment_element_id = e.assessment_element_id`)
lines.push(`  AND e.assessment_definition_id = d.assessment_definition_id`)
lines.push(`  AND d.assessment_code = ${code}`)
lines.push(`  AND e.assessment_instance_id IS NULL`)
lines.push(`  AND e.element_key IN (`)
lines.push(`    ${removedSqlList}`)
lines.push(`  );`)
lines.push(``)

lines.push(`DELETE FROM assessment_elements e`)
lines.push(`USING assessment_definitions d`)
lines.push(`WHERE e.assessment_definition_id = d.assessment_definition_id`)
lines.push(`  AND d.assessment_code = ${code}`)
lines.push(`  AND e.assessment_instance_id IS NULL`)
lines.push(`  AND e.element_key IN (`)
lines.push(`    ${removedSqlList}`)
lines.push(`  );`)
lines.push(``)

lines.push(`-- 4. Upsert all ${BACKGROUND_SR_ELEMENTS.length} v5 template elements and ensure their options exist.`)
lines.push(``)

for (const element of BACKGROUND_SR_ELEMENTS) {
  lines.push(`INSERT INTO assessment_elements (`)
  lines.push(`  assessment_definition_id,`)
  lines.push(`  element_key,`)
  lines.push(`  question_text,`)
  lines.push(`  element_type,`)
  lines.push(`  data_type,`)
  lines.push(`  display_order,`)
  lines.push(`  is_required,`)
  lines.push(`  is_active,`)
  lines.push(`  group_label,`)
  lines.push(`  subgroup_label,`)
  lines.push(`  parent_element_key,`)
  lines.push(`  show_when_json,`)
  lines.push(`  required_group_key,`)
  lines.push(`  help_text,`)
  lines.push(`  allow_in_person,`)
  lines.push(`  list_config_json`)
  lines.push(`)`)
  lines.push(`SELECT`)
  lines.push(`  d.assessment_definition_id,`)
  lines.push(`  ${sqlString(element.elementKey)},`)
  lines.push(`  ${sqlString(element.questionText)},`)
  lines.push(`  ${sqlString(element.elementType)},`)
  lines.push(`  'text',`)
  lines.push(`  ${element.displayOrder},`)
  lines.push(`  ${element.isRequired},`)
  lines.push(`  true,`)
  lines.push(`  ${sqlNullableString(element.groupLabel)},`)
  lines.push(`  ${sqlNullableString(element.subgroupLabel)},`)
  lines.push(`  ${sqlNullableString(element.parentElementKey)},`)
  lines.push(`  ${sqlShowWhen(element.showWhen)},`)
  lines.push(`  ${sqlNullableString(element.requiredGroupKey)},`)
  lines.push(`  ${sqlNullableString(element.helpText)},`)
  lines.push(`  ${element.allowInPerson === true},`)
  lines.push(`  ${sqlListConfig(element.listConfig ?? null)}`)
  lines.push(`FROM assessment_definitions d`)
  lines.push(`WHERE d.assessment_code = ${code}`)
  lines.push(`ON CONFLICT (element_key) DO UPDATE SET`)
  lines.push(`  assessment_definition_id = EXCLUDED.assessment_definition_id,`)
  lines.push(`  question_text = EXCLUDED.question_text,`)
  lines.push(`  element_type = EXCLUDED.element_type,`)
  lines.push(`  data_type = EXCLUDED.data_type,`)
  lines.push(`  display_order = EXCLUDED.display_order,`)
  lines.push(`  is_required = EXCLUDED.is_required,`)
  lines.push(`  is_active = EXCLUDED.is_active,`)
  lines.push(`  group_label = EXCLUDED.group_label,`)
  lines.push(`  subgroup_label = EXCLUDED.subgroup_label,`)
  lines.push(`  parent_element_key = EXCLUDED.parent_element_key,`)
  lines.push(`  show_when_json = EXCLUDED.show_when_json,`)
  lines.push(`  required_group_key = EXCLUDED.required_group_key,`)
  lines.push(`  help_text = EXCLUDED.help_text,`)
  lines.push(`  allow_in_person = EXCLUDED.allow_in_person,`)
  lines.push(`  list_config_json = EXCLUDED.list_config_json`)
  lines.push(`WHERE assessment_elements.assessment_instance_id IS NULL;`)
  lines.push(``)

  for (const option of element.options) {
    lines.push(`INSERT INTO assessment_options (`)
    lines.push(`  assessment_element_id,`)
    lines.push(`  assessment_definition_id,`)
    lines.push(`  option_label,`)
    lines.push(`  option_value,`)
    lines.push(`  score_value,`)
    lines.push(`  display_order`)
    lines.push(`)`)
    lines.push(`SELECT`)
    lines.push(`  e.assessment_element_id,`)
    lines.push(`  d.assessment_definition_id,`)
    lines.push(`  ${sqlString(option.label)},`)
    lines.push(`  ${sqlString(option.value)},`)
    lines.push(`  ${option.scoreValue ?? 0},`)
    lines.push(`  ${option.displayOrder}`)
    lines.push(`FROM assessment_elements e`)
    lines.push(`JOIN assessment_definitions d`)
    lines.push(`  ON d.assessment_definition_id = e.assessment_definition_id`)
    lines.push(`WHERE e.element_key = ${sqlString(element.elementKey)}`)
    lines.push(`  AND d.assessment_code = ${code}`)
    lines.push(`  AND e.assessment_instance_id IS NULL`)
    lines.push(`  AND NOT EXISTS (`)
    lines.push(`    SELECT 1`)
    lines.push(`    FROM assessment_options o`)
    lines.push(`    WHERE o.assessment_element_id = e.assessment_element_id`)
    lines.push(`      AND o.option_value = ${sqlString(option.value)}`)
    lines.push(`  );`)
    lines.push(``)
  }
}

lines.push(
  `-- Expected template counts: ${BACKGROUND_SR_ELEMENTS.length} elements, ${totalOptions} options.`
)
lines.push(
  `-- Claude verify:`
)
lines.push(
  `--   SELECT client_layout FROM assessment_definitions WHERE assessment_code = 'BACKGROUND_SR';`
)
lines.push(
  `--   SELECT count(*) FROM assessment_elements e JOIN assessment_definitions d ON d.assessment_definition_id = e.assessment_definition_id WHERE d.assessment_code = 'BACKGROUND_SR' AND e.assessment_instance_id IS NULL;`
)
lines.push(
  `--   SELECT count(*) FROM assessment_options o JOIN assessment_elements e ON e.assessment_element_id = o.assessment_element_id JOIN assessment_definitions d ON d.assessment_definition_id = e.assessment_definition_id WHERE d.assessment_code = 'BACKGROUND_SR' AND e.assessment_instance_id IS NULL;`
)
lines.push(``)

const out = resolve(process.cwd(), "db/migrations/0099_background_sr_v5.sql")
writeFileSync(out, lines.join("\n"), "utf8")
console.log(
  `Wrote ${out} (${BACKGROUND_SR_ELEMENTS.length} elements, ${totalOptions} options)`
)
