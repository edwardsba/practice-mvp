-- Round IN.2: Intake client form, private health claim type, and NDIS plan management.
-- Adds only. Idempotent where practical. Claude reviews and applies;
-- agents never run migrations.
-- Generated from lib/assessments/definitions/intake.ts by db/generate-intake-sql.ts.

BEGIN;

INSERT INTO assessment_definitions (
  assessment_code,
  client_layout,
  template,
  formal_name,
  nickname,
  client_facing_name,
  instructions,
  scoring_enabled,
  client_completable,
  practitioner_completable,
  is_active
) VALUES (
  'INTAKE',
  'one_page',
  'client_form',
  'Intake form',
  'Intake',
  'Your details',
  'Your details help me look after you and arrange payment. The client agreement on the next page explains how they''re kept and used.',
  false,
  true,
  false,
  true
)
ON CONFLICT (assessment_code) DO UPDATE SET
  client_layout = EXCLUDED.client_layout,
  template = EXCLUDED.template,
  formal_name = EXCLUDED.formal_name,
  nickname = EXCLUDED.nickname,
  client_facing_name = EXCLUDED.client_facing_name,
  instructions = EXCLUDED.instructions,
  scoring_enabled = EXCLUDED.scoring_enabled,
  client_completable = EXCLUDED.client_completable,
  practitioner_completable = EXCLUDED.practitioner_completable,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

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
  'in_first_name',
  'First name',
  'short_text',
  'text',
  10,
  true,
  true,
  'About you',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_last_name',
  'Last name',
  'short_text',
  'text',
  20,
  true,
  true,
  'About you',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_preferred_name',
  'Preferred name',
  'short_text',
  'text',
  30,
  false,
  true,
  'About you',
  NULL,
  NULL,
  NULL,
  NULL,
  'What would you like to be called?',
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_date_of_birth',
  'Date of birth',
  'date',
  'text',
  40,
  true,
  true,
  'About you',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_phone',
  'Mobile phone',
  'short_text',
  'text',
  50,
  false,
  true,
  'About you',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_email',
  'Email',
  'short_text',
  'text',
  60,
  false,
  true,
  'About you',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_address',
  'Address',
  'short_text',
  'text',
  70,
  false,
  true,
  'About you',
  NULL,
  NULL,
  NULL,
  NULL,
  'Street, suburb, state and postcode',
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_reminders',
  'Can I send you appointment reminders?',
  'yes_no',
  'text',
  80,
  false,
  true,
  'About you',
  'Contact preferences',
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
WHERE e.element_key = 'in_reminders'
  AND d.assessment_code = 'INTAKE'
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
WHERE e.element_key = 'in_reminders'
  AND d.assessment_code = 'INTAKE'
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
  'in_pre_session',
  'Can I send you short questionnaires before sessions?',
  'yes_no',
  'text',
  90,
  false,
  true,
  'About you',
  'Contact preferences',
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
WHERE e.element_key = 'in_pre_session'
  AND d.assessment_code = 'INTAKE'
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
WHERE e.element_key = 'in_pre_session'
  AND d.assessment_code = 'INTAKE'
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
  'in_funding',
  'How will your sessions be paid for?',
  'checkbox',
  'text',
  100,
  false,
  true,
  'Funding',
  NULL,
  NULL,
  NULL,
  NULL,
  'Tick all that apply.',
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'Medicare, with a referral from my GP',
  'medicare',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'in_funding'
  AND d.assessment_code = 'INTAKE'
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'medicare'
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
  'NDIS',
  'ndis',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'in_funding'
  AND d.assessment_code = 'INTAKE'
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'ndis'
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
  'WorkCover or another insurance claim',
  'insurance_claim',
  0,
  3
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'in_funding'
  AND d.assessment_code = 'INTAKE'
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'insurance_claim'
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
  'Private health insurance',
  'private_health',
  0,
  4
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'in_funding'
  AND d.assessment_code = 'INTAKE'
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'private_health'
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
  'I''ll pay myself',
  'self',
  0,
  5
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'in_funding'
  AND d.assessment_code = 'INTAKE'
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'self'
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
  'in_medicare_number',
  'Medicare card number',
  'short_text',
  'text',
  110,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["medicare"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_medicare_irn',
  'IRN',
  'short_text',
  'text',
  120,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["medicare"]}'::jsonb,
  NULL,
  'Your IRN is the number beside your name on your card.',
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_medicare_expiry',
  'Expiry (MM/YYYY)',
  'short_text',
  'text',
  130,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["medicare"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_ndis_number',
  'NDIS number',
  'short_text',
  'text',
  140,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["ndis"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_ndis_managed',
  'How is your plan managed?',
  'radio',
  'text',
  150,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["ndis"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'By a plan manager',
  'plan_manager',
  0,
  1
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'in_ndis_managed'
  AND d.assessment_code = 'INTAKE'
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'plan_manager'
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
  'I manage it myself',
  'self_managed',
  0,
  2
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE e.element_key = 'in_ndis_managed'
  AND d.assessment_code = 'INTAKE'
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'self_managed'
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
  'in_plan_manager',
  'Plan manager''s name',
  'short_text',
  'text',
  160,
  false,
  true,
  'Funding',
  NULL,
  'in_ndis_managed',
  '{"key":"in_ndis_managed","in":["plan_manager"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_claim_insurer',
  'Insurer''s name',
  'short_text',
  'text',
  170,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["insurance_claim"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_claim_number',
  'Claim or account number',
  'short_text',
  'text',
  180,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["insurance_claim"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_health_fund',
  'Health fund''s name',
  'short_text',
  'text',
  190,
  false,
  true,
  'Funding',
  NULL,
  'in_funding',
  '{"key":"in_funding","in":["private_health"]}'::jsonb,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_emergency_contacts',
  'Who should I contact in an emergency?',
  'person_list',
  'text',
  200,
  false,
  true,
  'Emergency contacts',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  '{"addButtonLabel":"+ Add a contact","itemNoun":"Contact","fields":["firstName","role","phone"],"labels":{"firstName":"Name","role":"Relationship to you","phone":"Phone"}}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_gp_name',
  'Your GP''s name',
  'short_text',
  'text',
  210,
  false,
  true,
  'Your doctors and health professionals',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_gp_clinic',
  'GP clinic and suburb',
  'short_text',
  'text',
  220,
  false,
  true,
  'Your doctors and health professionals',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_medication',
  'Are you currently taking any medication?',
  'yes_no',
  'text',
  230,
  false,
  true,
  'Your doctors and health professionals',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
WHERE e.element_key = 'in_medication'
  AND d.assessment_code = 'INTAKE'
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
WHERE e.element_key = 'in_medication'
  AND d.assessment_code = 'INTAKE'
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
  'in_prescribers',
  'Who prescribes or supervises it?',
  'person_list',
  'text',
  240,
  false,
  true,
  'Your doctors and health professionals',
  NULL,
  'in_medication',
  '{"key":"in_medication","in":["yes"]}'::jsonb,
  NULL,
  NULL,
  false,
  '{"addButtonLabel":"+ Add another","itemNoun":"Person","fields":["firstName","role","organisation"],"labels":{"firstName":"Name","role":"Role (for example psychiatrist or GP)","organisation":"Clinic"}}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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
  'in_other_professionals',
  'Are any other health professionals involved in your care?',
  'person_list',
  'text',
  250,
  false,
  true,
  'Your doctors and health professionals',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  '{"addButtonLabel":"+ Add a professional","itemNoun":"Professional","fields":["firstName","role","organisation"],"labels":{"firstName":"Name","role":"Role (for example psychiatrist or GP)","organisation":"Clinic"}}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'INTAKE'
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

INSERT INTO claim_types (practice_id, claim_type_name, code, is_active)
SELECT DISTINCT ct.practice_id, 'Private health insurance', 'insurer', true
FROM claim_types ct
WHERE ct.code = 'medicare'
  AND NOT EXISTS (
    SELECT 1
    FROM claim_types existing
    WHERE existing.practice_id = ct.practice_id
      AND existing.claim_type_name = 'Private health insurance'
  );

ALTER TABLE claims
  ADD COLUMN IF NOT EXISTS plan_management text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'claims_plan_management_check'
  ) THEN
    ALTER TABLE claims
      ADD CONSTRAINT claims_plan_management_check
      CHECK (
        plan_management IS NULL
        OR plan_management IN ('plan_managed', 'self_managed')
      );
  END IF;
END $$;

COMMIT;
