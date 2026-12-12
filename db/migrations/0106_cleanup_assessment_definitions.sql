-- Round CL.2: drop legacy assessment_definitions columns, strip LRAMP section
-- letters, and set questionnaire client_layout to one_page.
-- Destructive. Claude applies this only after the CL.2 branch is merged and
-- after Ben says "go ahead". Agents never run migrations.

BEGIN;

-- 1. Fail unless the expected rows are present, before anything changes.
DO $$
DECLARE
  def_count integer;
  lramp_lettered integer;
BEGIN
  SELECT count(*) INTO def_count FROM assessment_definitions;
  IF def_count <> 31 THEN
    RAISE EXCEPTION 'CL.2 0106: expected 31 assessment_definitions, found %', def_count;
  END IF;

  SELECT count(*) INTO lramp_lettered
  FROM assessment_elements e
  WHERE e.assessment_definition_id = (
      SELECT assessment_definition_id
      FROM assessment_definitions
      WHERE assessment_code = 'LRAMP'
    )
    AND e.group_label ~ '^[A-Z]\. ';

  IF lramp_lettered <> 98 THEN
    RAISE EXCEPTION 'CL.2 0106: expected 98 lettered LRAMP group_label rows, found %', lramp_lettered;
  END IF;
END $$;

-- 2. Strip stored section letters from LRAMP group labels.
UPDATE assessment_elements
SET group_label = regexp_replace(group_label, '^[A-Z]\.\s+', '')
WHERE group_label ~ '^[A-Z]\.\s'
  AND assessment_definition_id = (
    SELECT assessment_definition_id
    FROM assessment_definitions
    WHERE assessment_code = 'LRAMP'
  );

-- 3. Questionnaires ignore client_layout; store one_page.
UPDATE assessment_definitions
SET client_layout = 'one_page'
WHERE template = 'questionnaire';

-- 4. Drop legacy columns nothing has read since TB.1.
ALTER TABLE assessment_definitions
  DROP COLUMN assessment_name,
  DROP COLUMN client_display_name,
  DROP COLUMN client_intro,
  DROP COLUMN assessment_type;

-- 5. Fail unless the clean-up landed.
DO $$
DECLARE
  leftover integer;
  not_one_page integer;
  col_count integer;
BEGIN
  SELECT count(*) INTO leftover
  FROM assessment_elements e
  WHERE e.assessment_definition_id = (
      SELECT assessment_definition_id
      FROM assessment_definitions
      WHERE assessment_code = 'LRAMP'
    )
    AND e.group_label ~ '^[A-Z]\.';

  IF leftover <> 0 THEN
    RAISE EXCEPTION 'CL.2 0106: LRAMP group_label still starts with a letter and a dot: %', leftover;
  END IF;

  SELECT count(*) INTO not_one_page
  FROM assessment_definitions
  WHERE template = 'questionnaire'
    AND client_layout IS DISTINCT FROM 'one_page';

  IF not_one_page <> 0 THEN
    RAISE EXCEPTION 'CL.2 0106: questionnaire client_layout is not one_page: %', not_one_page;
  END IF;

  SELECT count(*) INTO col_count
  FROM information_schema.columns
  WHERE table_name = 'assessment_definitions'
    AND column_name IN (
      'assessment_name',
      'client_display_name',
      'client_intro',
      'assessment_type'
    );

  IF col_count <> 0 THEN
    RAISE EXCEPTION 'CL.2 0106: legacy assessment_definitions columns still present: %', col_count;
  END IF;
END $$;

COMMIT;
