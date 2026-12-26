# Round MS.1 — six kinds of message, one shared part

Branch `test/ms1-messages` from `main` at `80920e28ec2f124c7ec28c9c47774d7d0fae75a5`. `main` had not moved. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

### Shared parts
- `lib/ui/message-look.ts` — the only message look. Colours come from `statusColours`.
- `lib/ui/message-words.ts` — `couldNot`, `enter`, `choose`, `answerThis`, `working`, `emptyList`, and the agreed assessment and sign-in sentences.
- `components/shared/messages/` — `FieldError`, `ActionError`, `Notice`, `StatusLine`, `EmptyLine`. No `className`.
- `Field`, the date fields, and the assessment question panels draw `FieldError`.
- `ButtonRow` and `SaveRow` take the error as words and draw `ActionError`.
- `SubmitErrorLine` removed.
- `RecordList` and `DetailList` draw `EmptyLine`.

### Moved
Red lines, yellow boxes, status lines, loading lines and empty lines now use those parts. Failure and required wording now comes from `message-words.ts`. Login no longer shows which of the email or password was wrong.

### Guide
`docs/design-guide.md`: section 18 (MS-1 to MS-6), DT-4, FM-4, LS-2, AT-24, CP-6, GU-9, the DT-4 known gap removed, change log row.

### Guard
`lib/ui/message-guard.selftest.ts`, added to `npm run test:guards`.

## 2. Completeness check

Searched for `text-destructive`, `border-destructive`, `role="alert"`, `role="status"`, `statusColours.attention.soft`, `statusColours.problem.soft`, `Unable to`, `Failed to`, `Could not`, `Couldn't`, `Something went wrong`, `is required`, `Loading…`, hand-written empty lines, `alert(`, `window.confirm` and toast.

Left as they are:
- Report, letter, email, agreement, PDF and session-note document wording, including the SAGE-SR exclusion clause and alerts sentence. The alerts sentence now uses `statusColours.problem.text` so it is not `text-destructive`. The words are unchanged.
- Assessment question and answer wording, including “Nothing is required”.
- Status chips, Pre-filled, Needs detail, Not linked, Not recorded, Not answered, Not asked.
- Delete blocked reasons that start “Cannot delete:”. Those sentences are not covered by the shared helpers. Listed for Ben.
- `Unable to work` is a work-status label, not a failure message.
- Developer `InternalError` and `logError` text.

## 3. Choices and assumptions
- Assessment question panels draw `FieldError`, because they are the assessment form’s field and are not `Field`.
- `couldNot` adds “Try again.” unless a known reason is given.
- Sign-in failure is “Couldn’t sign in. Check your email and password.”
- Count line now ends with a full stop: “1 question needs an answer.”
- Empty lists use `emptyList`. “No communications recorded yet.” became “No communications yet.” “No assessment results recorded yet.” became “No assessment results yet.” “No clients yet. Add your first client to get started.” became “No clients yet.” The add action stays on the page.
- Kind 4 is only the communications opt-out notice.
- Message-guard owner files include the delete button look, the dropdown destructive variant, and the assessment question/list error outlines, because those are not the six messages and the section-card guard still reads those class strings.
- Soft colours that are not messages stay on record lists, record cards, the save highlight, caregiver and tree attention rows, and the SAGE-SR exclusion boxes.

## 4. Anything unsure
- Please check the empty-list wording changes listed above, especially the clients list sentence that lost “Add your first client to get started.”
- Please check delete “Cannot delete:” sentences, which this round did not rewrite.
- Please check MS-1: assessment question panels draw `FieldError`.
- Real signed-in forms with a failed save were not opened. There is no shared database in this environment. Login failed-save was opened.

## 5. Checks run
- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: pass
- `npm run lint`: 23 errors, 57 warnings
- Message guard: 1.3 s
- Plants: each fault was planted in a real file, caught, and put back. Files included `app/login/page.tsx`, `app/q/client-assessment-form.tsx`, `app/q/page.tsx`, `lib/actions/contacts.ts`, `lib/ui/user-message.ts`, `components/session-notes/resend-battery-button.tsx`, `components/shared/record-panel/record-panel.tsx`, `app/funding/claims/page.tsx`.

### Look
Temporary page `app/q/ms1-preview`, deleted afterwards and not committed. Login with a failed sign-in.

