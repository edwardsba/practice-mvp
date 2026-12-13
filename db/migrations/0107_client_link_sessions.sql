-- Round IN.1: client link sessions (PV-11). Adds only.
-- Claude applies this before testing. Agents never run migrations.
-- Preview and Production share one database: this migration only adds a table.

BEGIN;

CREATE TABLE IF NOT EXISTS client_link_sessions (
  client_link_session_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_hash text NOT NULL UNIQUE,
  entry_access_link_id uuid NOT NULL REFERENCES assessment_access_links (assessment_access_link_id),
  practice_id uuid NOT NULL REFERENCES practices (practice_id),
  client_id uuid NOT NULL REFERENCES clients (client_id),
  expires_at timestamptz NOT NULL,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS client_link_sessions_entry_access_link_id_idx
  ON client_link_sessions (entry_access_link_id);

ALTER TABLE client_link_sessions ENABLE ROW LEVEL SECURITY;

COMMIT;
