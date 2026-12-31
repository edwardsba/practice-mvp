-- SN.1: a BTP can be completed on screen with the client, as the PHQ-9 can (AS-7).
-- One row: the BTP's definition. No client data.
UPDATE assessment_definitions
   SET practitioner_completable = true, updated_at = now()
 WHERE assessment_code = 'BTP' AND practitioner_completable = false;
