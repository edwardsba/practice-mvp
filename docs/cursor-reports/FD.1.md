# Round FD.1 — Fields rules and shared field components

Branch: `test/fd1-fields` from `main` at `a6afeff`. No migration. No database writes.

Brought onto the branch unchanged: `.cursor/rules/round-notes.mdc` (from `origin/test/ce1b0-date-audit`) and `docs/cursor-reports/FM-audit.md` (from `origin/test/fm0-field-audit`).

## 1. What changed

- `docs/design-guide.md`: new section 4 Fields (FD-1 to FD-13) in Ben's wording (component names match the build). Old FM section is now 5; later chapters shifted by one. FM-1 / FM-5 / FM-6, TX-1 / TX-4, and CL-2 point at FD. Change log row for FD.1. Cross-refs in `AGENTS.md` and `.cursor/rules/*` updated for the new chapter numbers.
- `AGENTS.md`: "Every field uses `components/shared/fields/` (design guide FD)." plus a Fields code map. Assessment element table points at the shared fields.
- `components/shared/fields/`: `Field`, `TextField`, `LongTextField`, `NumberField`, `SelectField`, `SingleChoiceField` (FD-5 cut-off in one place), `MultiChoiceField`, `TickField`, moved `RadioOptionList`, plus extras (`ChoiceButtons`, `ClientAnswer`, …) for allowlisted callers. `selectClassName` / `mobileControlClassName` live here (44 px, 16 px on phones).
- `components/client-background/fields.tsx` and `components/assessments/form/radio-option-list.tsx`: re-exports of the shared kit.
- `components/assessments/form/element-control.tsx`: `yes_no`, `radio`, `checkbox`, `tick`, `short_text`, `long_text` draw through the shared fields with `layout="rows"` so the assessment look stays full-width rows. Dates unchanged.
- Edit person pilot: `relationship-panel-shared.tsx` `PersonFields` and `new-person-draft-form.tsx` use shared fields. Sex, Parent, Health, Supportive, Conflict → `SingleChoiceField` rows; Living / Dependency / Caregiver → `SelectField` with "Select…"; Comment → `LongTextField`; Not known → `TickField`. No "Not recorded" choice (FD-8); stored "not recorded" shows empty. Date fields left as they are.
- `lib/ui/fields-guard.selftest.ts`: flags hand-built selects / radios / checkboxes / `RadioGroup` / `ChoiceButtons` / copied select classes / hand `<label` outside the shared kits, failing only for files not on the allowlist. Wired into `test:guards`.
- `lib/assessments/shared-form-guard.selftest.ts`: allowlist updated for the moved radio rows.

## 2. Completeness check

Searched the pilot panel for `ChoiceButtons`, raw `<select`, and "Not recorded" option labels.

- `PersonFields` (edit person / new person draft) uses the shared fields. No "Not recorded" choice on Sex, Health, Supportive, Conflict.
- Still hand-built in the same file, outside the person form pilot: `BlockFields` status / arrangement dropdowns still use `<option value="">Not recorded</option>` and children-based `SelectField`. Left for FD.2+.
- Info / facts lines still print the words "Not recorded" for empty values (TX-3 display), not as a choice.
- Date tools under `components/shared/date-fields/` were not changed.
- Allowlist still has 30 files (other forms). FD.2–FD.5 shrink it.

## 3. Choices and assumptions

- `SingleChoiceField` applies FD-5 itself: rows for ≤6 options, dropdown for 7+ or `grows`. Assessments pass `layout="rows"` so long radios stay rows (FM-1).
- Assessment parents already show the error line, so `element-control` passes `invalid` (red outline) without a second error message from `Field`.
- `SelectField` with an `options` prop always prepends "Select…". Legacy `children` still work for allowlisted callers.
- Health has four statuses → rows (FD-5), not a dropdown.
- Guide chapter numbers after FM shifted by one so FD could sit before the old section 4. Cursor rules and AGENTS chapter pointers were updated.

## 4. Anything unsure

- Whether BlockFields (relationship Started status, arrangement) should lose "Not recorded" in this round; left as-is because the pilot named the person form.
- Renaming every historical "section 15" mention in the change log would rewrite history; left those rows as written when the sections were added.

## 5. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed (allowlist **30** files)
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: 141 passed
- `npx eslint .`: 23 errors and 69 warnings
- Phone check: no signed-in app here (no database / Supabase keys). A temporary static page at 375 px mirrored Edit person (Sex / Health / Supportive as full-width rows, Living as Select…) and assessment Yes/No + radio rows. Rows measured 343 px wide; no "Not recorded" choice; "Select…" present. Screenshot: `/opt/cursor/artifacts/fd1-fields-375.png`. Temporary page not committed.

## 6. Noticed outside the round

- Eleven page-local `selectClassName` copies remain on the allowlist.
- Age on arrival in Australia is still typed.
- Interview Yes / No confirm buttons (FM-9) stay their own look (FD-13).
