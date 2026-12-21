# Round FM.0 — Round note

Branch: `test/fm0-field-audit`, from `origin/test/ce1a-date-fields` (`883825a`).
Audit only. Not merged.

## 1. What changed

- `docs/cursor-reports/FM-audit.md` — inventory of every form field and control group: label, help, error, phone layout, colours, and the rules each one follows or breaks. Also the single-choice list, shared components, guide contradictions, and the 375 px check.
- `docs/cursor-reports/FM.0.md` — this note.

No application code. No database.

## 2. Completeness check

Searched `*.tsx` for `Input`, `Textarea`, `select`, `input`, `textarea`, `Checkbox`, `ChoiceButtons`, `SelectField`, `TextField`, `RadioOptionList`, `RadioGroup`, the shared date tools, checkbox and radio inputs, file inputs, and Tiptap. Read every form file those hits named, plus the person panel, interview Yes / No lines, send panel, filters, and the assessment engine.

Found and included: hand-built history-step inputs, `EditableParagraph`, crisis and treatment tick lists, search and filter controls, and the unused history screening dropdown.

Left out, and why: hidden inputs; assessment question wording (database, not opened); read-only displays.

## 3. Choices and assumptions

- A date of birth is one field. Year, Month and Day are listed again in the single-choice section because each is a pick.
- Repeating rows are one row.
- Assessment questions are one row per element type.
- Crisis-plan and treatment-plan tick lists are one control group each; the tick count is in the row.
- Single-choice count 162 expands the grouped interview Yes / No rows and the three `YesNoDetail` questions, and counts each date list.
- The branch name is the one the round asked for.

## 4. Anything unsure

- Signed-in screens could not be opened. Supabase URL and key are not set here, so `/login` returned a runtime error. Phone findings for the person panel come from a 375 px render of the code layout, not from the running app.
- “Not recorded” and FM-6’s count of four.
- Whether any interview heading still mounts `InterviewAnswerButtons`.
- Native select arrows were not checked on a phone. The Year / Age dial hides its select in the code.
- Assessments type filter omits several assessments.

## 5. Checks

- `tsc`, guards, self-tests, lint, build: not run. This round changes no application code.
- Phone: `/login` at 375 px failed on missing Supabase settings. Chrome rendered the person-panel layout at 375 px. Sex taps and Supportive taps wrapped. Year and Age had captions underneath, a grey fill on the derived half, and no arrow. Relationship Started and Ended, side by side, crushed the date selects to “Yea”, “Mo”, “Da”.

## 6. Noticed outside the round

- Professional and funding-approval drafts sit in `sessionStorage`.
- `FormCheckboxField` is copied between the treatment plan and the crisis plan.
- Page selects are 36 px and 14 px.
- Grey fill means locked on read-only inputs, selected on some taps, and “filled in for you” on the Year / Age dial.
- Client Sex is a dropdown. Person Sex is wrapping taps. New-relationship Sex is a dropdown.

Privacy impact: none.
