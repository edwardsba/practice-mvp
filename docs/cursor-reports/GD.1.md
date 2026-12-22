# Round GD.1 — guards that catch the real fault, and one rule for error messages

Branch: `test/gd1-guards` from `main` at `b79f8c911ba17b391a602d9db9414c755f6dceeb`. `main` had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

### Guards and tools
- `lib/ui/guard-tools.ts` — reads TypeScript and TSX with the TypeScript parser. Finds elements and their real component (including renamed imports), attributes in braces and spreads, class names in strings, templates, `cn(…)` and constants in the same file, text, and imports. A spread of an unknown object onto a shared part is flagged.
- `lib/ui/guard-tools.selftest.ts` — the tools themselves.
- Fields, dates, details, colours, panels, confirm, viewport, client-answer, Undo, and shared-form guards now use those tools and catch the faults in the round table.
- Exceptions name the file, the component, the element, the count and the reason. Unused panel and radio whole-file allow-lists were removed where the element is gone.
- `lib/ui/guard-examples-guard.selftest.ts` — fails if a `*-guard.selftest.ts` has no broken examples.
- `lib/testing/real-db.ts` records the queries it runs. `client-decision-undo.db.selftest.ts` asserts that the first read of the interview inside every save and every Undo ends in `for update`.

### App files outside the guards
- `lib/ui/status-colours.ts` — named greys, black, white and the deceased-tree hex. Values unchanged.
- Colour call sites that used those values now import the name: dialog, sheet, side panel, PDF viewer, funding cards, interview buttons and section number, answer tags, trees, report paper, session-note paper, SAGE views and editors, report form.
- `components/shared/fields/document-text-field.tsx` — `DocumentTextField`, moved from `components/report/editable-paragraph.tsx`. Same look. Kind ordinary, alert or note. Accessible name from the heading. No `className`.
- Report document and SAGE diagnostic editor use `DocumentTextField`.
- Error paths listed in section 7 now call `messageForUser`. Validation throws `UserMessage`. `AgreementStaleError` and `LinkAlreadyUsedError` extend `UserMessage`.
- `docs/design-guide.md` — FD-14, GU-9, GU-10, CL-1, DT-4, known gaps, change log.

## 2. Completeness check

Searched for the table faults, whole-file allow-lists, grey/black/white/hex classes outside the colour file, `EditableParagraph`, and caught `.message`.

- Table faults are covered by the guards' broken examples.
- Hand-formatted dates were left alone. Files that call `toLocaleDateString`, `toLocaleString` or `toLocaleTimeString`:
  - `app/session-notes/[session_note_id]/page.tsx`
  - `app/clients/clients-table.tsx`
  - `app/clients/[client_id]/page.tsx`
  - `app/clients/[client_id]/reports/[report_id]/saved-report-view.tsx`
  - `app/clients/[client_id]/communications/communications-page-client.tsx`
  - `app/clients/[client_id]/assessments/assessments-table.tsx`
  - `app/clients/[client_id]/assessments/feedback/feedback-over-time-table.tsx`
  - `app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx`
  - `app/clients/[client_id]/treatment-plan/[plan_id]/page.tsx`
  - `components/appointments/appointment-details.tsx`
  - `components/assessments/answers/shared-practitioner-result.tsx`
  - `components/session-notes/session-note-document.tsx`
  - `components/session-notes/session-note-editor-panel.tsx`
  - `components/report/btp-results-table.tsx`
  - `components/report/report-document.tsx`
  - `components/report/results-table.tsx`
  - `components/client-background/interview-page.tsx`
  - `components/crisis-plan/crisis-plan-view.tsx`
  - `components/email/questionnaire-link-panel.tsx`
  - `components/treatment-plan/treatment-plan-view.tsx`
  - `components/treatment-plan/treatment-plan-form.tsx`
  - `lib/reports/load-background-report-source.ts`
  - `lib/reports/generate-pdf.ts`
  - `lib/reports/format-date.ts`
  - `lib/reports/generate-sage-sr-diagnostic-pdf.ts`
  - `lib/reports/generate-background-report.ts`
  - `lib/reports/background-report-prose.ts`
  - `lib/appointments/format.ts`
  - `lib/dates/format.ts`
  - `lib/assessments/stressors-summary.ts`
  - `lib/assessments/answer-rows.ts`
  - `lib/treatment-plans/generate-pdf.ts`
  - `lib/funding/format.ts`
  - `lib/appointment-types/format.ts`
  - `lib/session-notes/generate-pdf.ts`
  - `lib/client-background/interview-stressors.ts`
  - `lib/client-background/age.ts`
  - `lib/client-background/load.ts`
  - `lib/navigation/labels.ts`
  - `lib/clients/background-summary.ts`
  - `lib/clients/emergency-details-summary.ts`
  - `lib/crisis-plan/build-pdf-data.ts`
  - `lib/calendar/dates.ts`
  - `lib/email/templates.ts`
  - `lib/assessment-summary/sage-sr-introduction.ts`
  - `lib/practitioner/format.ts`
