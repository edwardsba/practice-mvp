-- Round IN.2b.3: Intake section D becomes three subheading cards.
-- Inserts in_has_gp and updates section D layout fields to match
-- lib/assessments/definitions/intake.ts.
-- Updates only INTAKE template elements (assessment_instance_id IS NULL).
-- Idempotent. Claude reviews and applies; agents never run migrations.

BEGIN;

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
  'in_has_gp',
  'Do you have a GP?',
  'yes_no',
  'text',
  230,
  false,
  true,
  'Your doctors and health professionals',
  'Your GP',
  NULL,
  NULL,
  NULL,
  'Only fill this in if your GP isn''t the doctor who prescribes your medication.',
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
WHERE e.element_key = 'in_has_gp'
  AND d.assessment_code = 'INTAKE'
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
WHERE e.element_key = 'in_has_gp'
  AND d.assessment_code = 'INTAKE'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'no'
  );

UPDATE assessment_elements e
SET
  display_order = 210,
  subgroup_label = 'Medication',
  parent_element_key = NULL,
  show_when_json = NULL,
  help_text = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_medication'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  display_order = 220,
  subgroup_label = 'Medication',
  parent_element_key = 'in_medication',
  show_when_json = '{"key":"in_medication","in":["yes"]}'::jsonb,
  help_text = NULL,
  question_text = 'Who prescribes your medication?'
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_prescribers'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  display_order = 230,
  subgroup_label = 'Your GP',
  parent_element_key = NULL,
  show_when_json = NULL,
  help_text = 'Only fill this in if your GP isn''t the doctor who prescribes your medication.'
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_has_gp'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  display_order = 240,
  subgroup_label = 'Your GP',
  parent_element_key = 'in_has_gp',
  show_when_json = '{"key":"in_has_gp","in":["yes"]}'::jsonb,
  help_text = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_gp_name'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  display_order = 250,
  subgroup_label = 'Your GP',
  parent_element_key = 'in_has_gp',
  show_when_json = '{"key":"in_has_gp","in":["yes"]}'::jsonb,
  help_text = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_gp_clinic'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  display_order = 260,
  subgroup_label = 'Other health professionals',
  parent_element_key = NULL,
  show_when_json = NULL,
  help_text = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_other_professionals'
  AND e.assessment_instance_id IS NULL;

COMMIT;
