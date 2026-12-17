-- Round IN.3: Agreement step (CP-12), versioned text, acceptance, PDF.
-- Adds only (plus one Intake instructions sentence). Idempotent where practical.
-- Claude reviews and applies; agents never run migrations.
-- Generated from lib/agreement/versions/v1.ts by db/generate-agreement-sql.ts.

BEGIN;

CREATE TABLE IF NOT EXISTS agreement_versions (
  agreement_version_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id uuid NOT NULL REFERENCES practices(practice_id),
  version_number integer NOT NULL,
  title text NOT NULL,
  body_json jsonb NOT NULL,
  body_sha256 text NOT NULL,
  is_draft boolean NOT NULL DEFAULT true,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (practice_id, version_number)
);

CREATE UNIQUE INDEX IF NOT EXISTS agreement_versions_one_current_uidx
  ON agreement_versions (practice_id)
  WHERE is_current;

CREATE TABLE IF NOT EXISTS agreement_acceptances (
  agreement_acceptance_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id uuid NOT NULL REFERENCES practices(practice_id),
  client_id uuid NOT NULL REFERENCES clients(client_id),
  agreement_version_id uuid NOT NULL REFERENCES agreement_versions(agreement_version_id),
  assessment_instance_id uuid REFERENCES assessment_instances(assessment_instance_id) ON DELETE SET NULL,
  accepted_name text NOT NULL,
  accepted_at timestamptz NOT NULL,
  body_sha256 text NOT NULL,
  pdf_storage_path text,
  pdf_sha256 text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agreement_acceptances_client_accepted_at_idx
  ON agreement_acceptances (client_id, accepted_at DESC);

ALTER TABLE agreement_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE agreement_acceptances ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION agreement_versions_protect_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.practice_id IS DISTINCT FROM OLD.practice_id
    OR NEW.version_number IS DISTINCT FROM OLD.version_number
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.body_json IS DISTINCT FROM OLD.body_json
    OR NEW.body_sha256 IS DISTINCT FROM OLD.body_sha256
    OR NEW.is_draft IS DISTINCT FROM OLD.is_draft
  THEN
    RAISE EXCEPTION 'agreement_versions immutable fields cannot change';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS agreement_versions_protect_immutable ON agreement_versions;
CREATE TRIGGER agreement_versions_protect_immutable
  BEFORE UPDATE ON agreement_versions
  FOR EACH ROW
  EXECUTE FUNCTION agreement_versions_protect_immutable();

CREATE OR REPLACE FUNCTION agreement_acceptances_protect_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- assessment_instance_id may become null (cascade); pdf fields may fill once from null.
  IF NEW.practice_id IS DISTINCT FROM OLD.practice_id
    OR NEW.client_id IS DISTINCT FROM OLD.client_id
    OR NEW.agreement_version_id IS DISTINCT FROM OLD.agreement_version_id
    OR NEW.accepted_name IS DISTINCT FROM OLD.accepted_name
    OR NEW.accepted_at IS DISTINCT FROM OLD.accepted_at
    OR NEW.body_sha256 IS DISTINCT FROM OLD.body_sha256
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.agreement_acceptance_id IS DISTINCT FROM OLD.agreement_acceptance_id
  THEN
    RAISE EXCEPTION 'agreement_acceptances immutable fields cannot change';
  END IF;
  IF OLD.assessment_instance_id IS NOT NULL
    AND NEW.assessment_instance_id IS DISTINCT FROM OLD.assessment_instance_id
    AND NEW.assessment_instance_id IS NOT NULL
  THEN
    RAISE EXCEPTION 'agreement_acceptances assessment_instance_id can only become null';
  END IF;
  IF OLD.assessment_instance_id IS NULL
    AND NEW.assessment_instance_id IS NOT NULL
  THEN
    RAISE EXCEPTION 'agreement_acceptances assessment_instance_id cannot be set after null';
  END IF;
  IF OLD.pdf_storage_path IS NOT NULL
    AND NEW.pdf_storage_path IS DISTINCT FROM OLD.pdf_storage_path
  THEN
    RAISE EXCEPTION 'agreement_acceptances pdf_storage_path cannot change once set';
  END IF;
  IF OLD.pdf_sha256 IS NOT NULL
    AND NEW.pdf_sha256 IS DISTINCT FROM OLD.pdf_sha256
  THEN
    RAISE EXCEPTION 'agreement_acceptances pdf_sha256 cannot change once set';
  END IF;
  IF OLD.pdf_storage_path IS NULL AND NEW.pdf_storage_path IS NULL
    AND OLD.pdf_sha256 IS NULL AND NEW.pdf_sha256 IS NOT NULL
  THEN
    RAISE EXCEPTION 'agreement_acceptances pdf_sha256 requires pdf_storage_path';
  END IF;
  IF OLD.pdf_sha256 IS NULL AND NEW.pdf_sha256 IS NULL
    AND OLD.pdf_storage_path IS NULL AND NEW.pdf_storage_path IS NOT NULL
  THEN
    RAISE EXCEPTION 'agreement_acceptances pdf_storage_path requires pdf_sha256';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS agreement_acceptances_protect_immutable ON agreement_acceptances;
CREATE TRIGGER agreement_acceptances_protect_immutable
  BEFORE UPDATE ON agreement_acceptances
  FOR EACH ROW
  EXECUTE FUNCTION agreement_acceptances_protect_immutable();

INSERT INTO storage.buckets (id, name, public)
VALUES ('agreement-pdfs', 'agreement-pdfs', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO agreement_versions (
  practice_id,
  version_number,
  title,
  body_json,
  body_sha256,
  is_draft,
  is_current
)
SELECT
  p.practice_id,
  1,
  'Client agreement',
  '[{"type":"heading","text":"About this agreement"},{"type":"paragraph","runs":[{"text":"This agreement explains how I work, what my services cost, and how I collect, store and share your personal information. Please read it before your first appointment. You accept it by ticking the box at the end of this form, and your psychological service can only begin once you have."}]},{"type":"paragraph","runs":[{"text":"If anything is unclear, please ask me before you accept, or at our first session. You can withdraw your consent at any time (see \"Your agreement\" below)."}]},{"type":"paragraph","runs":[{"text":"This is version 1. If any part of my service changes, I''ll send you a new version to read and accept. I keep a record of which version you accepted and when."}]},{"type":"heading","text":"My services"},{"type":"paragraph","runs":[{"text":"I''m Ben Edwards, a psychologist registered with the Psychology Board of Australia (registration PSY0001921706) and a member of the Australian Psychological Society. Only people with this registration can call themselves psychologists."}]},{"type":"paragraph","runs":[{"text":"I offer individual therapy for adults. My main approaches are Cognitive Behaviour Therapy (CBT) and Dialectical Behaviour Therapy (DBT). Sessions last about one hour and are held either:"}]},{"type":"list","items":[[{"text":"in person at 12 Junction Street, Woollahra NSW 2025; or"}],[{"text":"by telehealth (a secure video call)."}]]},{"type":"paragraph","runs":[{"text":"At the start, I''ll explain the possible benefits and risks of therapy and the options open to you. Together we''ll set goals for our work, which may include how many sessions you''re likely to need. You can ask questions about your treatment at any time."}]},{"type":"paragraph","runs":[{"text":"If you''d like a family member or other support person involved in your care, please tell me and we''ll arrange it with your consent."}]},{"type":"heading","text":"Fees, payment and cancellations"},{"type":"paragraph","runs":[{"text":"A one-hour session costs "},{"text":"$250","bold":true},{"text":"."}]},{"type":"paragraph","runs":[{"text":"Payment.","bold":true},{"text":" I keep a card on file and charge it on the day of each session. How funding works depends on who is paying:"}]},{"type":"list","items":[[{"text":"Medicare:","bold":true},{"text":" with a referral from your GP under a Mental Health Treatment Plan, you can claim a Medicare rebate for part of the fee. I don''t bulk bill, so you pay the full fee and the rebate is paid back to you."}],[{"text":"Private health insurance:","bold":true},{"text":" you pay the full fee and claim from your insurer yourself."}],[{"text":"NDIS and SIRA (workers compensation):","bold":true},{"text":" I bill your plan manager, the National Disability Insurance Agency (NDIA, the government agency that runs the NDIS) or the insurer directly, as your plan or claim allows."}]]},{"type":"paragraph","runs":[{"text":"Cancellations.","bold":true},{"text":" If you need to cancel or change an appointment, please give me at least "},{"text":"24 hours'' notice","bold":true},{"text":". With less notice, or if you don''t attend, you''ll be charged the full session fee. Medicare and most insurers don''t pay rebates for missed sessions. Any unpaid fees need to be settled before we book further sessions."}]},{"type":"heading","text":"Contact between sessions and emergencies"},{"type":"paragraph","runs":[{"text":"For bookings, changes and other practical matters, you can contact me by [phone, text or email: to confirm]. I aim to reply within [one business day: to confirm]. Messages between sessions aren''t therapy; anything clinical is best kept for our sessions."}]},{"type":"paragraph","runs":[{"text":"I don''t provide a crisis service.","bold":true},{"text":" If you or someone else is in immediate danger, call "},{"text":"000","bold":true},{"text":" or go to your nearest hospital emergency department. For support at any hour, call Lifeline on "},{"text":"13 11 14","bold":true},{"text":" or the Suicide Call Back Service on "},{"text":"1300 659 467","bold":true},{"text":"."}]},{"type":"heading","text":"Your personal information"},{"type":"paragraph","runs":[{"text":"I handle your information under the Australian Privacy Principles in the Privacy Act 1988 (Cth) and the Health Privacy Principles in the Health Records and Information Privacy Act 2002 (NSW)."}]},{"type":"paragraph","runs":[{"text":"What I collect.","bold":true},{"text":" Your contact details, date of birth, emergency contacts, funding details (such as your Medicare, NDIS or insurance numbers) and the health professionals involved in your care. During our work I also keep notes of each session, the results of questionnaires you complete, and information others send me, such as a referral from your GP."}]},{"type":"paragraph","runs":[{"text":"How I collect it.","bold":true},{"text":" Mostly from you: in sessions, in forms like this one, and in your emails and messages. With your consent, I may also receive information from others, such as your GP, psychiatrist, insurer or lawyer."}]},{"type":"paragraph","runs":[{"text":"Why.","bold":true},{"text":" To provide you with a safe, informed psychological service, to keep the clinical records my profession requires, and to arrange payment. You don''t have to give me every piece of information, but leaving out something relevant may affect the service I can give. If you don''t want any information recorded, I may not be able to provide a service."}]},{"type":"paragraph","runs":[{"text":"How it''s stored.","bold":true},{"text":" Your records are kept in a secure electronic practice management system. Its database is stored in Australia (Sydney). Some services that support the system, such as the one that sends emails, are run by companies based overseas (for example in the United States), and the messages they handle may pass through their systems. Only I can access your records, along with the technical providers who maintain the system, and only as needed."}]},{"type":"paragraph","runs":[{"text":"How long I keep it.","bold":true},{"text":" NSW law requires me to keep your records for at least 7 years after your last session, or, if you were under 18 when they were collected, until you turn 25. After that they are securely destroyed."}]},{"type":"paragraph","runs":[{"text":"Seeing and correcting your information.","bold":true},{"text":" You can ask to see the information I hold about you, or ask me to correct it, at any time. Please ask me directly or in writing. I''ll reply in writing within 30 days. There are some legal exceptions to access, which I''ll explain if they apply."}]},{"type":"paragraph","runs":[{"text":"If something goes wrong.","bold":true},{"text":" If your information is accessed or lost without authorisation, I''ll act quickly to limit any harm. If the breach is likely to cause you serious harm, I''ll tell you and the Office of the Australian Information Commissioner, as the law requires."}]},{"type":"heading","text":"Confidentiality and its limits"},{"type":"paragraph","runs":[{"text":"What you tell me stays confidential. I will ask for your consent before I share information, for example:"}]},{"type":"list","items":[[{"text":"with a family member, guardian or carer;"}],[{"text":"with your GP, psychiatrist or other health professionals;"}],[{"text":"with your employer, or anyone paying for your sessions, such as the NDIA or an insurer;"}],[{"text":"in a written report about your assessment or treatment, such as a report to your GP, lawyer or insurer."}]]},{"type":"paragraph","runs":[{"text":"If you are referred under a Mental Health Treatment Plan, Medicare requires me to report back to your referring GP. I''ll discuss what goes into those reports with you."}]},{"type":"paragraph","runs":[{"text":"Like all psychologists, I discuss my work with experienced colleagues from time to time. When I do, I remove anything that could identify you."}]},{"type":"paragraph","runs":[{"text":"When I may share information without your consent.","bold":true},{"text":" In a few situations the law allows or requires me to:"}]},{"type":"list","items":[[{"text":"when a court orders it, for example by subpoena, or another law requires or authorises it;"}],[{"text":"when I must make a mandatory report, such as a concern about the safety of a child;"}],[{"text":"when I believe you or someone else is at serious risk of harm."}]]},{"type":"paragraph","runs":[{"text":"Where I can, I''ll talk with you first."}]},{"type":"heading","text":"Your rights, feedback and complaints"},{"type":"paragraph","runs":[{"text":"As my client, you can expect to be treated with respect, and to have your culture, beliefs and identity respected. You can expect clear information about your treatment and its costs, a professional, evidence-based service, and your information kept secure. The APS Charter for clients of APS psychologists sets out these rights in full and is attached."}]},{"type":"paragraph","runs":[{"text":"You can help by giving me accurate information about your situation, and by telling me how our work is going."}]},{"type":"paragraph","runs":[{"text":"I welcome feedback, good or bad. If you have a concern, please raise it with me first. If you''d rather not, or you aren''t satisfied with my response, you can contact:"}]},{"type":"list","items":[[{"text":"Ahpra","bold":true},{"text":" (Australian Health Practitioner Regulation Agency), about my professional conduct: 1300 419 495, ahpra.gov.au"}],[{"text":"The Office of the Australian Information Commissioner","bold":true},{"text":", about how your personal information is handled: 1300 363 992, oaic.gov.au"}],[{"text":"The Information and Privacy Commission NSW","bold":true},{"text":", about your health information under NSW law: 1800 472 679, ipc.nsw.gov.au"}]]},{"type":"heading","text":"Your agreement"},{"type":"paragraph","runs":[{"text":"Your consent lasts until you withdraw it, or until I send you a new version of this agreement because my service has changed. You can withdraw your consent at any time by telling me or writing to me. Withdrawing doesn''t undo services already provided or fees already owed. I''m happy to talk through what withdrawing would mean for you."}]},{"type":"paragraph","runs":[{"text":"By ticking the box below, you confirm that:"}]},{"type":"list","items":[[{"text":"you have read and understood this agreement, and have had the chance to ask questions;"}],[{"text":"you consent to receiving psychological services from me on these terms;"}],[{"text":"you agree to the fees, payment arrangements and cancellation policy;"}],[{"text":"you consent to your personal information being collected, stored and shared as described."}]]}]'::jsonb,
  '912dae5a2291f70e8ce98796aba2c2c1f821f094b2771da5e05c011d80e6ff29',
  true,
  NOT EXISTS (
    SELECT 1 FROM agreement_versions av
    WHERE av.practice_id = p.practice_id AND av.is_current
  )
FROM practices p
ON CONFLICT (practice_id, version_number) DO NOTHING;

INSERT INTO assessment_definitions (
  assessment_code,
  client_layout,
  template,
  formal_name,
  nickname,
  client_facing_name,
  instructions,
  scoring_enabled,
  client_completable,
  practitioner_completable,
  is_active
) VALUES (
  'AGREEMENT',
  'one_page',
  'client_form',
  'Client agreement',
  'Agreement',
  'Client agreement',
  NULL,
  false,
  true,
  false,
  true
)
ON CONFLICT (assessment_code) DO UPDATE SET
  client_layout = EXCLUDED.client_layout,
  template = EXCLUDED.template,
  formal_name = EXCLUDED.formal_name,
  nickname = EXCLUDED.nickname,
  client_facing_name = EXCLUDED.client_facing_name,
  instructions = EXCLUDED.instructions,
  scoring_enabled = EXCLUDED.scoring_enabled,
  client_completable = EXCLUDED.client_completable,
  practitioner_completable = EXCLUDED.practitioner_completable,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

INSERT INTO assessment_elements (
  assessment_definition_id,
  element_key,
  question_text,
  element_type,
  data_type,
  display_order,
  is_required,
  is_active,
  group_label,
  subgroup_label,
  parent_element_key,
  show_when_json,
  required_group_key,
  help_text,
  allow_in_person,
  list_config_json
)
SELECT
  d.assessment_definition_id,
  'ag_accept',
  'I have read this agreement and I accept it.',
  'tick',
  'text',
  1,
  true,
  true,
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  false,
  '{"requiredMessage":"Tick the box to accept the agreement."}'::jsonb
FROM assessment_definitions d
WHERE d.assessment_code = 'AGREEMENT'
ON CONFLICT (element_key) DO UPDATE SET
  assessment_definition_id = EXCLUDED.assessment_definition_id,
  question_text = EXCLUDED.question_text,
  element_type = EXCLUDED.element_type,
  data_type = EXCLUDED.data_type,
  display_order = EXCLUDED.display_order,
  is_required = EXCLUDED.is_required,
  is_active = EXCLUDED.is_active,
  group_label = EXCLUDED.group_label,
  subgroup_label = EXCLUDED.subgroup_label,
  parent_element_key = EXCLUDED.parent_element_key,
  show_when_json = EXCLUDED.show_when_json,
  required_group_key = EXCLUDED.required_group_key,
  help_text = EXCLUDED.help_text,
  allow_in_person = EXCLUDED.allow_in_person,
  list_config_json = EXCLUDED.list_config_json
WHERE assessment_elements.assessment_instance_id IS NULL;

UPDATE assessment_definitions
SET
  instructions = 'Your details help me look after you and arrange payment. The client agreement explains how they''re kept and used.',
  updated_at = NOW()
WHERE assessment_code = 'INTAKE';

COMMIT;
