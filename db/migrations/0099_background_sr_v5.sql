-- Round BR.6: BACKGROUND_SR v5 + assessment_definitions.client_layout (CP-2, CP-3, CP-7, CP-9, CP-10, AS-6, PV-1).
-- Generated from lib/assessments/definitions/background-sr.ts by db/generate-background-sr-sql.ts.
-- Claude reviews and applies; agents never run migrations.
--
-- ADDS:
--   - Column assessment_definitions.client_layout text NOT NULL DEFAULT 'paged' (set to 'one_page' for BACKGROUND_SR).
--   - 13 template elements (assessment_instance_id IS NULL):
--       bsr_born_in_australia, bsr_country_of_birth, bsr_age_on_arrival, bsr_atsi, bsr_cultural_background_yn, bsr_cultural_background, bsr_language_other, bsr_language, bsr_religion_yn, bsr_disability_detail, bsr_access_needs_yn, bsr_married_before, bsr_other_past_relationships
--
-- DELETES (template rows only, assessment_instance_id IS NULL; existing assessment_responses stay untouched):
--   - 16 template elements and their template options:
--       sex, gender_differs, gender_identity, pronouns, cultural_background, language, partner, bsr_has_past_relationships, previous_relationships, children, bsr_raised_by, bsr_raised_by_note, parents, parents_together, bsr_has_siblings, siblings
--
-- UPDATES:
--   - Kept template elements are updated in place (ON CONFLICT element_key) so their
--     assessment_element_id UUIDs are preserved and existing test responses stay joined.

-- 1. Per-assessment client layout setting ('paged' default; 'one_page' for BACKGROUND_SR).
ALTER TABLE assessment_definitions
  ADD COLUMN IF NOT EXISTS client_layout text NOT NULL DEFAULT 'paged';

-- 2. Ensure BACKGROUND_SR definition exists and uses the one-page client layout.
INSERT INTO assessment_definitions (
  assessment_code,
  assessment_name,
  client_display_name,
  client_layout,
  assessment_type,
  scoring_enabled,
  client_completable,
  practitioner_completable,
  is_active
) VALUES (
  'BACKGROUND_SR',
  'Background questionnaire (client self-report)',
  'Background questionnaire',
  'one_page',
  'client_self_report',
  false,
  true,
  false,
  true
)
ON CONFLICT (assessment_code) DO UPDATE SET
  assessment_name = EXCLUDED.assessment_name,
  client_display_name = EXCLUDED.client_display_name,
  client_layout = EXCLUDED.client_layout,
  assessment_type = EXCLUDED.assessment_type,
  scoring_enabled = EXCLUDED.scoring_enabled,
  client_completable = EXCLUDED.client_completable,
  practitioner_completable = EXCLUDED.practitioner_completable,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

-- 3. Remove obsolete v4 template options and elements (NEVER delete assessment_responses).
DELETE FROM assessment_options o
USING assessment_elements e, assessment_definitions d
WHERE o.assessment_element_id = e.assessment_element_id
  AND e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND e.element_key IN (
    'sex',
    'gender_differs',
    'gender_identity',
    'pronouns',
    'cultural_background',
    'language',
    'partner',
    'bsr_has_past_relationships',
    'previous_relationships',
    'children',
    'bsr_raised_by',
    'bsr_raised_by_note',
    'parents',
    'parents_together',
    'bsr_has_siblings',
    'siblings'
  );

DELETE FROM assessment_elements e
USING assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND e.element_key IN (
    'sex',
    'gender_differs',
    'gender_identity',
    'pronouns',
    'cultural_background',
    'language',
    'partner',
    'bsr_has_past_relationships',
    'previous_relationships',
    'children',
    'bsr_raised_by',
    'bsr_raised_by_note',
    'parents',
    'parents_together',
    'bsr_has_siblings',
    'siblings'
  );

