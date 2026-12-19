-- Round CE.1a.4: Intake card expiry uses the month_year element.
-- Updates only INTAKE template elements (assessment_instance_id IS NULL).
-- Idempotent. Claude reviews and applies; agents never run migrations.

BEGIN;

UPDATE assessment_elements e
SET
  element_type = 'month_year',
  question_text = 'Card expiry'
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'INTAKE'
  AND e.element_key = 'in_medicare_expiry'
  AND e.assessment_instance_id IS NULL
  AND (
    e.element_type IS DISTINCT FROM 'month_year'
    OR e.question_text IS DISTINCT FROM 'Card expiry'
  );

COMMIT;