| Width | Preview | Login failed save | Sideways scroll |
| --- | --- | --- | --- |
| 320 | six kinds, short and long wording, error above the button | error above Sign in | no |
| 375 | same | same | no |
| 1200 | same; from 640 px the row puts Cancel then Save | error above Sign in | no |

Signed-in forms were not opened, because this environment has no shared database.

## 6. Noticed outside the round
- Delete blocked reasons still start “Cannot delete:”.
- Some empty dropdown options still say “No …”, such as “No funding approval”.
- Session-note document empty lines were left as document wording.

## Sentences changed

| File | Before | After |
| --- | --- | --- |
| `app/api/assessments/submit-form/route.ts` | Unable to submit your responses. Please try again. | Couldn’t submit your answers. Try again. |
| `app/api/assessments/submit/route.ts` | Unable to submit your responses. Please try again. | Couldn’t submit your answers. Try again. |
| `app/api/crisis-plan/send-email/route.ts` | Unable to send email. | Couldn’t send the email. Try again. |
| `app/api/email/send/route.ts` | clientId is required for this email template. | Choose a client. |
| `app/api/reports/[report_id]/send-email/route.ts` | Unable to send email. | Couldn’t send the email. Try again. |
| `app/api/sage-sr-diagnostic-reports/[report_id]/send-email/route.ts` | Unable to send email. | Couldn’t send the email. Try again. |
| `app/api/sage-sr/import/route.ts` | client_id is required. | Choose a client. |
| `app/api/session-notes/battery-email/prepare/route.ts` | appointmentId is required. | Choose an appointment. |
| `app/api/treatment-plans/[plan_id]/send-email/route.ts` | Unable to send email. | Couldn’t send the email. Try again. |
| `app/appointments/[appointment_id]/pre-session-battery-status.tsx` | Unable to send email. | Couldn’t send the email. Try again. |
| `app/appointments/actions.ts` | Unable to run appointment automations. | Couldn’t … Try again. (or a known reason) |
| `app/appointments/actions.ts` | Unable to save appointment. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/appointments/actions.ts` | Unable to delete appointment. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/appointments/page.tsx` | No appointments scheduled. | emptyList wording for that list |
| `app/clients/[client_id]/appointments/page.tsx` | No appointments scheduled. | emptyList wording for that list |
| `app/clients/[client_id]/assessments/assessments-table.tsx` | No assessment results recorded yet. | No assessment results yet. |
| `app/clients/[client_id]/assessments/feedback/feedback-over-time-table.tsx` | No feedback recorded in this range. | emptyList wording for that list |
| `app/clients/[client_id]/assessments/start/start-assessment-list.tsx` | Could not start the background interview. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/communication-preferences-card.tsx` | No communication preferences. | emptyList wording for that list |
| `app/clients/[client_id]/communications/communications-page-client.tsx` | No communications recorded yet. | No communications yet. |
| `app/clients/[client_id]/crisis-plan/actions.ts` | Unable to save crisis plan. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/crisis-plan/actions.ts` | Unable to delete crisis plan. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/emergency-contacts/actions.ts` | Name is required. | Enter a name. |
| `app/clients/[client_id]/emergency-contacts/actions.ts` | Unable to save emergency contact. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/emergency-contacts/actions.ts` | Unable to delete emergency contact. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/[report_id]/edit/actions.ts` | Unable to delete report. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/new/report-form.tsx` | Could not load a preview for the selected imports. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/page.tsx` | No reports yet. | emptyList wording for that list |
| `app/clients/[client_id]/reports/report-form-actions.ts` | Unable to save report. Client or practice not found. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/report-form-actions.ts` | Unable to build preview. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/report-form-actions.ts` | Unable to save report. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/report-form-actions.ts` | Unable to finalise report. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions.ts` | Could not read the selected imports. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions.ts` | Failed to create SAGE-SR Diagnostic Report. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions.ts` | Could not read the edited report content. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/session-notes/page.tsx` | No session notes yet. | emptyList wording for that list |
| `app/clients/[client_id]/treatment-plan/actions.ts` | Unable to save treatment plan. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/clients/[client_id]/treatment-plan/actions.ts` | Unable to delete treatment plan. | Couldn’t … Try again. (or a known reason) |
| `app/clients/actions.ts` | Unable to delete client. | Couldn’t … Try again. (or a known reason) |
| `app/clients/clients-table.tsx` | No clients yet. Add your first client to get started. | No clients yet. |
| `app/clients/clients-table.tsx` | No clients match your search. | No clients match your search. |
| `app/contacts/organisations/page.tsx` | No organisations yet. | emptyList wording for that list |
| `app/contacts/professionals/page.tsx` | No professionals yet. | emptyList wording for that list |
| `app/dashboard/page.tsx` | No appointments scheduled today. | emptyList wording for that list |
| `app/funding/approval-types/[type_id]/page.tsx` | No reporting requirements configured. | emptyList wording for that list |
| `app/funding/approval-types/page.tsx` | No funding approval types yet. | emptyList wording for that list |
| `app/funding/approvals/[approval_id]/page.tsx` | No linked appointments. | emptyList wording for that list |
| `app/funding/approvals/[approval_id]/page.tsx` | No reporting requirements configured for this approval type. | emptyList wording for that list |
| `app/funding/approvals/page.tsx` | No funding approvals yet. | emptyList wording for that list |
| `app/funding/claims/[claim_id]/page.tsx` | No funding approvals linked to this claim. | emptyList wording for that list |
| `app/funding/claims/[claim_id]/page.tsx` | No appointments linked yet. | emptyList wording for that list |
| `app/funding/claims/[claim_id]/page.tsx` | No reports yet. | emptyList wording for that list |
| `app/funding/claims/page.tsx` | No claims yet. | emptyList wording for that list |
| `app/practice/actions.ts` | Practice name is required. | Enter or Choose wording from message-words.ts |
| `app/practice/actions.ts` | Unable to create practice. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/practitioner/actions.ts` | First name is required. | Enter or Choose wording from message-words.ts |
| `app/practitioner/actions.ts` | Last name is required. | Enter or Choose wording from message-words.ts |
| `app/practitioner/page.tsx` | No availability blocks configured. | emptyList wording for that list |
| `app/reports/page.tsx` | No reports yet. | emptyList wording for that list |
| `app/session-notes/actions.ts` | Unable to save notes. | Couldn’t … Try again. (or a known reason) |
| `app/session-notes/actions.ts` | Session date is required. | Enter or Choose wording from message-words.ts |
| `app/session-notes/actions.ts` | Unable to update session date and time. | Couldn’t … Try again. (or a known reason) |
| `app/session-notes/actions.ts` | Unable to finalise session note. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/session-notes/actions.ts` | Unable to generate download links. | Couldn’t … Try again. (or a known reason) |
| `app/session-notes/actions.ts` | Unable to delete session note. Please try again. | Couldn’t … Try again. (or a known reason) |
| `app/session-notes/page.tsx` | No session notes yet. | emptyList wording for that list |
| `app/settings/appointment-types/[type_id]/page.tsx` | No fee rows configured. | emptyList wording for that list |
| `app/settings/appointment-types/page.tsx` | No appointment types yet. | emptyList wording for that list |
| `app/settings/assessments/[assessment_code]/page.tsx` | No questions configured. | emptyList wording for that list |
| `app/settings/assessments/page.tsx` | No assessment definitions found. | emptyList wording for that list |
| `app/settings/email-templates/page.tsx` | No email templates yet. | emptyList wording for that list |
| `app/settings/email-variables/page.tsx` | No email variables. | emptyList wording for that list |
| `app/settings/report-types/page.tsx` | No report types yet. | emptyList wording for that list |
| `components/appointments/appointment-details.tsx` | Unable to prepare email. | Couldn’t … Try again. (or a known reason) |
| `components/appointments/appointment-details.tsx` | No appointment type selected. | emptyList wording for that list |
| `components/appointments/appointment-details.tsx` | No funding approval linked to this appointment. | emptyList wording for that list |
| `components/assessments/form/assessment-form-core.tsx` | This question is required. | Please answer this question. |
| `components/assessments/form/client-questionnaire-form.tsx` | This question is required. | Please answer this question. |
| `components/client-background/demographics-section-panels.tsx` | Could not save. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/demographics-section.tsx` | Could not save demographics. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/demographics-section.tsx` | Could not save living situation. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/history-tree-section.tsx` | Could not save this issue. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/history-tree-section.tsx` | Could not save this entry. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/history-tree-section.tsx` | Could not add a person. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/history-tree-section.tsx` | No events | emptyList wording for that list |
| `components/client-background/interview-page.tsx` | Could not update this section. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/interview-page.tsx` | Could not confirm this section. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/medical-supervision-panel.tsx` | Could not save medical supervision. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/personal-details-panel.tsx` | Could not save personal details. | Couldn’t … Try again. (or a known reason) |
| `components/client-background/relationship-tree-section.tsx` | Could not save. | Couldn’t … Try again. (or a known reason) |
| `components/contacts/organisation-details.tsx` | No linked professionals. | emptyList wording for that list |
| `components/contacts/professional-details.tsx` | No linked referrals yet. | emptyList wording for that list |
| `components/contacts/professions-manager.tsx` | No professions yet. | emptyList wording for that list |
| `components/funding/claim-types-manager.tsx` | No claim types yet. | emptyList wording for that list |
| `components/funding/funding-approval-form.tsx` | Client is required. | Enter or Choose wording from message-words.ts |
| `components/funding/funding-approval-form.tsx` | Unable to add person. | Couldn’t … Try again. (or a known reason) |
| `components/session-notes/resend-battery-button.tsx` | Unable to send email. | Couldn’t send the email. Try again. |
| `components/shared/details/name-with-status.dom.selftest.tsx` | No clients yet. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No clients yet. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No appointments scheduled. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No professions yet. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No claim types yet. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No appointment type selected. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No appointments scheduled today. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No communications recorded yet. | No communications yet. |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No session notes yet. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No questions configured. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No reporting requirements configured for this approval type. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No professionals yet. | emptyList wording for that list |
| `components/shared/record-list/record-list.dom.selftest.tsx` | No linked appointments. | emptyList wording for that list |
| `components/shared/send-email-panel/send-kinds.tsx` | Unable to prepare email. | Couldn’t … Try again. (or a known reason) |
| `components/shared/send-email-panel/send-kinds.tsx` | Unable to create pre-session questionnaire link. | Couldn’t … Try again. (or a known reason) |
| `components/shared/send-email-panel/send-kinds.tsx` | Unable to create background questionnaire link. | Couldn’t … Try again. (or a known reason) |
| `components/shared/send-email-panel/send-kinds.tsx` | Unable to create diagnostic assessment link. | Couldn’t … Try again. (or a known reason) |
| `components/shared/send-email-panel/send-kinds.tsx` | Unable to send email. | Couldn’t send the email. Try again. |
| `components/ui/confirm-dialog.tsx` | Something went wrong. Please try again. | Couldn’t save. Try again. |
| `docs/design-guide.md` | Please answer this question. | Please answer this question. |
| `lib/actions/appointment-types.ts` | At least one fee row is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/appointment-types.ts` | Unable to parse fee rows. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/appointment-types.ts` | Unable to create appointment type. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/appointment-types.ts` | Unable to save appointment type. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/appointment-types.ts` | Unable to save appointment type. Please try again. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/appointment-types.ts` | Unable to delete appointment type. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/contacts.ts` | Profession name is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/contacts.ts` | Organisation name is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/contacts.ts` | Unable to save organisation. Please try again. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/contacts.ts` | Unable to save professional. Please try again. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/contacts.ts` | Unable to delete professional. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/contacts.ts` | Unable to delete organisation. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/email-templates.ts` | Name is required. | Enter a name. |
| `lib/actions/email-templates.ts` | Subject is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/email-templates.ts` | Message is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/email-templates.ts` | Unable to create email template. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/email-templates.ts` | Unable to delete email template. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/funding.ts` | Claim type name is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/funding.ts` | Name is required. | Enter a name. |
| `lib/actions/funding.ts` | Unable to save funding approval type. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/funding.ts` | Claim type is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/funding.ts` | Client is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/funding.ts` | Unable to save claim. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/funding.ts` | Referrer is required for Medicare claims. | Referrer is required for Medicare claims. |
| `lib/actions/funding.ts` | Unable to save funding approval. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/funding.ts` | Given name is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/funding.ts` | Unable to delete claim type. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/funding.ts` | Unable to delete funding approval type. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/funding.ts` | Unable to delete claim. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/funding.ts` | Unable to delete funding approval. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/intake-link.ts` | Could not save this link. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/practitioner-practice.ts` | Practice is required. | Enter or Choose wording from message-words.ts |
| `lib/actions/practitioner-practice.ts` | Unable to save membership. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/practitioner-practice.ts` | Unable to save membership. Please try again. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/practitioner-practice.ts` | Unable to delete membership. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/report-types.ts` | Name is required. | Enter a name. |
| `lib/actions/report-types.ts` | Unable to save report type. | Couldn’t … Try again. (or a known reason) |
| `lib/actions/report-types.ts` | Unable to delete report type. | Couldn’t … Try again. (or a known reason) |
| `lib/agreement/store-agreement-pdf.ts` | Unable to download agreement PDF. | Couldn’t … Try again. (or a known reason) |
| `lib/appointments/parse-form.ts` | Client is required. | Enter or Choose wording from message-words.ts |
| `lib/appointments/parse-form.ts` | A valid appointment date is required. | Enter or Choose wording from message-words.ts |
| `lib/appointments/parse-form.ts` | A valid appointment time is required. | Enter or Choose wording from message-words.ts |
| `lib/appointments/parse-form.ts` | Duration is required. | Enter or Choose wording from message-words.ts |
| `lib/appointments/parse-form.ts` | Mode is required. | Enter or Choose wording from message-words.ts |
| `lib/assessments/client-form-shared.ts` | This question is required. | Please answer this question. |
| `lib/assessments/create-assessment-link.ts` | Unable to create assessment link. Please try again. | Couldn’t … Try again. (or a known reason) |
| `lib/assessments/create-battery-instance.ts` | At least one valid assessment code is required. | Enter or Choose wording from message-words.ts |
| `lib/assessments/create-battery-instance.ts` | Unable to create pre-session questionnaire link. Please try again. | Couldn’t … Try again. (or a known reason) |
| `lib/assessments/create-diagnostic-battery-instance.ts` | Unable to create diagnostic assessment battery. Please try again. | Couldn’t … Try again. (or a known reason) |
| `lib/assessments/form-lists.ts` | This question is required. | Please answer this question. |
| `lib/assessments/form-rules.ts` | This question is required. | Please answer this question. |
| `lib/assessments/form-rules.ts` | Please answer at least one of these. | Please answer at least one of these. |
| `lib/assessments/practitioner-form-shared.ts` | This question is required. | Please answer this question. |
| `lib/assessments/save-practitioner-assessment.ts` | A valid date of assessment is required. | Enter or Choose wording from message-words.ts |
| `lib/assessments/submit-error-copy.ts` | Please answer this question. | Please answer this question. |
| `lib/client-background/block-mutations.ts` | Could not add the relationship. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/interview-section-8.ts` | Could not confirm the interview section. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not prepare family of origin. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save identity. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save personal details. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save medical supervision. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save living situation. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save education. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save demographics. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save occupation and financial concerns. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save relationship status. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not add this entry. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save this entry. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not remove this entry. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not add this issue. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not remove this issue. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save this issue. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save the treatment answer. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not start the background interview. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save the interview answer. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save the interview answers. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save the screening answers. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not confirm the interview section. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not save your choice. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/mutations.ts` | Could not complete the background interview. | Couldn’t … Try again. (or a known reason) |
| `lib/client-background/undo-client-decision.ts` | Could not undo this choice. | Couldn’t … Try again. (or a known reason) |
| `lib/crisis-plan/generate-pdf.ts` | Unable to create download URL. | Couldn’t … Try again. (or a known reason) |
| `lib/crisis-plans/parse-form.ts` | Date of plan is required. | Enter or Choose wording from message-words.ts |
| `lib/sage-sr/import-sage-sr-report.ts` | Could not find an Evaluation Date on this report. | Couldn’t … Try again. (or a known reason) |
| `lib/ui/record-list-guard.selftest.ts` | No clients yet. | emptyList wording for that list |
| `lib/ui/user-message.db.selftest.ts` | Name is required. | Enter a name. |
| `lib/ui/user-message.db.selftest.ts` | Unable to save emergency contact. | Couldn’t … Try again. (or a known reason) |
| `lib/ui/user-message.db.selftest.ts` | Something went wrong. Please try again. | Couldn’t save. Try again. |