-- 4. Upsert all 42 v5 template elements and ensure their options exist.

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_born_in_australia',
  'Were you born in Australia?',
  'yes_no',
  'text',
  10,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_born_in_australia'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_born_in_australia'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_country_of_birth',
  'Which country were you born in?',
  'short_text',
  'text',
  20,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  'bsr_born_in_australia',
  '{"key":"bsr_born_in_australia","in":["no"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_age_on_arrival',
  'How old were you when you came to Australia?',
  'short_text',
  'text',
  30,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  'bsr_born_in_australia',
  '{"key":"bsr_born_in_australia","in":["no"]}'::jsonb,
  NULL,
  NULL,
  false,
  '{"wholeNumber":true}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_atsi',
  'Are you of Aboriginal or Torres Strait Islander origin?',
  'yes_no',
  'text',
  40,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_atsi'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_atsi'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_cultural_background_yn',
  'Do you identify with a particular cultural or ethnic background?',
  'yes_no',
  'text',
  50,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_cultural_background_yn'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_cultural_background_yn'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_cultural_background',
  'Which?',
  'short_text',
  'text',
  60,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  'bsr_cultural_background_yn',
  '{"key":"bsr_cultural_background_yn","in":["yes"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_language_other',
  'Do you speak a language other than English at home?',
  'yes_no',
  'text',
  70,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_language_other'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_language_other'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_language',
  'Which language?',
  'short_text',
  'text',
  80,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  'bsr_language_other',
  '{"key":"bsr_language_other","in":["yes"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_religion_yn',
  'Do you have a religion or spiritual practice?',
  'yes_no',
  'text',
  90,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_religion_yn'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_religion_yn'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'religion',
  'Which?',
  'short_text',
  'text',
  100,
  false,
  true,
  'Ethnicity and religion',
  NULL,
  'bsr_religion_yn',
  '{"key":"bsr_religion_yn","in":["yes"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'disability',
  'Do you have a disability?',
  'yes_no',
  'text',
  110,
  false,
  true,
  'Disability',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'disability'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'disability'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_disability_detail',
  'Please describe',
  'short_text',
  'text',
  120,
  false,
  true,
  'Disability',
  NULL,
  'disability',
  '{"key":"disability","in":["yes"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_access_needs_yn',
  'Is there anything that would make it easier for you to attend?',
  'yes_no',
  'text',
  130,
  false,
  true,
  'Disability',
  NULL,
  NULL,
  NULL,
  NULL,
  'For example wheelchair access, an interpreter, or written notes.',
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_access_needs_yn'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_access_needs_yn'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'access_needs',
  'What would help?',
  'short_text',
  'text',
  140,
  false,
  true,
  'Disability',
  NULL,
  'bsr_access_needs_yn',
  '{"key":"bsr_access_needs_yn","in":["yes"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'education_level',
  'What is the highest level of education you have completed?',
  'radio',
  'text',
  150,
  false,
  true,
  'Education',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Did not complete secondary',
  'Did not complete secondary',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'education_level'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Did not complete secondary'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Secondary',
  'Secondary',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'education_level'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Secondary'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Trade apprenticeship',
  'Trade apprenticeship',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'education_level'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Trade apprenticeship'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Certificate / diploma',
  'Certificate / diploma',
  0,
  4
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'education_level'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Certificate / diploma'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Bachelor degree',
  'Bachelor degree',
  0,
  5
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'education_level'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Bachelor degree'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Postgraduate',
  'Postgraduate',
  0,
  6
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'education_level'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Postgraduate'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Other',
  'Other',
  0,
  7
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'education_level'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Other'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'field_of_study',
  'In what field or trade?',
  'short_text',
  'text',
  160,
  false,
  true,
  'Education',
  NULL,
  'education_level',
  '{"key":"education_level","in":["Trade apprenticeship","Certificate / diploma","Bachelor degree","Postgraduate"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'currently_studying',
  'Are you studying at the moment?',
  'yes_no',
  'text',
  170,
  false,
  true,
  'Education',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'currently_studying'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'currently_studying'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'studying_detail',
  'What are you studying?',
  'short_text',
  'text',
  180,
  false,
  true,
  'Education',
  NULL,
  'currently_studying',
  '{"key":"currently_studying","in":["yes"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'study_interrupted',
  'Was your schooling or study ever interrupted?',
  'yes_no',
  'text',
  190,
  false,
  true,
  'Education',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'study_interrupted'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'study_interrupted'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'work_status',
  'Which best describes your work at the moment?',
  'radio',
  'text',
  200,
  false,
  true,
  'Occupation and finance',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Full-time',
  'full_time',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'full_time'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Part-time',
  'part_time',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'part_time'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Casual',
  'casual',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'casual'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Self-employed',
  'self_employed',
  0,
  4
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'self_employed'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Unemployed',
  'unemployed',
  0,
  5
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'unemployed'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Student',
  'student',
  0,
  6
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'student'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Retired',
  'retired',
  0,
  7
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'retired'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Home duties or carer',
  'home_duties_or_carer',
  0,
  8
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'home_duties_or_carer'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Unable to work',
  'unable_to_work',
  0,
  9
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'unable_to_work'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Other',
  'other',
  0,
  10
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'work_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'other'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'job_role',
  'What is your occupation?',
  'short_text',
  'text',
  210,
  false,
  true,
  'Occupation and finance',
  NULL,
  'work_status',
  '{"key":"work_status","in":["full_time","part_time","casual","self_employed"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'recent_job',
  'What was your most recent job?',
  'short_text',
  'text',
  220,
  false,
  true,
  'Occupation and finance',
  NULL,
  'work_status',
  '{"key":"work_status","in":["unemployed","unable_to_work"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'work_other',
  'Please describe',
  'short_text',
  'text',
  230,
  false,
  true,
  'Occupation and finance',
  NULL,
  'work_status',
  '{"key":"work_status","in":["other"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hard_to_afford',
  'Do you have trouble affording everyday things, like food, medicine, transport or bills?',
  'yes_no',
  'text',
  240,
  false,
  true,
  'Occupation and finance',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hard_to_afford'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hard_to_afford'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'relationship_status',
  'What is your relationship status?',
  'radio',
  'text',
  250,
  false,
  true,
  'Relationships',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Single',
  'single',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'single'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Dating',
  'dating',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'dating'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'In a relationship (not living together)',
  'in_relationship_not_living_together',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'in_relationship_not_living_together'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Engaged',
  'engaged',
  0,
  4
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'engaged'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'De facto',
  'defacto',
  0,
  5
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'defacto'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Married',
  'married',
  0,
  6
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'married'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Separated',
  'separated',
  0,
  7
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'separated'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Divorced',
  'divorced',
  0,
  8
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'divorced'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Widowed',
  'widowed',
  0,
  9
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'widowed'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Other',
  'other',
  0,
  10
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'relationship_status'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'other'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_married_before',
  'Have you been married before?',
  'yes_no',
  'text',
  260,
  false,
  true,
  'Relationships',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_married_before'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_married_before'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_other_past_relationships',
  'Have you had any other significant past relationships?',
  'yes_no',
  'text',
  270,
  false,
  true,
  'Relationships',
  NULL,
  NULL,
  NULL,
  NULL,
  'Only those that mattered to you, such as a de facto or other long-term partner. You don''t need to list every relationship.',
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_other_past_relationships'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_other_past_relationships'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_has_children',
  'Do you have any children?',
  'yes_no',
  'text',
  280,
  false,
  true,
  'Relationships',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_has_children'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_has_children'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'lives_with',
  'Who lives with you?',
  'checkbox',
  'text',
  290,
  false,
  true,
  'Living situation',
  NULL,
  NULL,
  NULL,
  NULL,
  'Tick all that apply.',
  false,
  '{"exclusiveValues":["alone"]}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'A partner',
  'partner',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'partner'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Children',
  'children',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'children'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Parents',
  'parents',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'parents'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Brothers or sisters',
  'siblings',
  0,
  4
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'siblings'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Other family',
  'other_family',
  0,
  5
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'other_family'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Flatmates or friends',
  'flatmates_friends',
  0,
  6
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'flatmates_friends'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Someone else',
  'someone_else',
  0,
  7
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'someone_else'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'I live alone',
  'alone',
  0,
  8
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'lives_with'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'alone'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'housing_type',
  'What type of home do you live in?',
  'radio',
  'text',
  300,
  false,
  true,
  'Living situation',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Own home',
  'Own home',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_type'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Own home'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Private rental',
  'Private rental',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_type'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Private rental'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Social or community housing',
  'Social or community housing',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_type'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Social or community housing'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Parent''s home',
  'Parent''s home',
  0,
  4
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_type'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Parent''s home'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Shared housing',
  'Shared housing',
  0,
  5
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_type'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Shared housing'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Temporary housing',
  'Temporary housing',
  0,
  6
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_type'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Temporary housing'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Other',
  'Other',
  0,
  7
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_type'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Other'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'housing_security',
  'How secure is your housing?',
  'radio',
  'text',
  310,
  false,
  true,
  'Living situation',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Stable',
  'Stable',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_security'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Stable'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Some concern',
  'Some concern',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_security'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Some concern'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Unstable',
  'Unstable',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'housing_security'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'Unstable'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hist_physical',
  'Have you had problems with your physical health?',
  'yes_no',
  'text',
  320,
  false,
  true,
  'Your history',
  NULL,
  NULL,
  NULL,
  NULL,
  'Nothing here is required. You can talk about anything in person instead.',
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_physical'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_physical'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hist_physical_list',
  'What was it, and roughly when did it start?',
  'history_list',
  'text',
  330,
  false,
  true,
  'Your history',
  NULL,
  'hist_physical',
  '{"key":"hist_physical","in":["yes"]}'::jsonb,
  NULL,
  'A few words is fine, and roughly when.',
  false,
  '{"addButtonLabel":"+ Add another","itemNoun":"Entry","labels":{"what":"What was it?","when":"Roughly when did it start?"}}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hist_substance',
  'Have you had an issue with alcohol or other drugs?',
  'yes_no',
  'text',
  340,
  false,
  true,
  'Your history',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_substance'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_substance'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hist_mental',
  'Have you had problems with your mental health?',
  'yes_no',
  'text',
  350,
  false,
  true,
  'Your history',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_mental'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_mental'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hist_mental_list',
  'What was it, and roughly when did it start?',
  'history_list',
  'text',
  360,
  false,
  true,
  'Your history',
  NULL,
  'hist_mental',
  '{"key":"hist_mental","in":["yes"]}'::jsonb,
  NULL,
  'A few words is fine, and roughly when.',
  false,
  '{"addButtonLabel":"+ Add another","itemNoun":"Entry","labels":{"what":"What was it?","when":"Roughly when did it start?"}}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hist_selfharm',
  'Have you ever harmed yourself?',
  'yes_no',
  'text',
  370,
  false,
  true,
  'Your history',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_selfharm'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_selfharm'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'hist_trauma',
  'Have you been through events you found traumatic?',
  'yes_no',
  'text',
  380,
  false,
  true,
  'Your history',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_trauma'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'hist_trauma'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_fam_physical',
  'Has anyone in your family had problems with their physical health?',
  'radio',
  'text',
  390,
  false,
  true,
  'Family history',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_fam_physical'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_fam_physical'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Not sure',
  'not_sure',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_fam_physical'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'not_sure'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'fam_substance',
  'Has anyone in your family had an issue with alcohol or other drugs?',
  'radio',
  'text',
  400,
  false,
  true,
  'Family history',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'fam_substance'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'fam_substance'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Not sure',
  'not_sure',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'fam_substance'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'not_sure'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'fam_mental',
  'Has anyone in your family had problems with their mental health?',
  'radio',
  'text',
  410,
  false,
  true,
  'Family history',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'fam_mental'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'fam_mental'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Not sure',
  'not_sure',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'fam_mental'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'not_sure'
  );

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'bsr_fam_other_events',
  'Have there been any other significant events in your family?',
  'radio',
  'text',
  420,
  false,
  true,
  'Family history',
  NULL,
  NULL,
  NULL,
  NULL,
  'For example a serious illness, a death, a separation, or someone harming themselves.',
  true,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'BACKGROUND_SR'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Yes',
  'yes',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_fam_other_events'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'yes'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'No',
  'no',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_fam_other_events'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

INSERT INTO assessment_options (
  assessment_element_id,
  assessment_definition_id,
  option_label,
  option_value,
  score_value,
  display_order
)
SELECT
  e.assessment_element_id,
  d.assessment_definition_id,
  'Not sure',
  'not_sure',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'bsr_fam_other_events'
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'not_sure'
  );

-- Expected template counts: 42 elements, 93 options.
-- Claude verify:
--   SELECT client_layout FROM assessment_definitions WHERE assessment_code = 'BACKGROUND_SR';
--   SELECT count(*) FROM assessment_elements e JOIN assessment_definitions d ON d.assessment_definition_id = e.assessment_definition_id WHERE d.assessment_code = 'BACKGROUND_SR' AND e.assessment_instance_id IS NULL;
--   SELECT count(*) FROM assessment_options o JOIN assessment_elements e ON e.assessment_element_id = o.assessment_element_id JOIN assessment_definitions d ON d.assessment_definition_id = e.assessment_definition_id WHERE d.assessment_code = 'BACKGROUND_SR' AND e.assessment_instance_id IS NULL;
