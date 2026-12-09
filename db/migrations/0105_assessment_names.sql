-- Round TB.1: template, three names and instructions on assessment_definitions
-- (AT-1, AT-2, AT-5). Idempotent where practical. Claude reviews and applies;
-- agents never run migrations.
--
-- Preview and Production share one database: this migration only adds columns.
-- Legacy assessment_name, client_display_name, client_intro and assessment_type
-- stay in place for Production until a later clean-up round drops them.

BEGIN;

-- 1. Add the columns as nullable.
ALTER TABLE assessment_definitions
  ADD COLUMN IF NOT EXISTS template text,
  ADD COLUMN IF NOT EXISTS formal_name text,
  ADD COLUMN IF NOT EXISTS nickname text,
  ADD COLUMN IF NOT EXISTS client_facing_name text,
  ADD COLUMN IF NOT EXISTS instructions text;

-- 2. Update every known definition from Ben's names table (match on assessment_code).
UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'GAD-7',
  client_facing_name = 'Anxiety',
  formal_name = 'Generalised Anxiety Disorder 7-item (GAD-7)',
  updated_at = NOW()
WHERE assessment_code = 'GAD7';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'PHQ-9',
  client_facing_name = 'Mood',
  formal_name = 'Patient Health Questionnaire-9 (PHQ-9)',
  updated_at = NOW()
WHERE assessment_code = 'PHQ9';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'DASS-21',
  client_facing_name = 'Mood, worry and stress',
  formal_name = 'Depression Anxiety Stress Scales - 21 Item (DASS-21)',
  updated_at = NOW()
WHERE assessment_code = 'DASS21';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'PTSD PCL-5',
  client_facing_name = 'Upsetting experiences',
  formal_name = 'PTSD Checklist for DSM-5 (PCL-5)',
  updated_at = NOW()
WHERE assessment_code = 'PCL5';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'PC PTSD DSM5',
  client_facing_name = 'Upsetting experiences',
  formal_name = 'Primary Care PTSD Screen for DSM-5 (PC-PTSD-5)',
  updated_at = NOW()
WHERE assessment_code = 'PC_PTSD5';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'ASSIST',
  client_facing_name = 'Alcohol and other drugs',
  formal_name = 'Alcohol, Smoking and Substance Involvement Screening Test (ASSIST)',
  updated_at = NOW()
WHERE assessment_code = 'ASSIST';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 NIDA ASSIST',
  client_facing_name = 'Substance use',
  formal_name = 'DSM-5-TR Level 2 Substance Use - Adult (adapted NIDA-Modified ASSIST Q1)',
  updated_at = NOW()
WHERE assessment_code = 'SUBSTANCE_USE_L2';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'ASQ',
  client_facing_name = NULL,
  formal_name = 'Ask Suicide-Screening Questions (ASQ)',
  updated_at = NOW()
WHERE assessment_code = 'ASQ';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 ASRM',
  client_facing_name = 'High moods',
  formal_name = 'Altman Self-Rating Mania Scale (ASRM)',
  updated_at = NOW()
WHERE assessment_code = 'ASRM';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'ADHD ASRS A',
  client_facing_name = 'Attention and focus',
  formal_name = 'Adult ADHD Self-Report Scale v1.1, Part A (ASRS)',
  updated_at = NOW()
WHERE assessment_code = 'ASRS_PART_A';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'ADHD ASRS B',
  client_facing_name = 'Attention and focus, part 2',
  formal_name = 'Adult ADHD Self-Report Scale v1.1, Part B (ASRS)',
  updated_at = NOW()
WHERE assessment_code = 'ASRS_PART_B';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 DES-B',
  client_facing_name = 'Feeling disconnected',
  formal_name = 'Severity of Dissociative Symptoms - Adult (Brief Dissociative Experiences Scale, DES-B - Modified)',
  updated_at = NOW()
WHERE assessment_code = 'DES_B';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA DSM5 L1',
  client_facing_name = 'How you''ve been',
  formal_name = 'DSM-5-TR Level 1 Cross-Cutting Symptom Measure - Adult',
  updated_at = NOW()
WHERE assessment_code = 'LEVEL1_XC';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 PHQ15',
  client_facing_name = 'Physical symptoms',
  formal_name = 'DSM-5-TR Level 2 Somatic Symptom - Adult (PHQ-15, adapted)',
  updated_at = NOW()
WHERE assessment_code = 'PHQ15';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 Anxiety Screen',
  client_facing_name = 'Worries and fears',
  formal_name = 'Specific Disorder Selector Assessment',
  updated_at = NOW()
WHERE assessment_code = 'SPECIFIC_DISORDER_SELECTOR';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 Panic',
  client_facing_name = 'Panic',
  formal_name = 'DSM-5-TR Severity Measure for Panic Disorder - Adult',
  updated_at = NOW()
