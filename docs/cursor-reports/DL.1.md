# Round DL.1 — one shared Delete

Branch `test/dl1-delete` from `main` at `27ac297777d184ef1d91001e4ba8b7d53ccdebea`. `main` had not moved. Pushed only. No pull request. Not merged. No migration. No database writes.

## 1. What changed

### Step 0
- `lib/clients/client-name-guard.selftest.ts` — `firstName.concat(" ", lastName)` now fails.
- `lib/ui/name-status-guard.selftest.ts` — a status badge is judged by what was imported, so `import { StatusBadge as SB }` fails outside an allowed place.

### Shared delete
- `lib/delete/delete-kinds.ts` — every kind a person can delete, and the button label.
- `lib/delete/delete-rules.ts` — one entry per kind: name, what blocks it, how it is removed, what goes with it, audit event. A kind with nothing to block it says `usedBy: "nothing"` and why. A missing kind is a type error.
- `lib/delete/delete-wording.ts` — shared count wording. A count of 1 uses the singular.
- `lib/delete/delete-record.ts` — `whyBlocked` and `deleteRecord`. Both take an open transaction. `deleteRecord` checks the practice, locks the row, runs the checks, removes the record and writes one audit event. A failed check blocks. `deleteClaimRecord` stays as Undo's entry and calls `deleteRecord`.
- `lib/delete/run-delete.ts` — server actions open the transaction, then refresh and redirect themselves.
- `lib/delete/why-blocked-action.ts` — the page button reads `whyBlocked`.
- `lib/delete/delete-types.ts` — result types the client button can import without the database.
- `components/entity-delete-section.tsx` — takes `kind` and `id`. It asks `whyBlocked` itself. It does not take a blocked reason.
- `lib/appointments/cascade-delete.ts` — the cascade summary can run on the same transaction.
- `lib/delete/delete-utils.ts`, `lib/funding/claim-delete.ts` — removed. The old count functions, `performSoftDelete` and every `get…DeleteStatus` are gone.

### Actions that now call the shared delete
`deleteClient`, `deleteAppointment`, `deleteSessionNote`, `deleteClaim`, `deleteClaimType`, `deleteFundingApprovalType`, `deleteFundingApproval`, `deleteAppointmentType`, `deleteReportType`, `deleteProfessional`, `deleteOrganisation`, `deleteEmailTemplate`, `deleteMembership`, `deleteEmergencyContact`, `deleteMedicalContact`, `deleteReport` (replaces `deleteReportDraft` and `deleteSimpleReport`), `deleteTreatmentPlan`, `deleteCrisisPlan`.

### Buttons that now use EntityDeleteSection
Client edit, session note, appointment form, claim edit, claim type was already on the shared section, funding approval edit, funding approval type edit, appointment type edit, report type edit, professional edit, organisation edit, treatment plan edit, crisis plan edit, report draft edit, email template form, membership form, emergency contact dialog, emergency contact edit page, medical contact dialog.

### Guards and tests
- `lib/ui/delete-guard.selftest.ts` — added to `npm run test:guards`.
- `lib/delete/delete-record.db.selftest.ts` — the real `deleteRecord` for every kind.
- `lib/ui/user-message.db.selftest.ts` — singular wording for a count of 1.
- `docs/design-guide.md` — BT-9, GU-9, change log.
- `PROJECT_MAP.md` — deletes go through `deleteRecord`.

## 2. Every kind of record