- Buttons and tables with their own look were not given new guards.

## 3. Choices and assumptions

- PDF generators are left out of the colour guard by the generator file paths, and email by the `lib/email/` folder. The reason is written once in the colour guard.
- Shared field, date and UI primitive folders are the shared parts, not page exceptions.
- Narrowing a field means a wrapper with a fractional or fixed width such as `w-1/2`. A page column `max-w-md` is not treated as a field width.
- Greys that do different jobs kept separate names even when the value is the same (`documentPaperClass` and `pdfViewerPageClass`, both `bg-white`). Overlay scrims differ: dialog `bg-black/50`, sheet `bg-black/10`, side panel `bg-black/20`. Interview selected choices use `bg-neutral-900 text-white`; the client-answer Yes/No selected look also has the dark pair `dark:bg-neutral-100 dark:text-neutral-900`. Tree ink is zinc; panel group headings are `text-slate-500`; funding uses slate.
- The SAGE exclusion clause already used the attention text colour, which is neither the red alert nor the muted note. `DocumentTextField` keeps that colour when the accessible name is "Exclusion clause", so the paragraph looks the same. Listed for Ben.
- The referral letter's additional notes have no heading. The accessible name is "Additional notes".
- Upload failures that had no fallback beside them now use "Unknown error", which was already the fallback in the same function's catch.
- Login, signature upload and agreement PDF upload have no fallback wording. Left for Ben. Listed in Known gaps.

## 4. Anything unsure

- Whether the exclusion clause should become a fourth paragraph kind.
- Whether "Additional notes" is the right accessible name for the referral letter.
- The user-message guard looks at `catch` blocks. A message copied out of a catch and returned later under another name could still slip through.
- Some older guards still prove a broken example by testing the same pattern the guard uses, rather than by calling a shared check function. Listed below.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass, about 37 seconds
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — pass
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no login). No screen layout was meant to change. DocumentTextField keeps the previous classes.
- Lock proof: removing the save lock failed with `save: the first read of the interview ends in for update`. Removing the Undo lock failed with `Undo: the first read of the interview ends in for update`. Both locks were put back.

### Broken examples and the message each gave

- visible `<input type="text">` — `components/broken.tsx: visible input`
- `<textarea>` — `components/broken.tsx: textarea`
- input with no type — `components/broken.tsx: visible input`
- `contentEditable` — `components/broken.tsx: contentEditable`
- `type={"date"}` — `components/broken.tsx: raw date or time input`
- `type={"checkbox"}` — `components/broken.tsx: type="checkbox"`
- raw `<select>` — `components/broken.tsx: raw <select`
- spread `className` on a field — `components/broken.tsx: TextField layout class`
- field in `w-1/2` — `components/broken.tsx: TextField sits in a wrapper that narrows it`
- `DetailLine as DL` with `className` — `components/broken.tsx: DetailLine was given a layout or look setting`
- spread `className` on `DetailLine` — `components/broken.tsx: DetailLine was given a layout or look setting`
- `"Phone: Not recorded"` — `components/broken.tsx: hand-written empty wording`
- radix dialog import — `components/broken.tsx: dialog or sheet primitive from radix-ui`
- `confirm(` — `components/broken.tsx: confirm(`
- `globalThis.alert(` — `components/broken.tsx: alert(`
- `text-gray-500` — `components/broken.tsx: text-gray-500`
- `bg-neutral-100` — `components/broken.tsx: bg-neutral-100`
- `bg-black` — `components/broken.tsx: bg-black`
- `text-white` — `components/broken.tsx: text-white`
- `text-[#ff0000]` — `components/broken.tsx: hex colour`
- `style={{ color: "red" }}` — `components/broken.tsx: style colour`
- `fill="rgb(255,0,0)"` — `components/broken.tsx: rgb colour | components/broken.tsx: painted fill`
- `divide-red-500` — `components/broken.tsx: divide-red-500`
- `outline-amber-300` — `components/broken.tsx: outline-amber-300`
- `decoration-blue-700` — `components/broken.tsx: decoration-blue-700`
- `shadow-red-500` — `components/broken.tsx: shadow-red-500`
- `statusColours as sc` — `components/client-background/broken-example.tsx: statusColours.client`
- `const { client } = statusColours` — `components/client-background/broken-example.tsx: statusColours.client`
- `doneChipClass` — `components/client-background/broken-example.tsx: green class under another name`
- `Client:{" "}` — `components/client-background/broken-example.tsx: "Client: " outside the one place`
- `setSavedClientDecision as z` — `lib/actions/broken-saved-alias.ts: stores a client decision outside the shared save`
- `import * as answers` then `setClientDecision` — `lib/actions/broken-star.ts: stores a client decision outside the shared save`
- `h-screen` — `components/broken.tsx: h-screen`
- `min-h-screen` — `components/broken.tsx: min-h-screen`
- caught `error.message` — `lib/broken.ts: caught error message leaves the function`
- `const { message } = error` — `lib/broken-destructure.ts: caught error message leaves the function`
- `String(error)` — `lib/broken-string.ts: caught error message leaves the function`
- guard with no broken examples — `a guard with no broken examples must fail`

