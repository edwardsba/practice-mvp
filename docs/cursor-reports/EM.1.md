# Round EM.1: one way to send an email

Branch `test/em-1` from `main` at `cb5b38b0c7eb70a1e9a371c28a918561c8782c83`. Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names only; no real email sent.

- **Built by:** Claude (Cursor was at its usage limit). To be reviewed by a separate agent.
- **Agreed by Ben:** Tue 29 Dec 2026: every email appears on the Communications page.

## What changed

- **One sender.** `lib/email/send-email.ts` replaces four copies. It sends, keeps the copy, stamps the appointment and writes the audit entry.
- **One document request.** `lib/email/send-document-email.ts` holds what four routes repeated. Each route now only finds its document.
- **One pre-session send.** The automatic one and the one from the send panel were two copies. Both now record a failure or a skip.
- **Communications page** gains reports, treatment plans, crisis plans, reminders, and questionnaires before and after a session, sent or failed.
- **Links.** Copies say "[link]". Older copies held `{questionnaire_link}`, which the page now also shows as "[link]".

## Behaviour that changed

- Report and plan emails use the same page layout as other emails. Before, they had no layout, and signs such as `<` were read as code.
- If an email goes but its copy can't be saved, it still says sent. Before, it said it failed, which invited a second one. An appointment still remembers it was sent.
- A failed email is in the audit log as `email.failed`.
- The page's type names come from one list. "generic" now reads "General email", and "diagnostic_battery" reads "Diagnostic Assessment".

## Privacy

The Communications page now also holds the words of reports' and plans' covering emails. No attachment is kept there.
