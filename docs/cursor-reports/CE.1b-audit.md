# Round CE.1b.0 — Audit: how dates and times are shown

Branch: `test/ce1b0-date-audit`, from `main` at `56c4866`.
**Audit only.** This commit adds this report and `.cursor/rules/round-notes.mdc`. No application code was changed. No database access.

The target helpers are the ones in `lib/dates/format.ts` on `test/ce1a-date-fields`: `formatDate`, `formatDateTime`, `formatTime`, `formatMonth`, `formatFlexibleDate`, `formatAge`, `formatAgeInSentence`, `formatRange`. That file is not on this branch. It was read there and not changed.

DT-1 on this `main` is: a date is `28 Nov 2026`; date and time is `28 Nov 2026, 2:30 pm`; a month is `Nov 2026`; a partial date is `2019 · Mar 2019 · about age 25`; age is `51` or `aged 51 years`. `main` has no Range row. The CE.1a design guide adds one: `3 Feb – 30 Jun 2026`. The CE.1a partial-date example uses `~25`, while this `main` still says `about age 25`.

## 1. Every place a date, time, month, age or range is shown

One row per display site. Examples are the format the code produces, not live client data. Helper definition lines are in section 2.

| File and line | What it shows | How it is built today | Format, with an example | DT-1 helper | Unusual |
| --- | --- | --- | --- | --- | --- |
| `app/appointments/page.tsx:117` | appointment date in the appointments list | `{formatAppointmentDate(appointment.appointmentDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/appointments/page.tsx:122` | appointment time in the appointments list | `{formatAppointmentTime(appointment.appointmentTime)}` | 2:30 pm | formatTime | — |
| `app/clients/[client_id]/appointments/page.tsx:132` | appointment date on the client appointments list | `{formatAppointmentDate(appointment.appointmentDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/clients/[client_id]/appointments/page.tsx:137` | appointment time on the client appointments list | `{formatAppointmentTime(appointment.appointmentTime)}` | 2:30 pm | formatTime | — |
| `app/clients/[client_id]/client-summary-menu.tsx:178` | session note date in the client summary menu | `{formatSessionNoteDate(link.sessionDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/clients/[client_id]/communications/communications-page-client.tsx:196` | sent date and time in the communications table | `<TableCell>{formatTableDate(communication.sentAt)}</TableCell>` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `app/clients/[client_id]/communications/communications-page-client.tsx:225` | sent date in the communication panel title | `Communication — {formatTitleDate(selectedCommunication.sentAt)}` | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/communications/communications-page-client.tsx:238` | sent date and time in the communication panel | `value={formatSentAt(selectedCommunication.sentAt)}` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `app/clients/[client_id]/page.tsx:232` | crisis plan date on the client page | `const crisisPlanLabel = formatCrisisPlanSummary(activeCrisisPlan)` | 28 November 2026 | formatDate | long month |
| `app/clients/[client_id]/page.tsx:288` | next appointment date on the client page | `{formatAppointmentDate(nextAppointment.appointmentDate)} at{" "}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/clients/[client_id]/page.tsx:289` | next appointment time on the client page | `{formatAppointmentTime(nextAppointment.appointmentTime)}` | 2:30 pm | formatTime | — |
| `app/clients/[client_id]/reports/[report_id]/saved-report-view.tsx:61` | funding approval start on the saved report | `? ` — Started ${formatDisplayDate(fundingApproval.startDate)}`` | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/reports/new/report-form.tsx:948` | appointment date in the new report form | `{formatAppointmentDate(appt.appointmentDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/clients/[client_id]/reports/new/report-form.tsx:951` | appointment time in the new report form | `{formatAppointmentTime(appt.appointmentTime)}` | 2:30 pm | formatTime | — |
| `app/clients/[client_id]/reports/new/report-form.tsx:1321` | SAGE-SR evaluation date in the new report form | `<span>{formatAppointmentDate(option.evaluationDate)}</span>` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/clients/[client_id]/reports/page.tsx:132` | funding approval start in the client reports list | `? formatDisplayDate(row.fundingApprovalStartDate)` | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/reports/page.tsx:233` | report date in the client reports list | `? formatDisplayDate(report.reportDate)` | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/reports/sage-sr/[report_id]/page.tsx:147` | SAGE-SR report date | `{formatDisplayDate(report.reportDate)}` | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/results/[result_id]/page.tsx:1124` | assessment date on the results page | `{formatNavDate(result.assessmentDate)}` | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/session-notes/page.tsx:123` | session date in the client session notes list | `{formatSessionNoteDate(note.sessionDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/clients/[client_id]/session-notes/page.tsx:128` | session time in the client session notes list | `{formatSessionNoteTime(note.sessionTime)}` | 2:30 pm | formatTime | — |
| `app/clients/clients-table.tsx:126` | next appointment date and time in the client list | `? `${formatAppointmentDate(client.nextAppointmentDate)} at ${formatAppointmentTime(client.nextAppointmentTime)}`` | 2:30 pm | formatTime | adds a weekday; DT-1 date has no weekday |
| `app/dashboard/page.tsx:53` | today's date on the dashboard | `{formatCalendarPeriodLabel("day", todayDateString())}` | Saturday, 28 November 2026 | none — calendar chrome | calendar heading, not a DT-1 date |
| `app/dashboard/page.tsx:82` | appointment time on the dashboard | `{formatAppointmentTime(appt.appointmentTime)} —{" "}` | 2:30 pm | formatTime | — |
| `app/funding/approvals/[approval_id]/page.tsx:179` | approval date range on the approval page | `? ` (${formatDisplayDate(approval.startDate)} – ${formatDisplayDate(approval.endDate)})`` | 28 Nov 2026 | formatDate | — |
| `app/funding/approvals/[approval_id]/page.tsx:241` | approval start date | `{formatDisplayDate(approval.startDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/approvals/[approval_id]/page.tsx:247` | approval end date | `{formatDisplayDate(approval.endDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/approvals/[approval_id]/page.tsx:363` | appointment date on the approval page | `{formatAppointmentDate(appointment.appointmentDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/funding/approvals/[approval_id]/page.tsx:371` | appointment time on the approval page | `{formatAppointmentTime(appointment.appointmentTime)}` | 2:30 pm | formatTime | — |
| `app/funding/approvals/page.tsx:80` | approval start in the approvals list | `{formatDisplayDate(approval.startDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/approvals/page.tsx:85` | approval end in the approvals list | `{formatDisplayDate(approval.endDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/claims/[claim_id]/page.tsx:124` | Medicare expiry on the claim page | `{displayValue(formatMedicareExpiry(claim.medicareExpiry))}` | Mar 2027 | formatMonth | — |
| `app/funding/claims/[claim_id]/page.tsx:178` | claim start date | `{formatDisplayDate(claim.startDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/claims/[claim_id]/page.tsx:184` | claim end date | `{formatDisplayDate(claim.endDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/claims/[claim_id]/page.tsx:231` | approval start on the claim page | `{formatDisplayDate(approval.startDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/claims/[claim_id]/page.tsx:289` | appointment date on the claim page | `{formatAppointmentDate(appointment.appointmentDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/funding/claims/[claim_id]/page.tsx:293` | appointment time on the claim page | `{formatAppointmentTime(appointment.appointmentTime)}` | 2:30 pm | formatTime | — |
| `app/funding/claims/[claim_id]/page.tsx:350` | report created date on the claim page | `{formatDisplayDate(` | 28 Nov 2026 | formatDate | createdAt sliced to a UTC date before formatting |
| `app/funding/claims/page.tsx:76` | claim start in the claims list | `{formatDisplayDate(claim.startDate)}` | 28 Nov 2026 | formatDate | — |
| `app/funding/claims/page.tsx:81` | claim end in the claims list | `{formatDisplayDate(claim.endDate)}` | 28 Nov 2026 | formatDate | — |
| `app/practitioner/page.tsx:120` | calendar start time on the practitioner page | `{formatTimeForDisplay(profile.calendarStartTime)} –{" "}` | 2:30 pm | formatTime | — |
| `app/practitioner/page.tsx:121` | calendar end time on the practitioner page | `{formatTimeForDisplay(profile.calendarEndTime)}` | 2:30 pm | formatTime | — |
| `app/practitioner/page.tsx:203` | availability start time | `{formatTimeForDisplay(block.startTime)}` | 2:30 pm | formatTime | — |
| `app/practitioner/page.tsx:206` | availability end time | `{formatTimeForDisplay(block.endTime)}` | 2:30 pm | formatTime | — |
| `app/q/client-assessment-form.tsx:698` | date of birth in the intake date check | `description={`We have ${formatDobLong(intakeOnFile?.dateOfBirth ?? "")} on file. You've entered ${formatDobLong(dobPrompt?.value ?? "")}.`}` | 28 November 2026 | formatDate | long month |
| `app/reports/page.tsx:74` | report date in the reports list | `? formatDisplayDate(report.reportDate)` | 28 Nov 2026 | formatDate | — |
| `app/session-notes/[session_note_id]/page.tsx:94` | session date in the session note header | `subheading={formatSessionNoteDate(note.sessionDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/session-notes/[session_note_id]/page.tsx:288` | crisis plan date on the session note | `{formatSessionNoteDate(viewContext.crisisPlan.dateOfPlan)})` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/session-notes/[session_note_id]/page.tsx:308` | treatment plan start on the session note | `{formatSessionNoteDate(viewContext.treatmentPlan.startDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/session-notes/page.tsx:102` | session date in the session notes list | `{formatSessionNoteDate(note.sessionDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `app/session-notes/page.tsx:107` | session time in the session notes list | `{formatSessionNoteTime(note.sessionTime)}` | 2:30 pm | formatTime | — |
| `app/settings/appointment-types/[type_id]/page.tsx:151` | fee start date | `<TableCell>{formatDisplayDate(fee.startDate)}</TableCell>` | 28 Nov 2026 | formatDate | — |
| `app/settings/appointment-types/[type_id]/page.tsx:154` | fee end date | `formatDisplayDate(fee.endDate)` | 28 Nov 2026 | formatDate | — |
| `components/appointments/appointment-details.tsx:56` | appointment detail date or time | `return formatDisplayDate(datePart)` | 28 Nov 2026 | formatDate | — |
| `components/appointments/appointment-details.tsx:69` | appointment date and time helper | `return `${formatDisplayDate(date)} at ${formatAppointmentTime(time)}`` | 28 Nov 2026 at 2:30 pm | formatDate and formatTime | joined with at, not the DT-1 comma form |
| `components/appointments/appointment-details.tsx:158` | appointment detail date or time | `subheading={formatAppointmentDateTime(` | 28 Nov 2026 at 2:30 pm | formatDate and formatTime | date and time joined with at, not the DT-1 comma form |
| `components/appointments/appointment-details.tsx:210` | appointment detail date or time | `{formatAppointmentDateTime(` | 28 Nov 2026 at 2:30 pm | formatDate and formatTime | date and time joined with at, not the DT-1 comma form |
| `components/appointments/appointment-details.tsx:318` | appointment detail date or time | `{formatDisplayDate(appointment.fundingApprovalStartDate)}` | 28 Nov 2026 | formatDate | — |
| `components/appointments/appointment-details.tsx:347` | appointment detail date or time | `{formatAutomationTimestamp(appointment.cancelledAt)}` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `components/appointments/appointment-details.tsx:364` | appointment detail date or time | `? `Reminder sent: ${formatAutomationTimestamp(appointment.reminderSentAt)}`` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `components/appointments/appointment-details.tsx:377` | appointment detail date or time | `? `Pre-session battery sent: ${formatAutomationTimestamp(appointment.preSessionBatterySentAt)}`` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `components/appointments/appointment-details.tsx:392` | appointment detail date or time | `? `Post-session feedback sent: ${formatAutomationTimestamp(appointment.postSessionSentAt)}`` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `components/appointments/appointment-details.tsx:402` | appointment detail date or time | `Sent {formatWelcomeSentDate(current.welcomeEmailSentAt)}` | 28 Nov 2026 | formatDate | — |
| `components/assessments/form/assessment-details-card.tsx:51` | assessment date on the details card | `const dateLabel = formatNavDate(assessmentDate) // assessmentDate` | 28 Nov 2026 | formatDate | — |
| `components/calendar/calendar-controls.tsx:35` | calendar heading or time slot | `const periodLabel = formatCalendarPeriodLabel(view, anchorDate)` | Saturday, 28 November 2026 | none — calendar chrome | calendar heading, not a DT-1 date |
| `components/calendar/calendar-timed-grid.tsx:196` | calendar heading or time slot | `{isDayView ? formatDayFullLabel(day) : formatDayShortLabel(day)}` | Saturday, 28 November 2026 | none — calendar chrome | calendar heading, not a DT-1 date |
| `components/calendar/calendar-timed-grid.tsx:216` | calendar heading or time slot | `{formatSlotLabel(slot)}` | 2:30 pm | formatTime | — |
| `components/client-background/current-stressors-section.tsx:46` | stressors result date | `? formatStressorsDate(latestStressors.assessmentDate)` | 28 Nov 2026 | formatDate | — |
| `components/client-background/demographics-section.tsx:437` | previous job dates | `const start = formatPartialDateLabel(job.started)` | Mar 2019 or 4 Jun 2010 | formatFlexibleDate | — |
| `components/client-background/demographics-section.tsx:438` | previous job dates | `const end = formatPartialDateLabel(job.ended)` | Mar 2019 or 4 Jun 2010 | formatFlexibleDate | — |
| `components/client-background/history-section.tsx:609` | history date | `const formatted = formatPartialWhen(entry.startPrecision, entry.startValue)` | Mar 2019 or 4 Jun 2010 | formatFlexibleDate | — |
| `components/client-background/history-section.tsx:663` | history date | `<ReadOnlyField label="Start" value={formatPartialWhen(draft.startPrecision, draft.startValue)} />` | Mar 2019 or 4 Jun 2010 | formatFlexibleDate | — |
| `components/client-background/history-section.tsx:667` | history date | `value={draft.resolvedOrOngoing === "ongoing" ? "Left blank — ongoing" : formatPartialWhen(draft.endPrecision, draft.endValue)}` | Mar 2019 or 4 Jun 2010 | formatFlexibleDate | — |
| `components/client-background/history-section.tsx:683` | history date | `value={formatPartialWhen(draft.abstinentSincePrecision, draft.abstinentSinceValue)}` | Mar 2019 or 4 Jun 2010 | formatFlexibleDate | — |
| `components/client-background/history-tree-section.tsx:935` | history date | `const when = formatPartialWhen(precision, value)` | Mar 2019 or 4 Jun 2010 | formatFlexibleDate | — |
| `components/client-background/interview-page.tsx:294` | interview date | `const received = selfReport ? formatReceived(selfReport.assessmentDate) : ""` | 28 Nov 2026 | formatDate | — |
| `components/client-background/interview-page.tsx:316` | interview date | `? formatStressorsDate(latestClientStressors.assessmentDate)` | 28 Nov 2026 | formatDate | — |
| `components/contacts/professional-details.tsx:196` | referral start on the professional page | `? formatDisplayDate(referral.dateStart)` | 28 Nov 2026 | formatDate | — |
| `components/crisis-plan/crisis-plan-view.tsx:91` | date or time shown by this line | `<dd className="font-medium">{formatDisplayDate(plan.dateOfPlan)}</dd>` | 28 November 2026 | formatDate | long month |
| `components/email/questionnaire-link-panel.tsx:52` | questionnaire link expiry | `Expires: {formatExpiry(expiresAt)}` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `components/funding/claims-funding-page.tsx:146` | approval dates on the funding card | `approval.startDate ? formatDisplayDate(approval.startDate) : null,` | 28 Nov 2026 | formatDate | — |
| `components/funding/claims-funding-page.tsx:147` | approval dates on the funding card | `approval.endDate ? formatDisplayDate(approval.endDate) : "open",` | 28 Nov 2026 | formatDate | — |
| `components/report/btp-results-table.tsx:80` | date or time shown by this line | `<td className={tdClassName}>{formatShortDate(row.date)}</td>` | 28 Nov 2026 | formatDate | — |
| `components/report/report-document.tsx:116` | date on the report preview | `{formatDisplayDate(snapshot.reportDate)}` | 28 November 2026 | formatDate | long month |
| `components/report/report-document.tsx:167` | date on the report preview | `{formatDisplayDate(snapshot.client.dateOfBirth)}` | 28 November 2026 | formatDate | long month |
| `components/report/report-document.tsx:177` | date on the report preview | `{formatDisplayDate(snapshot.fundingApproval.startDate)}` | 28 November 2026 | formatDate | long month |
| `components/report/report-document.tsx:195` | date on the report preview | `{formatShortDate(snapshot.dateRangeStart)} –{" "}` | 28 Nov 2026 | formatDate | — |
| `components/report/report-document.tsx:196` | date on the report preview | `{formatShortDate(snapshot.dateRangeEnd)}` | 28 Nov 2026 | formatDate | — |
| `components/report/report-document.tsx:591` | date on the report preview | `<p>Date of birth: {formatDisplayDate(snapshot.client.dateOfBirth)}</p>` | 28 November 2026 | formatDate | long month |
| `components/report/report-document.tsx:599` | date on the report preview | `<p>Approval date: {formatDisplayDate(fa.startDate)}</p>` | 28 November 2026 | formatDate | long month |
| `components/report/results-table.tsx:68` | date or time shown by this line | `<td className={tdClassName}>{formatShortDate(row.date)}</td>` | 28 Nov 2026 | formatDate | — |
| `components/report/results-table.tsx:130` | date or time shown by this line | `<td className={tdClassName}>{formatShortDate(row.date)}</td>` | 28 Nov 2026 | formatDate | — |
| `components/session-notes/export-session-notes-button.tsx:45` | session note date or time | `{formatSessionNoteDate(link.sessionDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `components/session-notes/session-date-time-editor.tsx:46` | session note date or time | `{formatSessionNoteDate(currentDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `components/session-notes/session-date-time-editor.tsx:47` | session note date or time | `{currentTime ? `, ${formatSessionNoteTime(currentTime)}` : ""}` | 2:30 pm | formatTime | — |
| `components/session-notes/session-date-time-editor.tsx:92` | session note date or time | `{formatAppointmentTime(option)}` | 2:30 pm | formatTime | — |
| `components/session-notes/session-note-actions.tsx:54` | session note date or time | `{formatSessionNoteDate(sessionDate)}` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `components/session-notes/session-note-actions.tsx:55` | session note date or time | `{sessionTime ? `, ${formatSessionNoteTime(sessionTime)}` : ""}` | 2:30 pm | formatTime | — |
| `components/session-notes/session-note-document.tsx:100` | session note date or time | `? `v${crisisPlan.versionNumber}, ${formatSessionNoteDate(crisisPlan.dateOfPlan)}`` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `components/session-notes/session-note-document.tsx:214` | session note date or time | `{formatDob(dateOfBirth)})` | 28 November 2026 | formatDate | long month |
| `components/session-notes/session-note-document.tsx:218` | session note date or time | `{formatSessionNoteDate(sessionDate)}, {formatSessionNoteTime(sessionTime)}` | 2:30 pm | formatTime | adds a weekday; DT-1 date has no weekday |
| `components/shared/send-email-panel/send-kinds.tsx:606` | date or time filled into an email | `expiry_date: formatQuestionnaireExpiryDate(new Date(linkData.expires_at)),` | 28 November 2026 | formatDate | long month |
| `components/treatment-plan/treatment-plan-view.tsx:106` | date or time shown by this line | `<dd className="font-medium">{formatDisplayDate(plan.startDate)}</dd>` | 28 November 2026 | formatDate | long month |
| `components/treatment-plan/treatment-plan-view.tsx:110` | date or time shown by this line | `<dd className="font-medium">{formatDisplayDate(plan.endDate)}</dd>` | 28 November 2026 | formatDate | long month |
| `components/treatment-plan/treatment-plan-view.tsx:127` | date or time shown by this line | `{formatDisplayDate(plan.diagnosisReportDate)}` | 28 November 2026 | formatDate | long month |
| `components/treatment-plan/treatment-plan-view.tsx:201` | suicide attempt date on the treatment plan | `{formatAttemptDate(attempt)}` | 4 March 2019 | formatFlexibleDate | long month names |
| `components/treatment-plan/treatment-plan-view.tsx:227` | date or time shown by this line | `{formatDisplayDate(crisisPlanSummary.dateOfPlan)}` | 28 November 2026 | formatDate | long month |
| `lib/agreement/card-state.ts:42` | agreement acceptance date and time | `primaryLine: `Version ${input.latestAcceptance.versionNumber}, ${formatAgreementAcceptedAt(input.latestAcceptance.acceptedAt)}${draftSuffix}`,` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `lib/agreement/card-state.ts:57` | agreement acceptance date and time | `secondaryLine: `Version ${input.latestAcceptance.versionNumber} accepted ${formatAgreementAcceptedAt(input.latestAcceptance.acceptedAt)}`,` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `lib/agreement/generate-agreement-pdf.ts:179` | agreement acceptance date and time | `const acceptedOn = formatAgreementAcceptedAt(acceptance.acceptedAt)` | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `lib/appointments/prepare-battery-email.ts:134` | date or time filled into an email | `const previewExpiryDate = formatQuestionnaireExpiryDate(` | 28 November 2026 | formatDate | long month |
| `lib/appointments/prepare-battery-email.ts:143` | date or time filled into an email | `appointment_date: formatAppointmentDate(row.appointmentDate),` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `lib/appointments/prepare-battery-email.ts:144` | date or time filled into an email | `appointment_time: formatAppointmentTime(row.appointmentTime),` | 2:30 pm | formatTime | — |
| `lib/appointments/run-automations.ts:216` | date or time filled into an email | `appointment_date: formatAppointmentDate(row.appointmentDate),` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `lib/appointments/run-automations.ts:217` | date or time filled into an email | `appointment_time: formatAppointmentTime(row.appointmentTime),` | 2:30 pm | formatTime | — |
| `lib/assessment-summary/crisis-plan-summary.ts:11` | crisis plan date in the report sentence | `return `${clientFirstName} has a crisis plan in place, dated ${formatShortDate(crisisPlanDate)}.`` | 28 Nov 2026 | formatDate | — |
| `lib/assessments/stressors-summary.ts:187` | stressors result date | `const base = formatStressorsDate(entry.assessmentDate)` | 28 Nov 2026 | formatDate | — |
| `lib/client-background/interview-section-1-4-facts.ts:43` | interview fact date | `s1_dob: [formatDobWithAge(input.dateOfBirth, input.ageLabel)],` | 28 November 2026 | formatDate | shows the raw date of birth |
| `lib/client-background/interview-section-1-4-facts.ts:75` | interview fact date | `const expiry = formatMedicareExpiry(claim.medicareExpiry)` | Mar 2027 | formatMonth | — |
| `lib/client-background/interview-section-1-4-facts.ts:79` | interview fact date | `const dates = [formatDisplayDate(claim.startDate), formatDisplayDate(claim.endDate)]` | 28 Nov 2026 | formatDate | — |
| `lib/client-background/interview-section-1-4-facts.ts:114` | interview fact date | `const dates = [formatDisplayDate(claim.startDate), formatDisplayDate(claim.endDate)]` | 28 Nov 2026 | formatDate | — |
| `lib/client-background/interview-section-rows.ts:345` | interview fact date | `const dobText = formatDobWithAge(input.contact.dateOfBirth, input.ageLabel)` | 28 November 2026 | formatDate | shows the raw date of birth |
| `lib/clients/emergency-details-summary.ts:38` | crisis plan date on the client page | `const date = formatLongDate(plan.dateOfPlan)` | 28 November 2026 | formatDate | — |
| `lib/clients/stressors-summary.ts:24` | stressors result date | `const dateLabel = formatStressorsDate(latest.assessmentDate)` | 28 Nov 2026 | formatDate | — |
| `lib/crisis-plan/build-pdf-data.ts:64` | crisis plan date in the PDF data | `dateOfPlan: formatPdfDate(plan.dateOfPlan),` | 28 November 2026 | formatDate | — |
| `lib/email/link-response.ts:33` | date or time filled into an email | `expiry_date: formatQuestionnaireExpiryDate(data.expiresAt),` | 28 November 2026 | formatDate | long month |
| `lib/email/link-response.ts:35` | date or time filled into an email | `? { appointment_date: formatAppointmentDate(data.appointmentDate) }` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `lib/email/link-response.ts:38` | date or time filled into an email | `? { appointment_time: formatAppointmentTime(data.appointmentTime) }` | 2:30 pm | formatTime | — |
| `lib/navigation/page-registry.ts:635` | back-arrow date label | `datedRecordLabel("appointment", data.appointmentDate),` | 28 Nov 2026 | formatDate | — |
| `lib/navigation/page-registry.ts:649` | back-arrow date label | `datedRecordLabel("session note", data.sessionNoteDate),` | 28 Nov 2026 | formatDate | — |
| `lib/navigation/page-registry.ts:662` | back-arrow date label | `ownLabel: (data) => datedRecordLabel("result", data.resultDate),` | 28 Nov 2026 | formatDate | — |
| `lib/navigation/page-registry.ts:675` | back-arrow date label | `ownLabel: (data) => datedRecordLabel("report", data.reportDate),` | 28 Nov 2026 | formatDate | — |
| `lib/navigation/page-registry.ts:688` | back-arrow date label | `ownLabel: (data) => datedRecordLabel("report", data.reportDate),` | 28 Nov 2026 | formatDate | — |
| `lib/navigation/page-registry.ts:825` | back-arrow date label | `datedRecordLabel("appointment", data.appointmentDate)` | 28 Nov 2026 | formatDate | — |
| `lib/navigation/page-registry.ts:853` | back-arrow date label | `label: backLabel(datedRecordLabel("report", data.reportDate)),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-background-report.ts:472` | date in the background report | `text: `Clinical interview, ${displayDate(date)}.`,` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-background-report.ts:480` | date in the background report | `const parts = [name, profession, date ? displayDate(date) : ""].filter(Boolean)` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-background-report.ts:500` | if (referral.referralDate?.trim()) line += `, on ${displayDate(referral.referralDate)}` | `if (referral.referralDate?.trim()) line += `, on ${displayDate(referral.referralDate)}`` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:260` | date on a report PDF | `doc.text(formatDisplayDate(snapshot.reportDate), PAGE_MARGIN, doc.y)` | 28 November 2026 | formatDate | long month |
| `lib/reports/generate-pdf.ts:286` | date on a report PDF | `doc.text(`Date of birth: ${formatDisplayDate(snapshot.client.dateOfBirth)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/reports/generate-pdf.ts:298` | date on a report PDF | `doc.text(`Approval date: ${formatDisplayDate(fa.startDate)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/reports/generate-pdf.ts:319` | date on a report PDF | ``${formatShortDate(snapshot.dateRangeStart)} – ${formatShortDate(snapshot.dateRangeEnd)}`,` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:364` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:383` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:404` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:421` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:462` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:480` | date on a report PDF | `doc.text(`Date of birth: ${formatDisplayDate(snapshot.client.dateOfBirth)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/reports/generate-pdf.ts:556` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:575` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:596` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:615` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:678` | date on a report PDF | `formatShortDate(r.date),` | 28 Nov 2026 | formatDate | — |
| `lib/reports/generate-pdf.ts:734` | date on a report PDF | `doc.text(`Date of birth: ${formatDisplayDate(snapshot.client.dateOfBirth)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/reports/generate-pdf.ts:746` | date on a report PDF | `doc.text(`Approval date: ${formatDisplayDate(fa.startDate)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/reports/generate-sage-sr-diagnostic-pdf.ts:166` | date or time shown by this line | `doc.text(`Date of birth: ${formatDisplayDate(meta.dateOfBirth)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/reports/generate-sage-sr-diagnostic-pdf.ts:169` | date or time shown by this line | `doc.text(`Report date: ${formatDisplayDate(meta.reportDate)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/reports/load.ts:101` | funding approval start in the reports list loader | `? formatDisplayDate(row.fundingApprovalStartDate)` | 28 Nov 2026 | formatDate | — |
| `lib/reports/relationship-block-report.ts:119` | date in the background report | `const start = block.startedOn.trim() ? proseDate(block.startedOn) : ""` | 28 Nov 2026 | formatDate | — |
| `lib/reports/relationship-block-report.ts:120` | date in the background report | `const end = block.endedOn.trim() ? proseDate(block.endedOn) : ""` | 28 Nov 2026 | formatDate | — |
| `lib/session-notes/format.ts:36` | session note date or time | `const datePart = formatAppointmentDate(appointmentDate)` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `lib/session-notes/format.ts:37` | session note date or time | `const timePart = formatAppointmentTime(appointmentTime)` | 2:30 pm | formatTime | — |
| `lib/session-notes/generate-pdf.ts:151` | date on the session note PDF | `bodyText(doc, `Client: ${data.clientName} (DOB: ${formatDob(data.dateOfBirth)})`)` | 28 November 2026 | formatDate | long month |
| `lib/session-notes/generate-pdf.ts:154` | date on the session note PDF | ``Session: ${formatSessionNoteDate(data.sessionDate)}, ${formatSessionNoteTime(data.sessionTime)}`` | 2:30 pm | formatTime | adds a weekday; DT-1 date has no weekday |
| `lib/session-notes/generate-pdf.ts:212` | date on the session note PDF | `? `v${data.crisisPlan.versionNumber}, ${formatSessionNoteDate(data.crisisPlan.dateOfPlan)}`` | Sat, 28 Nov 2026 | formatDate | adds a weekday; DT-1 date has no weekday |
| `lib/session-notes/load-context.ts:549` | session note date or time | `label: formatNextAppointmentLine(` | 28 Nov 2026 | formatDate | — |
| `lib/treatment-plans/generate-pdf.ts:141` | date on the treatment plan PDF | `doc.text(`Date of birth: ${formatDisplayDate(client.dateOfBirth)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/treatment-plans/generate-pdf.ts:145` | date on the treatment plan PDF | `doc.text(`Start date: ${formatDisplayDate(plan.startDate)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/treatment-plans/generate-pdf.ts:149` | date on the treatment plan PDF | `doc.text(`End date: ${formatDisplayDate(plan.endDate)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/treatment-plans/generate-pdf.ts:153` | date on the treatment plan PDF | `doc.text(`Created: ${formatDisplayDate(plan.createdAt)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/treatment-plans/generate-pdf.ts:166` | date on the treatment plan PDF | `.text(`Report date: ${formatDisplayDate(plan.diagnosisReportDate)}`, {` | 28 November 2026 | formatDate | long month |
| `lib/treatment-plans/generate-pdf.ts:224` | date on the treatment plan PDF | `? `${formatAttemptDate(attempt)} — ${attempt.notes}`` | 4 March 2019 | formatFlexibleDate | long month names |
| `lib/treatment-plans/generate-pdf.ts:225` | date on the treatment plan PDF | `: formatAttemptDate(attempt)` | 4 March 2019 | formatFlexibleDate | long month names |
| `lib/treatment-plans/generate-pdf.ts:256` | date on the treatment plan PDF | `? `Version ${crisisPlanSummary.versionNumber} — ${formatDisplayDate(crisisPlanSummary.dateOfPlan)}`` | 28 November 2026 | formatDate | long month |
| `app/clients/[client_id]/assessments/assessments-table.tsx:140` | assessment date in the assessments table | local formatDate, en-AU short month, no time zone | 28 Nov 2026 | formatDate | timestamp parsed with new Date |
| `app/clients/[client_id]/assessments/feedback/feedback-over-time-table.tsx:175` | session date in the feedback table | local formatDate, date-only plus T00:00:00 | 28 Nov 2026 | formatDate | — |
| `app/clients/clients-table.tsx:144` | date of birth in the client list | local formatDate, new Date(value) | 28 Nov 2026 | formatDate | date-only string parsed as UTC |
| `app/clients/[client_id]/page.tsx:256` | date of birth on the client page | local formatDate | 28 Nov 2026 | formatDate | timestamp or date-only |
| `app/clients/[client_id]/page.tsx:414` | latest ASQ date on the client page | local formatDate | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/page.tsx:525` | latest PSF date on the client page | local formatDate | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/treatment-plan/[plan_id]/page.tsx:105` | treatment plan created date in the header | inline toLocaleDateString, long month, no time zone | 28 November 2026 | formatDate | uses the server time zone |
| `app/clients/[client_id]/treatment-plan/[plan_id]/page.tsx:167` | treatment plan version date | local formatVersionDate, long month | 28 November 2026 | formatDate | no time zone |
| `app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx:80` | crisis plan created date in the header | local formatVersionDate, long month | 28 November 2026 | formatDate | no time zone |
| `app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx:130` | crisis plan version date | local formatVersionDate, long month | 28 November 2026 | formatDate | no time zone |
| `app/clients/[client_id]/reports/[report_id]/saved-report-view.tsx:135` | report version date | local formatVersionDate, long month | 28 November 2026 | formatDate | no time zone |
| `app/session-notes/[session_note_id]/page.tsx:190` | LRAMP completed date and time on the session note | inline toLocaleString, Sydney time zone | 28 Nov 2026, 2:30 pm | formatDateTime | — |
| `components/treatment-plan/treatment-plan-form.tsx:91` | crisis plan date on the treatment plan form | inline toLocaleDateString, long month | 28 November 2026 | formatDate | no time zone |
| `components/session-notes/session-note-editor-panel.tsx:161` | notes saved time | inline toLocaleTimeString, no time zone | 2:30 pm | formatTime | uses the browser time zone |
| `components/calendar/calendar-month-view.tsx:60` | day number in the month calendar | getDate on a parsed date string | 28 | none — calendar chrome | day number only |
| `components/calendar/calendar-timed-grid.tsx:182` | day number in the week calendar header | getDate on a parsed date string | 28 | none — calendar chrome | day number only |
| `lib/client-background/panel-info.ts:84` | person date of birth on the info page | raw stored value, plus age | 1990-01-02 · age 36 | formatFlexibleDate and formatAge | shows ISO text |
| `lib/client-background/panel-info.ts:157` | relationship started year on the info page | yearOf, or the raw value | 2014 | formatFlexibleDate | year only, or raw ISO |
| `lib/client-background/panel-info.ts:158` | relationship ended year on the info page | yearOf, or the raw value | 2018 | formatFlexibleDate | year only, or raw ISO |
| `lib/client-background/panel-info.ts:208` | event start on the info page | raw stored partial date, or age | 2019-03 | formatFlexibleDate | shows the stored value, not the display format |
| `lib/client-background/panel-info.ts:213` | event end on the info page | raw stored partial date | 2019-06 | formatFlexibleDate | shows the stored value |
| `lib/client-background/relationship-tree.ts:623` | relationship years on the tree | year span from the stored dates | 2014–2018 | formatRange | years only |
| `lib/client-background/relationship-tree.ts:614` | client age on a relationship tree line | clientAgeAtStart, plain number | client aged 8 | formatAgeInSentence | says aged, not aged … years |
| `lib/client-background/tree.ts:22` | person age on a relationship tree line | displayedAge | ~36 | formatAge | — |
| `lib/client-background/interview-facts.ts:367` | person age in interview facts | displayedAge | ~12 | formatAge | — |
| `components/client-background/client-background-page.tsx:157` | client age on the Background page | displayedAge | 36 | formatAge | — |
| `components/client-background/interview-page.tsx:286` | client age on the interview page | displayedAge | 36 | formatAge | — |
| `app/clients/[client_id]/background/page.tsx:155` | client age passed into the Background page | displayedAge | 36 | formatAge | — |
| `components/client-background/history-section.tsx:456` | history row date and age | formatPartialWhen plus displayedAge | Age ~25 · Mar 2019 | formatFlexibleDate and formatAge | uses Age ~ wording |
| `components/client-background/history-tree-section.tsx:827` | history tree event date | formatPartialWhen plus client age | Mar 2019 · age 25 | formatFlexibleDate and formatAge | — |
| `lib/assessments/form-lists.ts:617` | history list When on a collapsed line | raw stored text | about age 25 | formatFlexibleDate | free text, not a date format |
| `lib/assessments/intake-prefill.ts:130` | Medicare expiry on the intake on-file line | expiryLabel rewrites YYYY-MM as MM/YYYY | expires 03/2028 | formatMonth | MM/YYYY |
| `lib/client-background/load.ts:272` | interview started date on the Background card | interviewDate, Sydney time zone | 28 Nov 2026 | formatDate | — |
| `lib/client-background/load.ts:292` | last completed interview date | interviewDate, Sydney time zone | 28 Nov 2026 | formatDate | — |
| `lib/clients/background-summary.ts:418` | background completed date | toLocaleDateString, no time zone | Completed 28 Nov 2026 | formatDate | timestamp, server time zone |
| `lib/assessment-summary/sage-sr-introduction.ts:85` | SAGE-SR module completion date in the report | local formatDate, Sydney time zone | 28 Nov 2026 | formatDate | — |
| `lib/assessment-summary/sage-sr-introduction.ts:114` | SAGE-SR report generated date | local formatDate, Sydney time zone | 28 Nov 2026 | formatDate | — |
| `lib/assessment-summary/self-harm-history.ts:13` | suicide attempt dates in the progress report | formatAttemptDate, long month names | 4 March 2019 | formatFlexibleDate | long month |
| `lib/reports/generate-background-report.ts:641` | client age in the background report | hand-built years old | 36 years old | formatAgeInSentence | DT-1 asks for aged … years |
| `lib/reports/relationship-block-report.ts:68` | partner age in the background report | years old | 49 years old | formatAgeInSentence | DT-1 asks for aged … years |
| `lib/reports/background-family-paragraphs.ts:153` | family member age in the background report | years old | 12 years old | formatAgeInSentence | DT-1 asks for aged … years |
| `lib/reports/relationship-block-report.ts:328` | child age in the background report | aged plus a number | aged 8 | formatAgeInSentence | missing years |
| `lib/reports/background-report-prose.ts:93` | full date in background report prose | long month | 28 November 2026 | formatDate | long month, used by relationship prose |
| `lib/reports/background-report-prose.ts:99` | month and year in background report prose | long month | March 2019 | formatMonth | long month |
| `lib/funding/claims-page.ts:301` | claim since date on the claims page model | formatDisplayDate passed in | 28 Nov 2026 | formatDate | — |
| `lib/funding/claims-page.ts:304` | claim end date on the claims page model | formatDisplayDate passed in | 28 Nov 2026 | formatDate | — |
| `lib/funding/referral.ts:142` | referral date on the funding card | formatDate callback | 28 Nov 2026 | formatDate | — |
| `app/clients/[client_id]/page.tsx:144` | last claim end date on the client page quick view | `buildReferralFundingQuickView` called with no date formatter, so the stored value is shown | 2026-06-30 | formatDate | raw ISO date |
| `lib/clients/referral-funding-summary.ts:81` | funding panel summary dates | default formatter returns the raw value | 2026-11-28 | formatDate | no UI caller found; only the self-test calls it |

**Count:** 223 display sites in the table above.

Places checked that do not show a date:
- No CSV or spreadsheet export was found. Session-note export lists PDF links, and each link label is the session date (already in the table).
- No audit-log screen was found. `auditEvents` are written, not displayed.
- No relative phrases such as "yesterday", "in 3 days" or "2 weeks ago" were found in display code. "Today" is a calendar button label and a dashboard heading, not a formatted date.
- `formatDateForInput`, `formatTimeForInput`, and the `HH:MM` builders in appointment and practitioner actions prepare values for inputs or storage. They are not display formats. They are listed in section 2 only where a display helper depends on them.

## 2. Existing date and time helpers

| Helper | Where | Callers | Target helper |
| --- | --- | --- | --- |
| `formatAppointmentDate` | `lib/appointments/format.ts` | appointments lists, client page, client list, report form, approval and claim pages, session-note dates (via `formatSessionNoteDate`), emails | `formatDate`. Current output adds a weekday, e.g. `Sat, 28 Nov 2026`. |
| `formatAppointmentTime` | `lib/appointments/format.ts` | same screens, dashboard, calendar slots via `formatSlotLabel`, emails | `formatTime` |
| `formatAutomationTimestamp` | `lib/appointments/format.ts` | appointment details: cancelled, reminder, battery, post-session | `formatDateTime` |
| `formatSessionNoteDate` / `formatSessionNoteTime` / `formatNextAppointmentLine` | `lib/session-notes/format.ts` | session note pages, lists, PDF, export links, next appointment line | `formatDate` and `formatTime`. Date currently includes a weekday. |
| `formatDisplayDate` | `lib/funding/format.ts` | funding pages, reports lists, professional details, appointment details, claims page model | `formatDate` |
| `formatDisplayDate` | `lib/appointment-types/format.ts` | appointment type fee dates. A second copy of the funding helper. | `formatDate` |
| `formatMedicareExpiry` | `lib/funding/format.ts` | claim page, interview funding facts | `formatMonth` |
| `formatShortDate` | `lib/reports/format-date.ts` | crisis plan sentence in assessment summaries | `formatDate` |
| `formatNavDate` / `datedRecordLabel` | `lib/navigation/labels.ts` | results page, assessment details card, back-arrow labels | `formatDate` |
| `formatStressorsDate` | `lib/assessments/stressors-summary.ts` | stressors sections, interview, client stressors summary, comparison columns | `formatDate` |
| `formatPartialWhen` / `formatPartialDateLabel` | `lib/client-background/age.ts` | history, history tree, previous jobs | `formatFlexibleDate`. Ongoing ends should use `formatRange`. |
| `displayedAge` | `lib/client-background/age.ts` | Background, interview, trees, history | `formatAge` |
| `formatAttemptDate` | `lib/treatment-plans/format-attempt-date.ts` | treatment plan view and PDF, progress-report self-harm sentence | `formatFlexibleDate`. Current output uses long month names. |
| `formatDobLong` | `lib/assessments/intake-prefill.ts` | intake date-of-birth check dialog | `formatDate`. Current output uses a long month. |
| `formatDobWithAge` | `lib/client-background/interview-section-1-4-facts.ts` | interview section 1 | `formatDate` and `formatAge`. Currently shows the raw date of birth. |
| `formatAgreementAcceptedAt` | `lib/agreement/format.ts` | agreement card, agreement PDF | `formatDateTime`. Also appends `AEDT`/`AEST`, which DT-1 does not mention. |
| `formatQuestionnaireExpiryDate` | `lib/email/templates.ts` | link emails and send panel | `formatDate`. Long month, no time zone. |
| `formatTimeForDisplay` | `lib/practitioner/format.ts` | practitioner calendar hours and availability | `formatTime` |
| `formatCalendarPeriodLabel` / `formatDayColumnHeader` / `formatDayShortLabel` / `formatDayFullLabel` | `lib/calendar/dates.ts` | calendar and dashboard | No DT-1 helper. These are weekday headings, not the DT-1 date format. |
| `formatSlotLabel` | `lib/calendar/time-slots.ts` | calendar time grid | `formatTime` |
| `proseDate` | `lib/reports/background-report-prose.ts` | relationship prose in the background report | `formatDate` or `formatMonth`. Current prose uses a long month. |
| `displayDate` / `longDate` / `monthYear` | `lib/reports/generate-background-report.ts` | background report sources and referral lines | `formatDate` or `formatMonth`. Long month. |
| `interviewDate` | `lib/client-background/load.ts` | Background interview card | `formatDate` |
| `expiryLabel` | `lib/assessments/intake-prefill.ts` | intake Medicare on-file line | `formatMonth`. Currently `MM/YYYY`. |
| Local `formatDate`, `formatDisplayDate`, `formatShortDate`, `formatDob`, `formatVersionDate`, `formatLongDate`, `formatPdfDate` | many pages, views and PDFs | see the table | `formatDate`. Several use a long month. |
| `formatDateForInput` | `lib/dates/practice-time.ts` | date inputs, not display | none |
| `todayDateString` | `lib/dates/practice-time.ts` | "today" comparisons and calendar anchors | none. It returns `YYYY-MM-DD`. |

## 3. Formats that do not fit DT-1

| Group | Count | Example today | DT-1 |
| --- | --- | --- | --- |
| Appointment and session dates with a weekday | 25 table rows mention a weekday | `Sat, 28 Nov 2026` | `28 Nov 2026` |
| Long month on screen, in a PDF, or in report prose | 50 table rows mention a long month or show `November` | `28 November 2026` | `28 Nov 2026` |
| Date and time joined with "at" | 4 sites: client list, client page, appointment details | `28 Nov 2026 at 2:30 pm` | `28 Nov 2026, 2:30 pm` |
| Agreement timestamp with a zone name | 3 sites | `18 Dec 2026, 8:21 am AEDT` | `18 Dec 2026, 8:21 am` |
| Medicare or intake expiry as `MM/YYYY` | 1 display site (`expiryLabel`) | `03/2028` | `Mar 2028` |
| Raw or stored ISO dates | 10 table rows mention ISO or a raw value | `1990-01-02`, `2026-06-30` | `2 Jan 1990`, `30 Jun 2026` |
| Age as "years old" | 3 background-report helpers | `36 years old` | `aged 36 years` |
| Age as "aged 8" without "years" | relationship report and tree | `client aged 8` | `aged 8 years` in a sentence; a number elsewhere |
| Approximate age as `~` or `Age ~` | history rows and `displayedAge` | `~25`, `Age ~25` | `main` DT-1 says `about age 25`; CE.1a helper uses `~25` |
| History When left as typed text | 1 helper | `about age 25` | partial date, or keep old free text |
| Suicide attempt dates with long months | 4 display sites | `4 March 2019` | `4 Mar 2019` |
| Calendar headings | 4 helpers plus day numbers | `Saturday, 28 November 2026` | not a DT-1 date; decide separately |
| Ongoing written as "open" or "Left blank — ongoing" | funding card, history end | `open` | `ongoing` |

Short-month dates such as `28 Nov 2026` already match DT-1, even when each page formats them itself. Those still need to move onto the shared helper, but the visible format is already right.

## 4. Places where the time zone could be wrong

Practice time is `Australia/Sydney`. These displays do not set a time zone, so they use the server or the browser:

- Most `toLocaleDateString("en-AU")` calls without `timeZone`: client page, client list, assessments table, communications, version dates, funding `formatDisplayDate`, appointment dates, report PDFs, crisis and treatment plan views.
- `formatQuestionnaireExpiryDate` formats a `Date` with no time zone.
- Session note "Notes saved at" uses the browser time zone.
- `lib/clients/background-summary.ts` formats `backgroundCapturedAt` with no time zone.

Date-only values turned into a `Date`:

- `new Date("YYYY-MM-DD")` parses as UTC midnight. In Sydney that is still the same calendar day, so a Sydney server usually shows the right day. A browser west of UTC can show the previous day. `app/clients/clients-table.tsx` does this for date of birth.
- `new Date(\`${value}T00:00:00\`)` uses local midnight and is safer for date-only values. Funding, reports and several views do this.
- `formatStressorsDate` and `formatDateAnswer` pin a date-only value to UTC noon, then format in Sydney. That avoids a day shift.

UTC date slices:

- `app/funding/claims/[claim_id]/page.tsx:350` formats `report.createdAt.toISOString().slice(0, 10)`. Between midnight and about 10 or 11 am Sydney, the UTC date is still the previous day.
- Filenames use `new Date().toISOString().slice(0, 10)` in treatment plan, crisis plan and report filenames. The same morning shift applies. Filenames are not on-screen dates, but the user sees them.
- `lib/mse/load-report-results.ts` slices `sessionDate.toISOString()` for a date range. If that value is later shown, it can be the UTC day.
- `lib/client-background/panel-info.ts` uses `new Date().toISOString().slice(0, 10)` as "today" for age. Before 10 or 11 am Sydney, that can be yesterday.

Sydney is set explicitly in appointment automation timestamps, stressors dates, answer rows, practitioner results, agreement times, interview dates, SAGE-SR introduction dates, and the session-note LRAMP completed time.

## 5. Unsure, and things Claude should know

- Whether calendar headings and day numbers should stay outside DT-1. They are dates shown to the practitioner, but DT-1 has no calendar format.
- Whether background-report prose should keep long months. DT-1 says short months everywhere. The report currently uses `28 November 2026` and `March 2019`.
- Whether agreement times should keep `AEDT`/`AEST`.
- `buildReferralFundingQuickView` on the client page is called without a date formatter. An ended claim can show `ended 2026-06-30`.
- `buildReferralFundingPanelSummary` has the same raw-date default, but no page caller was found.
- `formatDobWithAge` shows `1990-01-02 (age 36)` rather than a DT-1 date.
- Panel info shows stored partial dates as `2019-03` rather than `Mar 2019`.
- CE.1a is not merged. This audit is of `main`. The target helpers exist only on `test/ce1a-date-fields`.
- `main` DT-1 partial-date example is `about age 25`. The CE.1a helper `formatAge` shows `~25`. The build round should use one wording.
- No display used `getMonth` or `getFullYear`. Those calls build year lists or input limits.
- Hand-made month arrays exist in `formatAttemptDate` and `formatDobLong`.

## 6. Method

Searched `app/`, `components/` and `lib/`, excluding `*.selftest.ts`, for:

- `toLocaleDateString`, `toLocaleTimeString`, `toLocaleString`, `Intl.DateTimeFormat`
- `date-fns` imports and `format(` / `formatInTimeZone`
- `getFullYear`, `getMonth`, `getDate`, `getHours`, `getMinutes`
- `slice(0, 10)`, `slice(0, 7)`, `slice(0, 5)`
- month-name arrays and `January`…`December`
- `padStart` time strings
- `today`, `yesterday`, `days ago`, `weeks ago`
- `about age`, `~`, `aged`, `years old`
- `timeZone`
- helper names listed in section 2, then each call site
- PDF generators, email templates, calendar views, results pages, client forms

Then opened the matching lines and nearby render code, because a helper call is not always the line that shows the text. Self-tests, seeds and migrations were not treated as display sites.

What this search can still miss: a date shown by printing a raw field with no formatter and no date-like name in the JSX, a date built inside a long template that does not call a known helper, and copy inside stored email templates that a practice has edited. Those templates still fill `{appointment_date}`, `{appointment_time}` and `{expiry_date}` from the helpers above.