WHERE assessment_code = 'PANIC_DISORDER';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 Agoraphobia',
  client_facing_name = 'Places and situations',
  formal_name = 'DSM-5-TR Severity Measure for Agoraphobia - Adult',
  updated_at = NOW()
WHERE assessment_code = 'AGORAPHOBIA';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 Social',
  client_facing_name = 'Social situations',
  formal_name = 'DSM-5-TR Severity Measure for Social Anxiety Disorder (Social Phobia) - Adult',
  updated_at = NOW()
WHERE assessment_code = 'SOCIAL_ANXIETY';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 Separation',
  client_facing_name = 'Being apart from others',
  formal_name = 'DSM-5-TR Severity Measure for Separation Anxiety Disorder - Adult',
  updated_at = NOW()
WHERE assessment_code = 'SEPARATION_ANXIETY';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 Phobia',
  client_facing_name = 'Specific fears',
  formal_name = 'DSM-5-TR Severity Measure for Specific Phobia - Adult',
  updated_at = NOW()
WHERE assessment_code = 'SPECIFIC_PHOBIA';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'APA L2 SCI',
  client_facing_name = 'Sleep',
  formal_name = 'Sleep Condition Indicator (SCI)',
  updated_at = NOW()
WHERE assessment_code = 'SCI';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'PID-5-FBF',
  client_facing_name = 'How you tend to be',
  formal_name = 'Personality Inventory for DSM-5 - Faceted Brief Form (PID-5-FBF)',
  updated_at = NOW()
WHERE assessment_code = 'PID5_FBF';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'Stressors',
  client_facing_name = 'Things causing you stress',
  formal_name = 'Stressors',
  updated_at = NOW()
WHERE assessment_code = 'STRESSORS';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'PSF',
  client_facing_name = 'Session feedback',
  formal_name = 'Post-Session Feedback',
  updated_at = NOW()
WHERE assessment_code = 'PSF';

UPDATE assessment_definitions SET
  template = 'questionnaire',
  nickname = 'BTP',
  client_facing_name = 'Your progress',
  formal_name = 'Behavioural Targets Progress',
  updated_at = NOW()
WHERE assessment_code = 'BTP';

UPDATE assessment_definitions SET
  template = 'practitioner_assessment',
  nickname = 'LRAMP',
  client_facing_name = NULL,
  formal_name = 'Linehan Risk Assessment and Management Protocol (LRAMP)',
  updated_at = NOW()
WHERE assessment_code = 'LRAMP';

UPDATE assessment_definitions SET
  template = 'practitioner_assessment',
  nickname = 'MSE',
  client_facing_name = NULL,
  formal_name = 'Mental Status Examination',
  updated_at = NOW()
WHERE assessment_code = 'mse';

UPDATE assessment_definitions SET
  template = 'client_form',
  nickname = 'Background SR',
  client_facing_name = 'About you',
  formal_name = 'Background questionnaire (client self-report)',
  updated_at = NOW()
WHERE assessment_code = 'BACKGROUND_SR';

UPDATE assessment_definitions SET
  template = 'imported',
  nickname = 'SAGE-SR Background',
  client_facing_name = NULL,
  formal_name = 'SAGE-SR Background',
  updated_at = NOW()
WHERE assessment_code = 'SAGE_SR_BACKGROUND';

UPDATE assessment_definitions SET
  template = 'imported',
  nickname = 'SAGE-SR Core',
  client_facing_name = NULL,
  formal_name = 'SAGE-SR Core',
  updated_at = NOW()
WHERE assessment_code = 'SAGE_SR_CORE';

UPDATE assessment_definitions SET
  template = 'imported',
  nickname = 'SAGE-SR Personality',
  client_facing_name = NULL,
  formal_name = 'SAGE-SR Personality',
  updated_at = NOW()
WHERE assessment_code = 'SAGE_SR_PERSONALITY';

-- 3. Set instructions (exact current client-facing wording).
UPDATE assessment_definitions SET
  instructions = 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
  updated_at = NOW()
WHERE assessment_code IN ('GAD7', 'PHQ9', 'ASSIST', 'SPECIFIC_DISORDER_SELECTOR');

UPDATE assessment_definitions SET
  instructions = 'Over the past 2 weeks, how frequently did you practice your target behaviour, and how effective was it?',
  updated_at = NOW()
WHERE assessment_code = 'BTP';

UPDATE assessment_definitions SET
  instructions = 'As a result of this session... Please choose the answer that best describes you.',
  updated_at = NOW()
WHERE assessment_code = 'PSF';

UPDATE assessment_definitions SET
  instructions = 'During the past 2 weeks, how often have you been bothered by any of the following problems?',
  updated_at = NOW()
