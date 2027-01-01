-- IN.4c: Notifications on Home (PG-11). When someone in the practice first opened what a
-- client sent in. Empty: it is still in the list. No client data is added.
ALTER TABLE assessment_instances ADD COLUMN IF NOT EXISTS notice_seen_at timestamptz;

-- Everything sent in before this counts as seen, so Home starts empty.
UPDATE assessment_instances
   SET notice_seen_at = submitted_at
 WHERE submitted_at IS NOT NULL AND notice_seen_at IS NULL;
