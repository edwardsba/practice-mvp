-- Round IN.2b.12: Intake professionals ask for first and last names separately.
-- Retires in_gp_name; adds in_gp_first_name / in_gp_last_name; updates person_list
-- configs for in_prescribers and in_other_professionals.
-- Updates only INTAKE template elements (assessment_instance_id IS NULL).
-- Idempotent. Claude reviews and applies; agents never run migrations.

BEGIN;

-- Retire the single GP name field (keep for AT-23 retired answers).
UPDATE assessment_elements e
SET
  is_active = false,
  display_order = 240,
  updated_at = NOW()
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_gp_name'
  AND e.assessment_instance_id IS NULL
  AND e.is_active IS DISTINCT FROM false;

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
  'in_gp_first_name',
  'GP''s first name',
  'short_text',
  'text',
  250,
  false,
  true,
  'Your doctors and health professionals',
  'Your GP',
  'in_has_gp',
  '{"key":"in_has_gp","in":["yes"]}'::jsonb,
  NULL,
  'If you know it',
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
  'in_gp_last_name',
  'GP''s last name',
  'short_text',
  'text',
  260,
  false,
  true,
  'Your doctors and health professionals',
  'Your GP',
  'in_has_gp',
  '{"key":"in_has_gp","in":["yes"]}'::jsonb,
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

UPDATE assessment_elements e
SET
  display_order = 270,
  updated_at = NOW()
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_gp_clinic'
  AND e.assessment_instance_id IS NULL
  AND e.display_order IS DISTINCT FROM 270;

UPDATE assessment_elements e
SET
  display_order = 280,
  list_config_json = '{
    "addButtonLabel": "+ Add a professional",
    "startEmpty": true,
    "itemNoun": "Professional",
    "fields": ["firstName", "lastName", "role", "organisation"],
    "requiredForAdd": ["lastName"],
    "labels": {
      "firstName": "First name",
      "lastName": "Last name",
      "role": "Profession",
      "organisation": "Clinic or practice"
    },
    "helps": {
      "firstName": "If you know it"
    }
  }'::jsonb,
  updated_at = NOW()
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_other_professionals'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  list_config_json = '{
    "addButtonLabel": "+ Add another",
    "startEmpty": true,
    "itemNoun": "Person",
    "fields": ["firstName", "lastName", "role", "organisation"],
    "requiredForAdd": ["lastName"],
    "labels": {
      "firstName": "First name",
      "lastName": "Last name",
      "role": "Profession",
      "organisation": "Clinic or practice"
    },
    "helps": {
      "firstName": "If you know it"
    }
  }'::jsonb,
  updated_at = NOW()
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_prescribers'
  AND e.assessment_instance_id IS NULL;

COMMIT;
