/**
 * Offline generator: writes db/migrations/0110_intake_funding_cards.sql
 * Never connects to the database.
 *
 * Run: npx tsx db/generate-intake-funding-cards-sql.ts
 */

import { writeFileSync } from "node:fs"
import { resolve } from "node:path"

import {
  INTAKE_ASSESSMENT_CODE,
  INTAKE_ELEMENTS,
} from "../lib/assessments/definitions/intake"

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

function sqlNullableString(value: string | null | undefined): string {
  return value == null ? "NULL" : sqlString(value)
}

function sqlListConfig(config: unknown): string {
  if (config == null) return "NULL"
  return `${sqlString(JSON.stringify(config))}::jsonb`
}

const lines: string[] = []
lines.push(`-- Round IN.2a: Intake funding cards, list start, and template layout fields.`)
lines.push(`-- Updates only INTAKE template elements (assessment_instance_id IS NULL).`)
lines.push(`-- Idempotent. Claude reviews and applies; agents never run migrations.`)
lines.push(`-- Generated from lib/assessments/definitions/intake.ts by db/generate-intake-funding-cards-sql.ts.`)
lines.push(``)
lines.push(`BEGIN;`)
lines.push(``)

for (const element of INTAKE_ELEMENTS) {
  lines.push(`UPDATE assessment_elements e`)
  lines.push(`SET`)
  lines.push(`  subgroup_label = ${sqlNullableString(element.subgroupLabel)},`)
  lines.push(`  parent_element_key = ${sqlNullableString(element.parentElementKey)},`)
  lines.push(`  list_config_json = ${sqlListConfig(element.listConfig ?? null)}`)
  lines.push(`FROM assessment_definitions d`)
  lines.push(`WHERE e.assessment_definition_id = d.assessment_definition_id`)
  lines.push(`  AND d.assessment_code = ${sqlString(INTAKE_ASSESSMENT_CODE)}`)
  lines.push(`  AND e.element_key = ${sqlString(element.elementKey)}`)
  lines.push(`  AND e.assessment_instance_id IS NULL;`)
  lines.push(``)
}

lines.push(`COMMIT;`)
lines.push(``)

const outPath = resolve(
  process.cwd(),
  "db/migrations/0110_intake_funding_cards.sql"
)
writeFileSync(outPath, lines.join("\n"), "utf8")
console.log(`Wrote ${outPath} (${INTAKE_ELEMENTS.length} elements, offline).`)