Correct examples passed.

### Tests left as source searches

- Send panel, Yes/No line, assessment names, client links, client storage, answer results, prescribing doctor, page-registry back check: they still search source. They now include a broken example. They do not run application behaviour. The real Link and Undo test, and the new message test, run the real code.

## 6. Noticed outside the round

- Page headers and Buttons still have no guard in GU-9.
- Client-field decisions are still stored with `setClientDecision` outside the shared save, under that name.
- Login still shows the sign-in service's own message.

## Privacy impact

A failed save, send or PDF no longer shows a caught error's own text, which can include database or storage detail. Logs written in this round record the error type, not the message. No new field. The test database holds only made-up names.

# GD.1.1 — keep our own error wording, and close the last gaps

Branch: `test/gd1-guards` from `22e7b6c528b4b6d7911084a8c21794329a6075a8`. The branch had not moved. No migration. No database writes. Not merged to `main`.

## 1. What changed

- Plain `Error` throws in `app/`, `components/` and `lib/` became `UserMessage` or `InternalError`. The table is below.
- `lib/delete/throw-delete-failure.ts` is the delete button's step. An in-use claim and organisation keep the "Cannot delete: …" wording. The real-db test runs `deleteClaim` and `deleteOrganisation`.
- `lib/ui/plain-error-guard.selftest.ts` fails on `new Error` outside tests and `lib/testing/`.
- The user-message guard now allows a caught error only in `messageForUser`, `logError`, `instanceof`, or a throw. `unstable_rethrow` is treated as throwing again, so a Next redirect still happens.
- `lib/log-error.ts` writes the failure name and a short code. Console calls that logged an error now use it. The SAGE import dialog logs the HTTP status only.
- `DocumentTextField` has an `attention` kind. The exclusion clause passes that kind. The look is unchanged.
- Guard tools catch renamed shared parts, raw elements behind a name, style widths, partial class names, bracket colours, named style objects, browser pop-ups, raw dialogs and `@radix-ui` imports.
- The secondary button hover colour moved into `lib/ui/status-colours.ts` with the same class string.
- Design guide: DT-4, GU-9, PV-2, FD-14, change log.

## Plain errors found

59 plain `Error` throws were on the branch at the start of this round. Tests and `lib/testing/` were left alone.

