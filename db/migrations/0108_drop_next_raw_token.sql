-- Round IN.1: drop assessment_access_links.next_raw_token (PV-11).
-- Destructive. Claude applies this only after the IN.1 branch is merged,
-- after the production deployment is Ready, and after Ben says "go ahead".
-- Agents never run migrations.
-- Does not touch next_access_link_id or failed_attempt_count.

BEGIN;

ALTER TABLE assessment_access_links
  DROP COLUMN IF EXISTS next_raw_token;

COMMIT;
