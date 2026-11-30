-- Round AY.8: BACKGROUND_SR former-partner helpful pre-fills (CP-11).
-- Compact updates — do not regenerate the whole definition. Claude applies; agents do not run this.
-- BACKGROUND_SR has no saved responses.

UPDATE assessment_elements e
SET list_config_json = '{"prefill":{"when":{"key":"relationship_status","in":["separated","divorced","widowed"]},"value":"yes"}}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'bsr_has_past_relationships'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = COALESCE(e.list_config_json, '{}'::jsonb) || '{"seedEntry":{"when":{"key":"relationship_status","in":["separated","divorced","widowed"]},"title":"Your former partner"}}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'previous_relationships'
  AND e.assessment_instance_id IS NULL;
