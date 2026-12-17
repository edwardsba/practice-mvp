/**
 * Offline generator: writes db/migrations/0109_intake_form.sql
 * Never connects to the database.
 *
 * Run: npx tsx db/generate-intake-sql.ts
 */

import { writeFileSync } from "node:fs"
import { resolve } from "node:path"

import {
  INTAKE_ASSESSMENT_CODE,
  INTAKE_CLIENT_FACING_NAME,
  INTAKE_CLIENT_LAYOUT,
  INTAKE_ELEMENTS,
  INTAKE_FORMAL_NAME,
  INTAKE_INSTRUCTIONS,
  INTAKE_NICKNAME,
} from "../lib/assessments/definitions/intake"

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

const code = sqlString(INTAKE_ASSESSMENT_CODE)
const lines: string[] = []

lines.push(`-- Round IN.2: Intake client form, private health claim type, and NDIS plan management.`)
lines.push(`-- Adds only. Idempotent where practical. Claude reviews and applies;`)
lines.push(`-- agents never run migrations.`)
lines.push(`-- Generated from lib/assessments/definitions/intake.ts by db/generate-intake-sql.ts.`)
lines.push(``)
lines.push(`BEGIN;`)
lines.push(``)
lines.push(`INSERT INTO assessment_definitions (`)
lines.push(`  assessment_code,`)
lines.push(`  client_layout,`)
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
lines.push(`  ${sqlString(INTAKE_CLIENT_LAYOUT)},`)
lines.push(`  'client_form',`)
lines.push(`  ${sqlString(INTAKE_FORMAL_NAME)},`)
lines.push(`  ${sqlString(INTAKE_NICKNAME)},`)
lines.push(`  ${sqlString(INTAKE_CLIENT_FACING_NAME)},`)
lines.push(`  ${sqlString(INTAKE_INSTRUCTIONS)},`)
lines.push(`  false,`)
lines.push(`  true,`)
lines.push(`  false,`)
lines.push(`  true`)
lines.push(`)`)
lines.push(`ON CONFLICT (assessment_code) DO UPDATE SET`)
lines.push(`  client_layout = EXCLUDED.client_layout,`)
lines.push(`  template = EXCLUDED.template,`)
lines.push(`  formal_name = EXCLUDED.formal_name,`)
lines.push(`  nickname = EXCLUDED.nickname,`)
lines.push(`  client_facing_name = EXCLUDED.client_facing_name,`)
lines.push(`  instructions = EXCLUDED.instructions,`)
lines.push(`  scoring_enabled = EXCLUDED.scoring_enabled,`)
lines.push(`  client_completable = EXCLUDED.client_completable,`)
lines.push(`  practitioner_completable = EXCLUDED.practitioner_completable,`)
lines.push(`  is_active = EXCLUDED.is_active,`)
lines.push(`  updated_at = NOW();`)
lines.push(``)

for (const element of INTAKE_ELEMENTS) {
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
  lines.push(`  ${element.isActive === false ? "false" : "true"},`)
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
    lines.push(`  AND NOT EXISTS (`)
    lines.push(`    SELECT 1`)
    lines.push(`    FROM assessment_options o`)
    lines.push(`    WHERE o.assessment_element_id = e.assessment_element_id`)
    lines.push(`      AND o.option_value = ${sqlString(option.value)}`)
    lines.push(`  );`)
    lines.push(``)
  }
}

lines.push(`INSERT INTO claim_types (practice_id, claim_type_name, code, is_active)`)
lines.push(`SELECT DISTINCT ct.practice_id, 'Private health insurance', 'insurer', true`)
lines.push(`FROM claim_types ct`)
lines.push(`WHERE ct.code = 'medicare'`)
lines.push(`  AND NOT EXISTS (`)
lines.push(`    SELECT 1`)
lines.push(`    FROM claim_types existing`)
lines.push(`    WHERE existing.practice_id = ct.practice_id`)
lines.push(`      AND existing.claim_type_name = 'Private health insurance'`)
lines.push(`  );`)
lines.push(``)
lines.push(`ALTER TABLE claims`)
lines.push(`  ADD COLUMN IF NOT EXISTS plan_management text;`)
lines.push(``)
lines.push(`DO $$`)
lines.push(`BEGIN`)
lines.push(`  IF NOT EXISTS (`)
lines.push(`    SELECT 1 FROM pg_constraint WHERE conname = 'claims_plan_management_check'`)
lines.push(`  ) THEN`)
lines.push(`    ALTER TABLE claims`)
lines.push(`      ADD CONSTRAINT claims_plan_management_check`)
lines.push(`      CHECK (`)
lines.push(`        plan_management IS NULL`)
lines.push(`        OR plan_management IN ('plan_managed', 'self_managed')`)
lines.push(`      );`)
lines.push(`  END IF;`)
lines.push(`END $$;`)
lines.push(``)
lines.push(`COMMIT;`)
lines.push(``)

const outPath = resolve(process.cwd(), "db/migrations/0109_intake_form.sql")
writeFileSync(outPath, lines.join("\n"), "utf8")
console.log(
  `Wrote ${outPath} (${INTAKE_ELEMENTS.length} elements, offline — no DB connection).`
)
