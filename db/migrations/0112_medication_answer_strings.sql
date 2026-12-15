-- Round IN.2b.9: store takingMedication as "yes"/"no" strings, not booleans.
-- Idempotent: only rewrites jsonb boolean true/false; safe to run twice.

UPDATE client_backgrounds
SET medication_json = jsonb_set(
  medication_json,
  '{takingMedication}',
  CASE
    WHEN medication_json->'takingMedication' = 'true'::jsonb THEN '"yes"'::jsonb
    WHEN medication_json->'takingMedication' = 'false'::jsonb THEN '"no"'::jsonb
    ELSE medication_json->'takingMedication'
  END
)
WHERE medication_json ? 'takingMedication'
  AND jsonb_typeof(medication_json->'takingMedication') = 'boolean';
