# IN.4c: onboarding card, agreement before the note, notifications

Agreed with Ben, 1 Jan 2027. Rules: CP-13, CP-14, PG-11.

- **Onboarding card** at the top of a client's page: welcome email, intake, agreement and, for Medicare, a referral.
- **Agreement needed** panel, in place of a new session note, from every "+ Add session note".
- **Open here** signs the practitioner out of the device, then opens the client's own page. Signing in again returns to the appointment or client.
- **Start without the agreement**, for one note, recorded.
- **Notifications** on Home.

## Changed or hidden, with Ben's yes

- The Agreement card is hidden while the Onboarding card covers it. Its "Send agreement" button is now the same pair: Send to client and Open here.
- The agreement's badge says "Needed", not "Agreement needed".
- The QR code decided on 18 Dec isn't built.

## Migration 0120

One empty column, `assessment_instances.notice_seen_at`. What was sent in before counts as seen.

## Privacy

- New: when a submission was first opened (used only by Notifications).
- New audit events: `assessment_link.opened_here`, `session_note.started_without_agreement`. Record ids only.
- A cookie the browser's scripts can't read holds the page to return to, with a record id and no name, for 12 hours or until it is used.
- The client's link is never sent to the browser by Open here.
- Home shows client names, as Today's appointments does already.
