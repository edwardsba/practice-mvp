-- Round AF.1: Stressors help line shown once as a note element (st_intro),
-- and help_text cleared on the ten st_* Yes / No elements.
-- Idempotent, data-only. Claude reviews and applies; agents never run migrations.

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
  help_text
)
SELECT
  d.assessment_definition_id,
  'st_intro',
  'Is any of this a source of stress at the moment?',
  'note',
  'text',
  5,
  false,
  true,
  'Current stressors',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL
FROM assessment_definitions d
WHERE d.assessment_code = 'STRESSORS'
ON CONFLICT (element_key) DO NOTHING;

UPDATE assessment_elements e
SET help_text = NULL
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'STRESSORS'
  AND e.element_key IN (
    'st_caregivers',
    'st_partners_children',
    'st_friends',
    'st_work_study',
    'st_money',
    'st_legal',
    'st_own_health',
    'st_others_health',
    'st_loss',
    'st_other'
  );
