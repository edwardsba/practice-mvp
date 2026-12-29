-- Round DOC.1: one process for documents.
-- Adds a status, a finalised time and frozen details to plans, frozen details to
-- session notes, and which document an email carried. Adds only; deletes nothing.
-- Every saved plan counts as finalised. The live app keeps working until the
-- round merges: a plan it saves is 'finalised' by default.
-- Reports only: forgets PDFs made while a report was a draft, because a finalised
-- report could send its old draft. The files stay in storage.
-- Safe to run again at any time, including just before the round merges. Claude reviews and applies; agents never run migrations.

BEGIN;

ALTER TABLE crisis_plans
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'finalised',
  ADD COLUMN IF NOT EXISTS finalised_at timestamptz,
  ADD COLUMN IF NOT EXISTS frozen_json jsonb;

ALTER TABLE treatment_plans
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'finalised',
  ADD COLUMN IF NOT EXISTS finalised_at timestamptz,
  ADD COLUMN IF NOT EXISTS frozen_json jsonb;

ALTER TABLE session_notes
  ADD COLUMN IF NOT EXISTS frozen_json jsonb;

ALTER TABLE communications
  ADD COLUMN IF NOT EXISTS document_type text,
  ADD COLUMN IF NOT EXISTS document_id uuid;

ALTER TABLE crisis_plans DROP CONSTRAINT IF EXISTS crisis_plans_status_check;
ALTER TABLE crisis_plans ADD CONSTRAINT crisis_plans_status_check
  CHECK (status IN ('draft', 'finalised', 'discarded'));
ALTER TABLE treatment_plans DROP CONSTRAINT IF EXISTS treatment_plans_status_check;
ALTER TABLE treatment_plans ADD CONSTRAINT treatment_plans_status_check
  CHECK (status IN ('draft', 'finalised', 'discarded'));

-- One draft at a time for each client.
CREATE UNIQUE INDEX IF NOT EXISTS crisis_plans_one_draft
  ON crisis_plans (client_id) WHERE status = 'draft';
CREATE UNIQUE INDEX IF NOT EXISTS treatment_plans_one_draft
  ON treatment_plans (client_id) WHERE status = 'draft';
CREATE INDEX IF NOT EXISTS communications_document
  ON communications (document_id) WHERE document_id IS NOT NULL;

-- A plan someone deleted stays hidden.
UPDATE crisis_plans p SET status = 'discarded'
  WHERE p.status = 'finalised' AND NOT p.is_active AND EXISTS (
    SELECT 1 FROM audit_events a
    WHERE a.entity_id = p.crisis_plan_id AND a.event_type = 'crisis_plan.deleted');
UPDATE treatment_plans p SET status = 'discarded'
  WHERE p.status = 'finalised' AND NOT p.is_active AND EXISTS (
    SELECT 1 FROM audit_events a
    WHERE a.entity_id = p.treatment_plan_id AND a.event_type = 'treatment_plan.deleted');

UPDATE crisis_plans SET finalised_at = created_at
  WHERE finalised_at IS NULL AND status = 'finalised';
UPDATE treatment_plans SET finalised_at = created_at
  WHERE finalised_at IS NULL AND status = 'finalised';

UPDATE simple_reports SET pdf_storage_path = NULL
  WHERE report_status = 'draft' AND pdf_storage_path IS NOT NULL;
-- Only names the older app gave (client/file.pdf): this app's are client/report/file.pdf,
-- and are stored a moment before finalising.
UPDATE simple_reports r SET pdf_storage_path = NULL
  FROM storage.objects o
  WHERE o.bucket_id = 'report-pdfs' AND o.name = r.pdf_storage_path
    AND r.report_status = 'finalised' AND o.updated_at < r.finalised_at
    AND r.pdf_storage_path NOT LIKE '%/%/%';

COMMIT;
