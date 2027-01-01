-- IN.4d: the reminder that goes 2 days before an appointment while the client still has their
-- intake or agreement to do (CP-15). One editable template for each practice without one.
-- Running it again adds nothing. No client data is touched.
INSERT INTO email_templates (
  practice_id, template_key, name, subject, message,
  has_action_button, action_button_label, is_active, updated_at
)
SELECT
  p.practice_id,
  'appointment_reminder_forms',
  'Appointment Reminder with Forms',
  'Appointment reminder, and a form to complete',
  $reminder$Dear {client_first_name},

This is a quick reminder that you have an appointment with {practitioner_name} on {appointment_date} at {appointment_time}.

Before then, please complete {outstanding_forms}. It takes about 2 minutes.

{questionnaire_link}

This link expires on {expiry_date}.

This appointment location is {appointment_location}.

If you have any issues, please do not hesitate to contact us.

Yours Sincerely,

{practitioner_name}
{practice_name}$reminder$,
  true,
  'Complete your forms',
  true,
  now()
FROM practices p
WHERE NOT EXISTS (
  SELECT 1
  FROM email_templates t
  WHERE t.practice_id = p.practice_id
    AND t.template_key = 'appointment_reminder_forms'
);
