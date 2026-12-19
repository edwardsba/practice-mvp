-- Round IN.4b: Welcome email template for practices that do not already have one.
-- Idempotent: a second run inserts nothing. Claude reviews and applies; agents never run migrations.

INSERT INTO email_templates (
  practice_id,
  template_key,
  name,
  subject,
  message,
  has_action_button,
  action_button_label,
  is_active,
  updated_at
)
SELECT
  p.practice_id,
  'welcome',
  'Welcome',
  'Welcome to {practice_name}',
  $welcome$Hi {client_first_name},

Welcome to {practice_name}. Your first appointment is on {appointment_date} at {appointment_time}. This appointment is {appointment_location}.

Before then, please fill in a short intake form and read and accept the practice agreement. It takes about 2 minutes.

{questionnaire_link}

This link expires on {expiry_date}.

{practitioner_name}
{practice_name}$welcome$,
  true,
  'Start your intake form',
  true,
  now()
FROM practices p
WHERE NOT EXISTS (
  SELECT 1
  FROM email_templates t
  WHERE t.practice_id = p.practice_id
    AND t.template_key = 'welcome'
    AND t.is_active = true
);