| Where | Became | Screen |
| --- | --- | --- |
| `entity-delete-section.tsx` delete result | `UserMessage` via `throwDeleteFailure` | The server's "Cannot delete: …" or error wording |
| `client-status-control.tsx`, `appointment-status-control.tsx` | `UserMessage` | The server `result.error` |
| `medical-contacts-section.tsx`, emergency contact dialog and edit form | `UserMessage` | The server `result.error` |
| `membership-form.tsx`, `email-template-form.tsx` | `UserMessage` | The server `result.error` |
| `send-kinds.tsx` (3) | `UserMessage` | The link route's `error`, or the existing fallback sentence |
| Session note, report, SAGE and treatment PDF buffers, session note PDF route | `UserMessage` | `result.error` or "PDF generation failed" |
| `app/session-notes/actions.ts` | `UserMessage` | "Client not found.", "Appointment not found for this client.", "Session note not found." |
| `app/appointments/actions.ts` no-show | `UserMessage` | "Appointment not found.", "Cannot mark a cancelled appointment as no-show.", "Appointment is already marked as no-show." |
| `sage-sr-diagnostic-report-actions.ts` | `UserMessage` | "Failed to create SAGE-SR Diagnostic Report." |
| `lib/session-notes/commit.ts`, `lib/treatment-plans/commit.ts` | `UserMessage` | The existing not-found, version and date-range sentences |
| `block-mutations.ts` | `UserMessage` | "Client was not found.", "Choose which parent.", "Relationship was not found." |
| Funding, contacts, appointment types, email templates, delete utils | `UserMessage` | "Unauthorized practice access." or "Client not found." |
| `lib/agreement/accept.ts` | `UserMessage` | "Client not found for agreement acceptance." |
| Agreement PDF download | `UserMessage` | The download route still answers "The PDF couldn't be made. Please try again." |
| Crisis plan PDF store | `UserMessage` | "PDF generation failed" or "Unable to create download URL." |
| Agreement PDF upload | `InternalError` | "The PDF couldn't be made. Please try again." The storage message is not used. |
| `pdf-viewer.tsx` (3) | `InternalError` | The existing preview error state. The thrown text is not shown. |
| `practice_mismatch`, assessment names, missing element id, history event type, page registry, time interval, referral card, Resend key, Supabase admin | `InternalError` | Not shown. The caller fallback is used where there is one. |

## 2. Completeness check

Searched `app/`, `components/` and `lib/` for `new Error`, caught `.message`, `console.error`, `console.warn`, `console.log`, `window.confirm`, raw `<dialog>`, `@radix-ui`, `createElement`, and class names in square brackets.

- No plain `Error` remains outside tests and `lib/testing/`.
- Console calls remain in self-tests and in `lib/log-error.ts`.
- The personality scoring warning still names the reference item text, the disorder and the criterion. It does not include the client's response. Kept, through `logWarning`.
- Known gaps had no exclusion-clause row.

## 3. Choices and assumptions

- `unstable_rethrow` counts as throwing the caught error again. Without that, a successful save that redirects would show the send-failed sentence.
- Starting an interview that loses a unique-key race now looks up the in-progress interview instead of reading the database error code. If one is there, it is returned, as before.
- A local variable named `prompt` is not the browser prompt. The guard flags the browser global, and `window.prompt`.
- `text-[11px]` is a size. A colour inside square brackets fails, including `hover:bg-[…]`.
- The colour file may hold bracket colours. The rest of the app may not.
- Self-tests may still use `console`. The app may not.
- The secondary button hover class is the same string, now imported from the colour file.

## 4. Anything unsure

- Whether the personality warning's reference item text should stay in the log. It is instrument wording, not a client answer.
- Whether `unstable_rethrow` should stay an allowed use of a caught error.
- Agreement PDF download never showed "Unable to download agreement PDF." The route uses its own sentence.

## 5. Checks run, with results

- `npx tsc --noEmit` — pass
- `npm run test:guards` — pass, 44 seconds
- Every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts` — 165 passed
- `npx eslint .` — 23 errors, 69 warnings
- Phone width: the signed-in app could not be opened (no login). The exclusion clause keeps the same attention text class. The secondary button hover class is the same string.

### Broken examples added in this round

- plain `Error` — `lib/broken.ts: plain Error`
- assigned caught message, template, `setError`, promise catch, helper, `console.error` — `caught error used outside messageForUser, logError, instanceof or throw`
- `console.error` / `console.warn` — `lib/broken.ts: console.error`
- renamed shared part, raw element name, `createElement("input")`, style width and maxWidth, partial class, `text-[oklch(…)]`, named style colour, `window.confirm` alias, raw dialog, `@radix-ui` import

## 6. Noticed outside the round

- Login, signature upload and agreement PDF upload still have no fallback wording of their own. The agreement download route already uses a fixed sentence.
- The SAGE import dialog still puts a snippet of an unexpected response body on the screen. Only the log was changed.

## Privacy impact

Delete, save and send failures show wording we wrote. Logs record what failed, the error name and a short code, not a message, query or client value. The SAGE import log records the HTTP status only. No new field. The test database holds only made-up names.

