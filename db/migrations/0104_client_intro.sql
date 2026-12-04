-- Round CL.1 (C): move client form intros into assessment_definitions (AS-1).
-- Idempotent. Claude reviews and applies; agents never run migrations.

-- Pre-migration check counts (run before applying):
-- SELECT count(*) AS matching_definitions
-- FROM assessment_definitions
-- WHERE assessment_code IN ('BACKGROUND_SR', 'STRESSORS');
-- Expected before: 2.

-- 1. Add nullable client_intro column to assessment_definitions.
ALTER TABLE assessment_definitions
  ADD COLUMN IF NOT EXISTS client_intro text;

-- 2. Populate client_intro for BACKGROUND_SR and STRESSORS with exact current copy.
UPDATE assessment_definitions
SET
  client_intro = 'Please tell us a bit about yourself. Nothing is required — you can skip any question, and for anything sensitive you can choose "I''d rather talk about it in person".',
  updated_at = NOW()
WHERE assessment_code = 'BACKGROUND_SR';

UPDATE assessment_definitions
SET
  client_intro = 'These questions are about what might be causing you stress at the moment. Nothing is required — you can skip any question, and for anything sensitive you can choose "I''d rather talk about it in person".',
  updated_at = NOW()
WHERE assessment_code = 'STRESSORS';

-- Post-migration check counts (run after applying):
-- SELECT count(*) AS definitions_with_client_intro
-- FROM assessment_definitions
-- WHERE client_intro IS NOT NULL;
-- Expected after: 2.
--
-- SELECT assessment_code, client_intro IS NOT NULL AS has_client_intro
-- FROM assessment_definitions
-- WHERE assessment_code IN ('BACKGROUND_SR', 'STRESSORS')
-- ORDER BY assessment_code;
-- Expected after: BACKGROUND_SR = true, STRESSORS = true.