| Kind | Blocked by | Removed | Used to delete its own way |
| --- | --- | --- | --- |
| Client | 1+ active appointments, draft session notes, active approvals, crisis plans, treatment plans, claims. Reports ask again first. | Hidden | `getClientDeleteStatus`, `performSoftDelete` in `app/clients/actions.ts` |
| Appointment | Nothing. Extra confirmation when notes or assessments are attached. | Erased, with the cascade | `getAppointmentDeleteStatus` and `cascadeDeleteAppointment` in `app/appointments/actions.ts` |
| Session note | Finalised | Hidden | Own status check and `isActive: false` in `app/session-notes/actions.ts` |
| Claim | Active approvals; active appointments through those approvals | Hidden | `claim-delete.ts` |
| Claim type | Active claims of that type | Hidden | `getClaimTypeDeleteStatus` in `lib/actions/funding.ts` |
| Funding approval type | Active approvals of that type | Hidden | `getFundingApprovalTypeDeleteStatus` |
| Appointment type | Active appointments of that type | Hidden | `getAppointmentTypeDeleteStatus` |
| Report type | Approval type requirements | Hidden | `getReportTypeDeleteStatus`. This delete wrote no audit event before; it writes `report_type.deleted` now. |
| Professional | Referrer on active Medicare approvals; any client's GP, prescribing doctor or other professional | Hidden | `getProfessionalDeleteStatus` |
| Organisation | Claims; professionals who are not deleted | Hidden | `getOrganisationDeleteStatus` |
| Email template | System templates | Hidden | Own check and `isActive: false` in `lib/actions/email-templates.ts`. The form used `DeleteConfirmationButton`. |
| Membership | Nothing today | Hidden, with its hours | Own transaction in `lib/actions/practitioner-practice.ts`. The form used `DeleteConfirmationButton`. |
| Emergency contact | Nothing | Erased | Own `.delete(` in `app/clients/[client_id]/emergency-contacts/actions.ts`. Dialog and edit page used `DeleteConfirmationButton`. |
| Medical contact | Supervises one of the client's medications | Erased | Own `.delete(` in `lib/medical-contacts/mutations.ts`. The dialog used `DeleteConfirmationButton` and worked out its own reason. |
| Funding approval | Active appointments that use it | Hidden | `performSoftDelete` in `lib/actions/funding.ts`, with no check |
| Report | Finalised | Draft erased; approval link cleared | `deleteReportDraft` and `deleteSimpleReport` |
| Treatment plan | Never | Hidden | `performSoftDelete` in treatment-plan actions |
| Crisis plan | Never | Hidden | `performSoftDelete` in crisis-plan actions |

## 3. Named exceptions

These are not deleting a record in this sense:

- Removing a person, relationship or history entry in the background trees: `lib/client-background/block-mutations.ts`, `lib/client-background/mutations.ts`.
- Replacing answers when a practitioner assessment is saved again: `lib/assessments/persist-practitioner-assessment.ts`.
- Saving a crisis plan replaces that plan's emergency contacts: `lib/crisis-plans/sync-emergency-contacts.ts`.
- Saving a professional replaces organisation links: `lib/actions/contacts.ts`.
- Saving an approval type or approval replaces report rows: `lib/actions/funding.ts`.
- Saving an appointment type replaces fees: `lib/actions/appointment-types.ts`.
- Saving a new treatment or crisis plan version hides the previous version: `lib/treatment-plans/commit.ts`, `lib/crisis-plans/commit.ts`.
- Saving membership hours replaces the previous hours: `lib/actions/practitioner-practice.ts`.
- Appointment cascade deletes go with the appointment, from `deleteRecord`: `lib/appointments/cascade-delete.ts`.

## 4. Completeness check

Searched for `get…DeleteStatus`, `performSoftDelete`, `claim-delete`, `DeleteConfirmationButton`, `.delete(`, `isActive: false`, and `reportStatus: "deleted"`.

Left, because they are the named exceptions above, or they are not a record delete (`URLSearchParams.delete`, `Map.delete`).

SAGE-SR diagnostic reports have no Delete today. Professions have `isActive` and no Delete. Neither turned up as a delete a person can do, so neither was added as a kind.

## 5. Choices and assumptions

- `EntityDeleteSection` still takes the page's delete action, because each action does its own refresh and redirect. It takes nothing about blocking.
- The button waits until `whyBlocked` returns, then looks as it did. Placement is unchanged.
- A finalised report still has no Delete on the edit page. The server blocks it if Delete is called.
- Report type delete now writes an audit event, because every shared delete writes one.
- Professional client links are counted from medical contacts and from a prescribing doctor on a history event.
- Organisation professional count is active professionals linked to that organisation.
- Claim type is not blocked by approval types or appointment types of that claim type. Those links are named as not blocking today.
- Membership is not blocked by appointments or appointment types that name it. That is written in the rule for Ben.

## 6. For Ben to decide

- A claim type used by a funding approval type or an appointment type is not blocked today.
- A report type used by a saved report or an approval report link is not blocked today.
- A funding approval named on a saved report is not blocked today.
- A membership used by future appointments, or by an appointment type, is not blocked today.
- An assessment linked to a draft session note does not block deleting that note today.
- SAGE-SR diagnostic reports cannot be deleted today.

## 7. Anything unsure

- Claude should check the Delete button after the short wait while `whyBlocked` loads. Server pages used to paint the reason on the first response.
- Claude should check a medical contact that supervises a History medication. The dialog used to grey Delete only for current Medical supervision. The shared check uses both messages.
- Claude should check Undo of a claim and of a medical contact. Both now go through `deleteRecord`.

## 8. Checks run, with results

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass, including the delete guard and the real delete test.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 175 files, all pass.
- `npx eslint .` — 23 errors, 65 warnings.
- Phone-width check at 375 px — not run. The app needs a database and a signed-in practitioner, and neither is available here.
- Page registry guard passed. No page was added or moved.

