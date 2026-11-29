-- Round AY.7: BACKGROUND_SR v4 people as cards; initials only; money yes/no (PV-1, CP-7, CP-8).
-- Compact updates — do not regenerate the whole definition. Claude applies; agents do not run this.
-- BACKGROUND_SR has no saved responses.

-- hard_to_afford: checkbox tick list → yes_no
UPDATE assessment_elements e
SET
  element_type = 'yes_no',
  question_text = 'Do you have trouble affording everyday things, like food, medicine, transport or bills?',
  help_text = NULL,
  list_config_json = NULL,
  allow_in_person = true
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'hard_to_afford'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = '{
  "addButtonLabel":"+ Add a partner",
  "allowAdd":false,
  "fields":["firstName"],
  "labels":{"firstName":"First name or initials"},
  "presetEntries":[{"relationship":"partner","title":"Your partner"}]
}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'partner'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = '{
  "addButtonLabel":"+ Add another past relationship",
  "itemNoun":"Past relationship",
  "fields":["firstName"],
  "labels":{"firstName":"First name or initials"}
}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'previous_relationships'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = '{
  "addButtonLabel":"+ Add another child",
  "itemNoun":"Child",
  "fields":["firstName"],
  "labels":{"firstName":"First name or initials"}
}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'children'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = '{
  "addButtonLabel":"+ Add a parent",
  "allowAdd":false,
  "fields":["firstName"],
  "labels":{"firstName":"First name or initials"},
  "presetEntries":[
    {"relationship":"mother","title":"Your mother"},
    {"relationship":"father","title":"Your father"}
  ]
}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'parents'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET
  subgroup_label = 'Your parents'' relationship',
  parent_element_key = NULL,
  show_when_json = '{"key":"bsr_raised_by","in":["biological_parents"]}'::jsonb,
  allow_in_person = true,
  question_text = 'What best describes your parents'' relationship?'
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'parents_together'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = '{
  "addButtonLabel":"+ Add another sibling",
  "itemNoun":"Sibling",
  "fields":["firstName"],
  "labels":{"firstName":"First name or initials"}
}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'siblings'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = '{
  "addButtonLabel":"+ Add another",
  "itemNoun":"Entry",
  "labels":{"what":"What was it?","when":"Roughly when did it start?"}
}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'hist_physical_list'
  AND e.assessment_instance_id IS NULL;

UPDATE assessment_elements e
SET list_config_json = '{
  "addButtonLabel":"+ Add another",
  "itemNoun":"Entry",
  "labels":{"what":"What was it?","when":"Roughly when did it start?"}
}'::jsonb
FROM assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'hist_mental_list'
  AND e.assessment_instance_id IS NULL;

-- Remove hard_to_afford tick options (replaced by yes/no below).
DELETE FROM assessment_options o
USING assessment_elements e, assessment_definitions d
WHERE o.assessment_element_id = e.assessment_element_id
  AND e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'hard_to_afford'
  AND e.assessment_instance_id IS NULL;

-- Remove the split parents-were-together question.
DELETE FROM assessment_options o
USING assessment_elements e, assessment_definitions d
WHERE o.assessment_element_id = e.assessment_element_id
  AND e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'bsr_parents_were_together'
  AND e.assessment_instance_id IS NULL;

DELETE FROM assessment_elements e
USING assessment_definitions d
WHERE e.assessment_definition_id = d.assessment_definition_id
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'bsr_parents_were_together'
  AND e.assessment_instance_id IS NULL;

-- hard_to_afford yes / no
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
  v.option_label,
  v.option_value,
  0,
  v.display_order
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
CROSS JOIN (
  VALUES
    ('Yes', 'yes', 1),
    ('No', 'no', 2)
) AS v(option_label, option_value, display_order)
WHERE d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'hard_to_afford'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = v.option_value
  );

-- parents_together: insert one_or_both_passed_away, then renumber display order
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
  'One or both have passed away',
  'one_or_both_passed_away',
  0,
  6
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
WHERE d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'parents_together'
  AND e.assessment_instance_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM assessment_options o
    WHERE o.assessment_element_id = e.assessment_element_id
      AND o.option_value = 'one_or_both_passed_away'
  );

UPDATE assessment_options o
SET display_order = v.display_order
FROM assessment_elements e
JOIN assessment_definitions d
  ON d.assessment_definition_id = e.assessment_definition_id
JOIN (
  VALUES
    ('married', 1),
    ('defacto', 2),
    ('separated', 3),
    ('divorced', 4),
    ('never_together', 5),
    ('one_or_both_passed_away', 6),
    ('other', 7),
    ('not_sure', 8)
) AS v(option_value, display_order)
  ON true
WHERE o.assessment_element_id = e.assessment_element_id
  AND o.option_value = v.option_value
  AND d.assessment_code = 'BACKGROUND_SR'
  AND e.element_key = 'parents_together'
  AND e.assessment_instance_id IS NULL;

-- Expected: 45 template elements; 99 template options
-- (Claude: SELECT count(*) FROM assessment_elements e JOIN assessment_definitions d ON d.assessment_definition_id = e.assessment_definition_id WHERE d.assessment_code = 'BACKGROUND_SR' AND e.assessment_instance_id IS NULL;)
-- (Claude: SELECT count(*) FROM assessment_options o JOIN assessment_elements e ON e.assessment_element_id = o.assessment_element_id JOIN assessment_definitions d ON d.assessment_definition_id = e.assessment_definition_id WHERE d.assessment_code = 'BACKGROUND_SR' AND e.assessment_instance_id IS NULL;)
