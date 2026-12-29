# Round EM.1: one way to send an email

Branch `test/em-1` from `main` at `cb5b38b0c7eb70a1e9a371c28a918561c8782c83`. Pushed only. No pull request. Not merged. No migration. No shared-database writes. Made-up names only; no real email sent.

- **Built by:** Claude (Cursor was at its usage limit). Reviewed by a separate agent, which ran every sending path on the old and new code: same recipients, copies, subjects, words and counts.
- **Agreed by Ben:** Tue 29 Dec 2026: every email appears on the Communications page.

## What changed

- **One sender.** `lib/email/send-email.ts` replaces four copies. It sends, keeps the copy, stamps the appointment and writes the audit entry.
- **One document request.** `lib/email/send-document-email.ts` holds what four routes repeated. Each route now only finds its document.
- **One pre-session send.** The automatic one and the one from the send panel were two copies. Both now record a failure or a skip.
- **Communications page** gains reports, treatment plans, crisis plans, reminders, and questionnaires before and after a session, sent or failed.
- **Links.** Copies say "[link]". Older copies held `{questionnaire_link}`, which the page now also shows as "[link]".

## Behaviour that changed

- Report and plan emails use the same page layout as other emails. Before, they had no layout, and signs such as `<` were read as code.
- If an email goes but its copy can't be saved, it still says sent. Before, it said it failed, which invited a second one. An appointment still remembers it was sent, even if nothing else can be saved.
- A failed email is in the audit log as `email.failed`.
- The page's type names come from one list. "generic" now reads "General email", and "diagnostic_battery" reads "Diagnostic Assessment".

## Privacy

The Communications page now also holds the words of reports' and plans' covering emails. No attachment is kept there.

## EM.1.1: after the separate review

- **The guard** now fails any file that names a mail service or the kept emails, unless it is on a short list. 26 planted faults.
- **Links** are taken out however they are written, and so is a token on its own.
- **An own template's unfilled mark** is kept as it went, not shown as "[link]" (Known gaps).
- **If the copy can't be saved,** the log still says the email went or failed, and the appointment is stamped even if the log can't be saved.
- **The browser** can't label an email as a document or an automatic one.
- **The panel** says "Type" and "Date", because not every email uses a template or was sent.

## EM.1.2: after the recheck (nothing blocking)

- **Links:** only a run holding a token is replaced, so "N/Q/Y" and the words beside a link stay, and a very long run is quick.
- **The guard** also catches the table reached through the whole schema, passed on or by SQL, and a listed file rewriting a kept email.
- **Not changed:** on a phone the list shows date, type and status, with the rest after a tap; the list has no paging; links in older subjects aren't tidied; a failed automatic email makes two log entries (the email, and the appointment's own).
