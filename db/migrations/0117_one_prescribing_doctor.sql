-- Round MD.1: one prescribing doctor.
-- Part 1 converts client_backgrounds.medication_json to add supervisingProfessionalId
-- and leaves supervisingProfessionalIds in place (Preview and Production share one
-- database; main still reads the old key until this merges).
-- Part 2 sets in_prescribers list_config_json to match lib/assessments/definitions/intake.ts.
-- Stops with an error, changing nothing, if any saved record holds more than one id.
-- Safe to run twice. Claude reviews and applies; agents never run migrations.

BEGIN;

DO $$
DECLARE
  too_many integer;
BEGIN
  SELECT count(*) INTO too_many
  FROM client_backgrounds
  WHERE medication_json IS NOT NULL
    AND jsonb_typeof(medication_json -> 'supervisingProfessionalIds') = 'array'
    AND jsonb_array_length(medication_json -> 'supervisingProfessionalIds') > 1;

  IF too_many > 0 THEN
    RAISE EXCEPTION
      'MD.1 migration 0117 stopped: % medication record(s) hold more than one prescribing doctor. Nothing was changed.',
      too_many;
  END IF;
END $$;

UPDATE client_backgrounds
SET medication_json = medication_json || jsonb_build_object(
  'supervisingProfessionalId',
  CASE
    WHEN medication_json ->> 'takingMedication' IS DISTINCT FROM 'yes' THEN 'null'::jsonb
    WHEN jsonb_typeof(medication_json -> 'supervisingProfessionalIds') = 'array'
      AND jsonb_array_length(medication_json -> 'supervisingProfessionalIds') = 1
      AND jsonb_typeof(medication_json -> 'supervisingProfessionalIds' -> 0) = 'string'
      AND length(btrim(medication_json -> 'supervisingProfessionalIds' ->> 0)) > 0
      THEN to_jsonb(btrim(medication_json -> 'supervisingProfessionalIds' ->> 0))
    WHEN jsonb_typeof(medication_json -> 'supervisingProfessionalId') = 'string'
      AND length(btrim(medication_json ->> 'supervisingProfessionalId')) > 0
      THEN to_jsonb(btrim(medication_json ->> 'supervisingProfessionalId'))
    ELSE 'null'::jsonb
  END
)
WHERE medication_json IS NOT NULL
  AND NOT (medication_json ? 'supervisingProfessionalId');

UPDATE assessment_elements e
SET
  list_config_json = '{
    "addButtonLabel": "+ Add another",
    "startEmpty": true,
    "itemNoun": "Person",
    "maxItems": 1,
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
  }'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_prescribers'
  AND e.assessment_instance_id IS NULL
  AND e.list_config_json IS DISTINCT FROM '{
    "addButtonLabel": "+ Add another",
    "startEmpty": true,
    "itemNoun": "Person",
    "maxItems": 1,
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
  }'::jsonb;

COMMIT;
