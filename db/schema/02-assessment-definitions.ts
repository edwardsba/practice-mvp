import { pgTable, uuid, text, boolean, integer, timestamp, jsonb } from 'drizzle-orm/pg-core'

export const assessmentDefinitions = pgTable('assessment_definitions', {
  assessmentDefinitionId: uuid('assessment_definition_id').primaryKey().defaultRandom(),
  assessmentCode: text('assessment_code').notNull().unique(),
  // Legacy: not read since TB.1; dropped in a later clean-up.
  assessmentName: text('assessment_name').notNull(),
  // Legacy: not read since TB.1; dropped in a later clean-up.
  clientDisplayName: text('client_display_name'),
  clientLayout: text('client_layout').notNull().default('paged'),
  // Legacy: not read since TB.1; dropped in a later clean-up.
  clientIntro: text('client_intro'),
  // Legacy: not read since TB.1; dropped in a later clean-up.
  assessmentType: text('assessment_type').notNull().default('psychometric_assessment'),
  // AT-1: questionnaire | practitioner_assessment | client_form | imported
  template: text('template').notNull(),
  // AT-2: three names
  formalName: text('formal_name').notNull(),
  nickname: text('nickname').notNull().unique(),
  clientFacingName: text('client_facing_name'),
  // AT-5: optional instructions shown under the header
  instructions: text('instructions'),
  description: text('description'),
  scoringEnabled: boolean('scoring_enabled').notNull().default(true),
  clientCompletable: boolean('client_completable').notNull().default(true),
  practitionerCompletable: boolean('practitioner_completable').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * Shared assessment form elements.
 *
 * element_type allowed values:
 * - radio: pick one from options (existing).
 * - yes_no: pick one of two options, Yes / No. Stored exactly like radio, with
 *   option rows `yes` and `no`.
 * - checkbox: tick all that apply; options in assessment_options.
 * - tick: a single tick box; its answer is the value `ticked`.
 * - text_list: a growing list of short text entries. One empty box shows; a new
 *   one appears as you type; blanks are ignored.
 * - long_text: one large text box.
 * - short_text: one short text box.
 * - date: a date (YYYY-MM-DD).
 * - person_list: repeating people (JSON strings in response rows); fields in list_config_json.
 * - history_list: repeating what/when entries (JSON strings); add label in list_config_json.
 * - note: display-only muted paragraph (question_text); no answer stored.
 *
 * For new types (everything except existing radio instruments that use integer
 * scores), data_type is `text`.
 *
 * parent_element_key: the element this one sits under, for indenting and
 * visibility. Null = top level. An element is visible only when its parent
 * (if any) is visible AND its show_when holds.
 * show_when_json: when this element is shown. Shapes:
 *   {"key": "<element_key>", "in": ["<value>", ...]}
 *   {"key": "<person_list_key>", "list": {"any"|"none": {"passedAway": true}}}
 *   Null = always shown (subject to its parent).
 * required_group_key: elements with the same key form an "at least one" group.
 * help_text: optional short guidance under a question.
 * allow_in_person: on yes_no / radio / checkbox, append "I'd rather talk about it in person".
 * list_config_json: person_list / history_list field config (add label, fields, choices,
 *   allowAdd, presetEntries); checkbox may use exclusiveValues; any element may use
 *   prefill / person_list seedEntry for CP-11 helpful pre-fills on client forms.
 */
export const assessmentElements = pgTable('assessment_elements', {
  assessmentElementId: uuid('assessment_element_id').primaryKey().defaultRandom(),
  assessmentDefinitionId: uuid('assessment_definition_id').notNull().references(() => assessmentDefinitions.assessmentDefinitionId),
  assessmentInstanceId: uuid('assessment_instance_id'),
  elementKey: text('element_key').notNull().unique(),
  questionText: text('question_text').notNull(),
  elementType: text('element_type').notNull().default('radio'),
  dataType: text('data_type').notNull().default('integer'),
  displayOrder: integer('display_order').notNull(),
  isRequired: boolean('is_required').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  groupLabel: text('group_label'), // e.g. "Presentation", "Mental Function", "Discernment"
  subgroupLabel: text('subgroup_label'), // e.g. "Perceptions", "Thoughts", "Cognitions" — null if the assessment has no secondary grouping
  domainCode: text('domain_code'), // e.g. 'depression', 'anxiety', 'psychosis' — used by battery_trigger_rules to evaluate Level 1 XC domain flags. Null for non-diagnostic-battery assessments.
  isUrgentFlag: boolean('is_urgent_flag').notNull().default(false), // true only for the SI item (Level 1 XC #11) — drives the highlighted row in the Diagnostic Assessment Report
  parentElementKey: text('parent_element_key'),
  showWhenJson: jsonb('show_when_json').$type<{
    key: string
    in?: string[]
    list?: { any?: Record<string, unknown>; none?: Record<string, unknown> }
  } | null>(),
  requiredGroupKey: text('required_group_key'),
  helpText: text('help_text'),
  allowInPerson: boolean('allow_in_person').notNull().default(false),
  listConfigJson: jsonb('list_config_json'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const assessmentOptions = pgTable('assessment_options', {
  assessmentOptionId: uuid('assessment_option_id').primaryKey().defaultRandom(),
  assessmentElementId: uuid('assessment_element_id').notNull().references(() => assessmentElements.assessmentElementId),
  assessmentDefinitionId: uuid('assessment_definition_id').notNull().references(() => assessmentDefinitions.assessmentDefinitionId),
  optionLabel: text('option_label').notNull(),
  optionValue: text('option_value').notNull(),
  scoreValue: integer('score_value').notNull(),
  displayOrder: integer('display_order').notNull(),
  isDefaultSelection: boolean('is_default_selection').notNull().default(false),
  isReportingBaseline: boolean('is_reporting_baseline').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
