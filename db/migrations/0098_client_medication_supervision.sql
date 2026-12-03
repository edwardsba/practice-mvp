-- Round BR.1: central medication supervision record on client_backgrounds.
-- Shape: { "takingMedication": "yes" | "no" | null, "supervisingProfessionalIds": string[] }
-- Additive only. Cursor writes; Claude applies after review. Idempotent.

ALTER TABLE client_backgrounds
  ADD COLUMN IF NOT EXISTS medication_json jsonb;