WHERE assessment_code = 'LEVEL1_XC';

UPDATE assessment_definitions SET
  instructions = 'Please answer the following questions as honestly as you can.',
  updated_at = NOW()
WHERE assessment_code = 'PC_PTSD5';

UPDATE assessment_definitions SET
  instructions = 'Please select the answer that best describes how you have felt and conducted yourself in the past 6 months.',
  updated_at = NOW()
WHERE assessment_code IN ('ASRS_PART_A', 'ASRS_PART_B');

UPDATE assessment_definitions SET
  instructions = 'This is a list of things different people might say about themselves. We are interested in how you would describe yourself. There are no right or wrong answers, so you can describe yourself as honestly as possible. Please take your time and read each statement carefully, selecting the response that best describes you.',
  updated_at = NOW()
WHERE assessment_code = 'PID5_FBF';

UPDATE assessment_definitions SET
  instructions = 'Please select the statement that best applied to you over the past week.',
  updated_at = NOW()
WHERE assessment_code = 'DASS21';

UPDATE assessment_definitions SET
  instructions = 'Please select how often you have been bothered by any of these symptoms during the past 7 days.',
  updated_at = NOW()
WHERE assessment_code = 'PHQ15';

UPDATE assessment_definitions SET
  instructions = 'Please select how often you have used these medicines and/or substances during the past 2 weeks.',
  updated_at = NOW()
WHERE assessment_code = 'SUBSTANCE_USE_L2';

UPDATE assessment_definitions SET
  instructions = 'Please select how often any of these things were true for you in the past 7 days.',
  updated_at = NOW()
WHERE assessment_code = 'DES_B';

UPDATE assessment_definitions SET
  instructions = 'Thinking about a typical night in the last month …',
  updated_at = NOW()
WHERE assessment_code = 'SCI';

UPDATE assessment_definitions SET
  instructions = 'Choose the one statement in each group that best describes the way you have been feeling for the past week.',
  updated_at = NOW()
WHERE assessment_code = 'ASRM';

UPDATE assessment_definitions SET
  instructions = 'During the past 7 days, I have…',
  updated_at = NOW()
WHERE assessment_code IN ('PANIC_DISORDER', 'AGORAPHOBIA', 'SOCIAL_ANXIETY', 'SEPARATION_ANXIETY');

UPDATE assessment_definitions SET
  instructions = 'Please select the statement that best applied to you over the past 7 days.',
  updated_at = NOW()
WHERE assessment_code = 'SPECIFIC_PHOBIA';

UPDATE assessment_definitions SET
  instructions = 'Below is a list of problems that people sometimes have in response to a very stressful experience. In the past month, how much were you bothered by:',
  updated_at = NOW()
WHERE assessment_code = 'PCL5';

-- BACKGROUND_SR and STRESSORS: copy from current client_intro.
UPDATE assessment_definitions SET
  instructions = client_intro,
  updated_at = NOW()
WHERE assessment_code IN ('BACKGROUND_SR', 'STRESSORS');

-- ASQ, LRAMP, mse and the three SAGE-SR codes stay null (no UPDATE).
-- Legacy assessment_name / client_display_name / client_intro / assessment_type
-- are left unchanged so Production keeps working until this branch merges.

-- 4. Add NOT NULL, unique constraint and both checks.
ALTER TABLE assessment_definitions
  ALTER COLUMN template SET NOT NULL,
  ALTER COLUMN formal_name SET NOT NULL,
  ALTER COLUMN nickname SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'assessment_definitions_nickname_unique'
  ) THEN
    ALTER TABLE assessment_definitions
      ADD CONSTRAINT assessment_definitions_nickname_unique UNIQUE (nickname);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'assessment_definitions_template_check'
  ) THEN
    ALTER TABLE assessment_definitions
      ADD CONSTRAINT assessment_definitions_template_check
      CHECK (
        template IN (
          'questionnaire',
          'practitioner_assessment',
          'client_form',
          'imported'
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'assessment_definitions_client_facing_name_check'
  ) THEN
    ALTER TABLE assessment_definitions
      ADD CONSTRAINT assessment_definitions_client_facing_name_check
      CHECK (client_completable = false OR client_facing_name IS NOT NULL);
  END IF;
END $$;

-- 5. Fail the migration if any row still lacks template, formal_name or nickname.
DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(assessment_code, ', ' ORDER BY assessment_code)
  INTO missing
  FROM assessment_definitions
  WHERE template IS NULL
     OR formal_name IS NULL
     OR nickname IS NULL;

  IF missing IS NOT NULL THEN
    RAISE EXCEPTION
      'TB.1 migration 0105: assessment_definitions missing template/formal_name/nickname: %',
      missing;
  END IF;
END $$;

COMMIT;
