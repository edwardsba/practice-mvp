-- Round CL.1 (B): store "Biological parents" in "Who raised you" as a boolean
-- column (`raised_client`) instead of the text marker in `arrangement_detail`.
-- Idempotent. Claude reviews and applies; agents never run migrations.

-- Pre-migration check counts (run before applying):
-- SELECT count(*) AS rows_with_marker
-- FROM client_relationship_blocks
-- WHERE kind = 'biological_parents'
--   AND arrangement_detail = 'raised_by_biological';
--
-- SELECT count(*) AS any_rows_with_marker
-- FROM client_relationship_blocks
-- WHERE arrangement_detail = 'raised_by_biological';

-- 1. Add raised_client boolean column.
ALTER TABLE client_relationship_blocks
  ADD COLUMN IF NOT EXISTS raised_client boolean NOT NULL DEFAULT false;

-- 2. Backfill raised_client = true and clear the marker from arrangement_detail.
UPDATE client_relationship_blocks
SET
  raised_client = true,
  arrangement_detail = NULL,
  updated_at = NOW()
WHERE kind = 'biological_parents'
  AND arrangement_detail = 'raised_by_biological';

-- Post-migration check counts (run after applying):
-- SELECT count(*) AS rows_with_marker
-- FROM client_relationship_blocks
-- WHERE arrangement_detail = 'raised_by_biological';
-- Expected after: 0.
--
-- SELECT count(*) AS rows_with_raised_client
-- FROM client_relationship_blocks
-- WHERE kind = 'biological_parents'
--   AND raised_client = true;
-- Expected after: equals pre-migration rows_with_marker count.
