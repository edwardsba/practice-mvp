-- DX.1: the NetSCID-5 interview and its personality interview, imported from their PDFs
-- like the SAGE-SR. Two new rows, no new column, no client data.
INSERT INTO assessment_definitions (
  assessment_code, template, formal_name, nickname, client_facing_name, instructions,
  description, scoring_enabled, client_completable, practitioner_completable, is_active
) VALUES
  ('NETSCID5', 'imported', 'Structured Clinical Interview for DSM-5', 'NetSCID-5', NULL, NULL,
   'TeleSage NetSCID-5. Completed on TeleSage''s platform by the practitioner and imported from its PDF report.',
   false, false, false, true),
  ('NETSCID5_PD', 'imported', 'Structured Clinical Interview for DSM-5 Personality Disorders', 'NetSCID-5 PD', NULL, NULL,
   'TeleSage NetSCID-5 PD. Completed on TeleSage''s platform by the practitioner and imported from its PDF report.',
   false, false, false, true)
ON CONFLICT (assessment_code) DO NOTHING;
