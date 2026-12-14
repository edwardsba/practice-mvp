-- Round IN.2a: Intake funding cards, list start, and template layout fields.
-- Updates only INTAKE template elements (assessment_instance_id IS NULL).
-- Idempotent. Claude reviews and applies; agents never run migrations.
-- Generated from lib/assessments/definitions/intake.ts by db/generate-intake-funding-cards-sql.ts.

BEGIN;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_first_name'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_last_name'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_preferred_name'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_date_of_birth'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_phone'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_email'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_address'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Contact preferences',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_reminders'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Contact preferences',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_pre_session'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_funding'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Medicare',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_medicare_number'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Medicare',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_medicare_irn'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Medicare',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_medicare_expiry'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'NDIS',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_ndis_number'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'NDIS',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_ndis_managed'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'NDIS',
  parent_element_key = 'in_ndis_managed',
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_plan_manager'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Insurance claim',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_claim_insurer'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Insurance claim',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_claim_number'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Private health insurance',
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_health_fund'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = '{"addButtonLabel":"+ Add a contact","startEmpty":true,"itemNoun":"Contact","fields":["firstName","role","phone"],"labels":{"firstName":"Name","role":"Relationship to you","phone":"Phone"}}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_emergency_contacts'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_gp_name'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_gp_clinic'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_medication'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = 'in_medication',
  list_config_json = '{"addButtonLabel":"+ Add another","startEmpty":true,"itemNoun":"Person","fields":["firstName","role","organisation"],"labels":{"firstName":"Name","role":"Role (for example psychiatrist or GP)","organisation":"Clinic"}}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_prescribers'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = NULL,
  parent_element_key = NULL,
  list_config_json = '{"addButtonLabel":"+ Add a professional","startEmpty":true,"itemNoun":"Professional","fields":["firstName","role","organisation"],"labels":{"firstName":"Name","role":"Role (for example psychiatrist or GP)","organisation":"Clinic"}}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_other_professionals'
  AND e.assessment_instance_id IS NULL;

COMMIT;
