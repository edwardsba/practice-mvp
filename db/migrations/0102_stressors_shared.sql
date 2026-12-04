-- Round ST.3: One shared Stressors assessment for client and practitioner (AS-9),
-- and BACKGROUND_SR v6 (retire self-harm, trauma and history text lists from client form).
-- Idempotent, data-only, NO deletes. Claude reviews and applies; agents never run migrations.

-- Pre-migration check counts (run before applying to verify baseline):
-- SELECT d.assessment_code, count(e.assessment_element_id) AS active_elements
-- FROM assessment_definitions d
-- LEFT JOIN assessment_elements e
--   ON e.assessment_definition_id = d.assessment_definition_id AND e.is_active = true
-- WHERE d.assessment_code IN ('STRESSORS', 'BACKGROUND_SR')
-- GROUP BY d.assessment_code ORDER BY d.assessment_code;
-- Expected before: BACKGROUND_SR = 42, STRESSORS = 21.
--
-- SELECT count(*) AS stressors_options
-- FROM assessment_options o
-- JOIN assessment_definitions d ON d.assessment_definition_id = o.assessment_definition_id
-- WHERE d.assessment_code = 'STRESSORS';
-- Expected before: 20.
--
-- SELECT count(*) AS total_responses FROM assessment_responses;
-- SELECT count(*) AS total_results FROM assessment_results;
-- Expected: unchanged before and after.

-- 1. Update STRESSORS definition to shared client + practitioner, one_page layout.
UPDATE assessment_definitions
SET
  client_completable = true,
  practitioner_completable = true,
  client_layout = 'one_page',
  updated_at = NOW()
WHERE assessment_code = 'STRESSORS';

-- 2. Update intro note wording (st_intro, display_order 5).
UPDATE assessment_elements e
SET
  question_text = 'Is any of this causing you stress at the moment?',
  display_order = 5,
  is_active = true
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'STRESSORS'
  AND e.element_key = 'st_intro';

-- 3. Retire all ten st_*_note elements and the two combined questions (do NOT delete).
UPDATE assessment_elements e
SET is_active = false
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'STRESSORS'
  AND e.element_key IN (
    'st_caregivers_note',
    'st_partners_children_note',
    'st_friends_note',
    'st_work_study_note',
    'st_money_note',
    'st_legal_note',
    'st_own_health_note',
    'st_others_health_note',
    'st_loss_note',
    'st_other_note',
    'st_work_study',
    'st_legal'
  );

-- 4. Add the five expanded Yes / No elements (allow_in_person = true).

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
  allow_in_person
)
SELECT
  d.assessment_definition_id,
  v.element_key,
  v.question_text,
  'yes_no',
  'text',
  v.display_order,
  false,
  true,
  'Current stressors',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  true
FROM assessment_definitions d
CROSS JOIN (
  VALUES
    ('st_work', 'Work', 40),
    ('st_study', 'Study', 50),
    ('st_legal_matters', 'Legal matters', 70),
    ('st_police', 'Police', 80),
    ('st_accidents', 'Accidents', 90)
) AS v(element_key, question_text, display_order)
WHERE d.assessment_code = 'STRESSORS'
ON CONFLICT (element_key) DO NOTHING;

-- Yes / No options for the five newly added elements (idempotent).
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
  opt.option_label,
  opt.option_value,
  0,
  opt.display_order
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
CROSS JOIN (
  VALUES
    ('Yes', 'yes', 1),
    ('No', 'no', 2)
) AS opt(option_label, option_value, display_order)
WHERE d.assessment_code = 'STRESSORS'
  AND e.element_key IN (
    'st_work',
    'st_study',
    'st_legal_matters',
    'st_police',
    'st_accidents'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = opt.option_value
  );

-- 5. Set allow_in_person = true and final display_order on all 13 active st_* questions.
UPDATE assessment_elements e
SET
  question_text = v.question_text,
  display_order = v.display_order,
  allow_in_person = true,
  help_text = NULL,
  is_active = true
FROM assessment_definitions d,
(
  VALUES
    ('st_caregivers', 'Primary caregivers and siblings', 10),
    ('st_partners_children', 'Partners and children', 20),
    ('st_friends', 'Friends', 30),
    ('st_work', 'Work', 40),
    ('st_study', 'Study', 50),
    ('st_money', 'Money', 60),
    ('st_legal_matters', 'Legal matters', 70),
    ('st_police', 'Police', 80),
    ('st_accidents', 'Accidents', 90),
    ('st_own_health', 'Your own health', 100),
    ('st_others_health', 'Health of someone close', 110),
    ('st_loss', 'Loss of a loved one', 120),
    ('st_other', 'Something else', 130)
) AS v(element_key, question_text, display_order)
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'STRESSORS'
  AND e.element_key = v.element_key;

-- 6. BACKGROUND_SR (v6): retire self-harm, trauma and the two history text lists (no deletes).
UPDATE assessment_elements e
SET is_active = false
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key IN (
    'hist_selfharm',
    'hist_trauma',
    'hist_physical_list',
    'hist_mental_list'
  );

-- Post-migration check counts (run after applying):
-- SELECT d.assessment_code, count(e.assessment_element_id) AS active_elements
-- FROM assessment_definitions d
-- LEFT JOIN assessment_elements e
--   ON e.assessment_definition_id = d.assessment_definition_id AND e.is_active = true
-- WHERE d.assessment_code IN ('STRESSORS', 'BACKGROUND_SR')
-- GROUP BY d.assessment_code ORDER BY d.assessment_code;
-- Expected after: BACKGROUND_SR = 38 (42 - 4), STRESSORS = 14 (1 intro note + 13 active questions).
--
-- SELECT count(*) AS stressors_options
-- FROM assessment_options o
-- JOIN assessment_definitions d ON d.assessment_definition_id = o.assessment_definition_id
-- WHERE d.assessment_code = 'STRESSORS';
-- Expected after: 30 (20 existing + 10 for the 5 new questions).
--
-- SELECT count(*) AS total_responses FROM assessment_responses;
-- SELECT count(*) AS total_results FROM assessment_results;
-- Expected: identical to pre-migration counts.
