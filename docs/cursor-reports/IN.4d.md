# IN.4d: the reminder carries the outstanding forms

Agreed with Ben, 1 Jan 2027 (first decided 18 Dec 2026). Rule: CP-15.

- Two days before an appointment, a client whose intake or agreement is outstanding gets the reminder with a fresh link. Everyone else gets the reminder they get now. One email, never two.
- The second version is a template in Settings, "Appointment Reminder with Forms".
- What is left is worked out in one place, `loadFormsLeft`, also used by Open here and the Agreement needed panel.
- If the link can't be made, the ordinary reminder still goes.

Nothing was removed.

## Migration 0121

One email template for each practice. No client data is touched.

## Privacy

No new field, column or log entry. The kept copy says "[link]" in place of the link. The email names the two forms, and nothing about the client's health.