## 9. Noticed outside the round

- `deleteSimpleReport` could hide a finalised report. That path is gone. Finalised reports are blocked.
- Report type delete used to write no audit event.
- Count functions used to return 0 when the query failed, so a failed check let the delete go ahead. That is closed.

# Round DL.1.1 — the rules do the checking

Continued on `test/dl1-delete` at `6742f0138c5b6271df9b6706d8de192a815d0429`. The branch had not moved. Pushed only. No pull request. Not merged. No migration. No database writes.

## What changed

- `deleteRecord` and `whyBlocked` take an optional `clientId`. Finding and locking use it. `deleteEmergencyContact` and `deleteMedicalContact` pass it and no longer compare afterwards.
- After a record is removed, `deleteRecord` returns success. A failure at that point throws, so the transaction is undone.
- `lib/delete/delete-rules.ts` now carries find, count, remove, asks-again and not-found wording. `delete-record.ts` only walks the rule.
- The medical contact rule has two entries: current medication, and medication in History, each with the wording it already had.
- The Delete button label lives once, in `DELETE_KIND_LABELS`. The rules read that list.
- A professional linked only to a deleted client can be deleted. Medical contacts and History prescribers count only clients who are not deleted.
- Deleting a draft session note with a previous version makes that previous version current again, moves its MSE and ASQ back, and the audit event names the version that came back. `repointAssessmentInstancesToNewVersion` works both ways.
- If the check cannot run, `EntityDeleteSection` shows the greyed button with "Cannot delete: the check could not be completed. Try again."
- The delete guard fails by default.

## Counts that could include a deleted client

| Count | What I found |
| --- | --- |
| Professional linked to a client, from medical contacts | Counted a deleted client. Now counts only clients who are not deleted. |
| Professional linked to a client, from a History prescriber | Same. Now counts only clients who are not deleted. |
| Professional as referrer on an active Medicare approval | An approval stays with its client. Client delete is already blocked while an approval is active, so a deleted client should not still hold an active approval. Left as it is. |
| Organisation claims | Client delete is already blocked while a claim is active. Left as it is. |
| Claim type, funding approval type, appointment type, funding approval | These count the child record's own active or not-cancelled state. Client delete is blocked while those records are active. Left as it is. |
| Client delete counts | These count that client's own records. A deleted client is not found. |
| Medical contact medication checks | These read that one client's background and History. They do not count other clients. |

## Checks

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 175 files, all pass.
- `npx eslint .` — 23 errors, 65 warnings.
- The Delete button still takes `kind` and `id` and sits where it did.
- Phone width was not checked here. The app needs a database and a signed-in practitioner.

## Unsure

- A claim with an active appointment linked through an active approval is blocked first by the approval wording. The appointment wording is still on the rule. Claude should confirm that order is what Ben wants.
- No form writes `isActive` from an Active / Inactive choice. Appointment types use `status` instead. The guard names no such `isActive` choice.

# Round DL.1.2 — one lost sentence, and two gaps in the check

Continued on `test/dl1-delete` at `b29a8efabc57031fb8652c90c60c9e5e173fbf24`. The branch had not moved. Pushed only. No pull request. Not merged. No migration. No database writes.

## What changed

- The client rule's asks-again warning is again: This client has reports on file. You must type the word "DELETE" below to confirm you understand this action cannot be undone.
- `DeleteConfirmationButton` no longer holds a copy of that sentence. Extra confirmation requires `confirmationMessage`.
- The refusal when Delete is asked without that confirmation stays "Extra confirmation required: this client has reports on file." in `lib/delete/delete-wording.ts`. An appointment asked without confirmation uses the matching refusal already in that file.
- `delete-record.db.selftest.ts` checks the exact client and appointment asks-again warnings, and the client refusal.
- The delete guard fails a delete action used anywhere in a page or component except as `EntityDeleteSection`'s `deleteAction`, or inside the function passed as that action. Background tree deletes are named, each with a reason: they are not the shared Delete.
- The delete guard fails a status of "deleted" held in a constant.
- The email template form now calls `deleteEmailTemplate` inside the function passed as `deleteAction`. It used to call it from `handleDelete`.

## Checks

- `npx tsc --noEmit` — pass.
- `npm run test:guards` — pass.
- `npm run build` — pass.
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts` — 175 files, all pass.
- `npx eslint .` — 23 errors, 65 warnings.
- Phone width was not checked here. The app needs a database and a signed-in practitioner.

## Choices

- The placement check reads `.tsx` files in `app/` and `components/`. Server action files define the delete actions and call the shared delete. Background tree deletes are listed because they are not passed to `EntityDeleteSection`.
