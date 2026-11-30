-- Round AZ.1: interview money is one Yes / No; remove Employer and necessity ticks.
-- Write only — Claude applies. Idempotent.
--
-- Before (run manually to inspect):
--   SELECT count(*) AS with_employer
--   FROM client_backgrounds
--   WHERE occupation_json ? 'employer'
--      OR occupation_json->'employer' IS NOT NULL
--      OR EXISTS (
--           SELECT 1 FROM jsonb_array_elements(COALESCE(occupation_json->'previousJobs', '[]'::jsonb)) job
--           WHERE job ? 'employer'
--         );
--   SELECT count(*) AS with_necessities
--   FROM client_backgrounds
--   WHERE occupation_json ? 'necessities'
--      OR occupation_json ? 'financialConcernsDetail';
--
-- After (expect 0):
--   SELECT count(*) AS with_employer
--   FROM client_backgrounds
--   WHERE occupation_json ? 'employer'
--      OR EXISTS (
--           SELECT 1 FROM jsonb_array_elements(COALESCE(occupation_json->'previousJobs', '[]'::jsonb)) job
--           WHERE job ? 'employer'
--         );
--   SELECT count(*) AS with_necessities
--   FROM client_backgrounds
--   WHERE occupation_json ? 'necessities'
--      OR occupation_json ? 'financialConcernsDetail';

-- 1. Where any necessity was true and financialConcerns is not a boolean, set financialConcerns
--    to true so no Yes is lost before ticks are removed.
--    jsonb_typeof(... IS DISTINCT FROM 'boolean') also catches JSON null: ->> returns SQL NULL
--    for JSON null, so comparing to the string 'null' missed those rows. The one affected test
--    record was corrected by hand on 1 Dec 2026.
UPDATE client_backgrounds
SET occupation_json = jsonb_set(occupation_json, '{financialConcerns}', 'true'::jsonb, true)
WHERE occupation_json IS NOT NULL
  AND jsonb_typeof(occupation_json) = 'object'
  AND jsonb_typeof(occupation_json->'financialConcerns') IS DISTINCT FROM 'boolean'
  AND occupation_json ? 'necessities'
  AND jsonb_typeof(occupation_json->'necessities') = 'object'
  AND EXISTS (
    SELECT 1
    FROM jsonb_each(occupation_json->'necessities') AS tick(key, value)
    WHERE tick.value = 'true'::jsonb
  );

-- 2. Strip employer (current role), necessities, financialConcernsDetail; clear employer on each previous job.
UPDATE client_backgrounds
SET occupation_json = (
  SELECT jsonb_set(
    (occupation_json - 'employer' - 'necessities' - 'financialConcernsDetail'),
    '{previousJobs}',
    COALESCE(
      (
        SELECT jsonb_agg(
          CASE
            WHEN jsonb_typeof(job) = 'object' THEN job - 'employer'
            ELSE job
          END
          ORDER BY ord
        )
        FROM jsonb_array_elements(COALESCE(occupation_json->'previousJobs', '[]'::jsonb))
          WITH ORDINALITY AS jobs(job, ord)
      ),
      '[]'::jsonb
    ),
    true
  )
)
WHERE occupation_json IS NOT NULL
  AND jsonb_typeof(occupation_json) = 'object'
  AND (
    occupation_json ? 'employer'
    OR occupation_json ? 'necessities'
    OR occupation_json ? 'financialConcernsDetail'
    OR EXISTS (
      SELECT 1
      FROM jsonb_array_elements(COALESCE(occupation_json->'previousJobs', '[]'::jsonb)) job
      WHERE jsonb_typeof(job) = 'object' AND job ? 'employer'
    )
  );
