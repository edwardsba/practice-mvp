# Round FD.2 — Centralise every field on the shared set

Branch: `test/fd2-central-fields` from `test/fd1-fields` at `ecc1e2b`. No migration. No database writes. Not merged to `main`.

`main` (`a6afeff`) is the reference for each field’s kind, choices (including “Not recorded” / “Not asked”), labels, order, validation and saving. This round centralises only; it does not apply FD-4–FD-8 look rules to existing forms (Ben, 22 Dec 2026).

## 1. What changed

- **Guide:** Fields (FD) moved to section **16** (before appendices). Sections 0–15 restored to `main` numbering (GU-6). Contents table updated. Under FD: “Centralise first (Ben, 22 Dec 2026)…”; FD-2 lists `ChoiceButtons` (tap buttons); components do not switch rows↔dropdown by counting choices. Change log row for FD.2. Cross-refs in `AGENTS.md`, `.cursor/rules/*`, and `lib/navigation/*` restored.
- **Shared set:** `ChoiceButtons` is first-class (`choice-buttons.tsx`). `SingleChoiceField` is rows-only (no `layout` / `grows` / count switch). Text / long text / number / select / tick support controlled and uncontrolled (`defaultValue` / `name`) for server-action forms. `TextField` accepts `password`; `LongTextField` forwards ref (send panel).
- **Person form undo:** `PersonFields` and new-person placement restored to `main` kinds via shared components (Sex / Parent / Supportive / Conflict / short Type → `ChoiceButtons`; Health / Living / Dependency / Caregiver / long Type → `SelectField` with “Not recorded”; Not known → `TickField`; placement ≤4 taps / ≥5 dropdown with “Choose…”).
- **Forms migrated** onto `@/components/shared/fields` (dates stay in date-fields): Background panels/sections, clients/contacts, funding, appointments, practice/practitioner/settings, treatment/crisis plans, email templates, session notes, reports, send panel, record-panel search, login/clients search, assessment `element-control` / list / text-list inputs.
- **Guard:** `lib/ui/fields-guard.selftest.ts` also catches direct `Input` / `Textarea` / `Checkbox`. Allowlist reduced to **4** reasoned leftovers (see §3).

## 2. Completeness check

Searched for raw `<select`, `type="radio"`, `type="checkbox"`, `RadioGroup`, copied select class, hand `<label`, and `@/components/ui/{input,textarea,checkbox}` outside `components/shared/fields/`, `date-fields/`, and `components/ui/`.

- All former FD.1 allowlist forms (30) migrated or given a reasoned leftover.
- Extra hand-built sites found and migrated: login, clients table search, practice form, organisation form, emergency contacts, medicare fields, email templates, session notes, crisis/treatment forms, send panel body, record-panel search.
- Left reasoned: report appointment table ticks; practitioner signature file input; interview `TreeInlineSelect`; shared-form-guard selftest string.
- Left as-is (does not fit a shared kind): Biological parents’ relationship dark full-width status taps in `caregivers-section.tsx` (same as `main`; not ChoiceButtons chips, not radio rows). Listed below.
- Assessment yes_no / radio / tick / short_text / long_text still go through shared rows/ticks/text (`element-control.tsx`); no count-based dropdown.

## 3. Form comparison table (`main` → now)

| Form | Fields on `main` | Fields now | Kind / choices / labels / order match? |
| --- | --- | --- | --- |
| Edit person (`PersonFields`) | ChoiceButtons Sex/Parent/Supportive/Conflict (+ Not recorded chips); SelectField Health/Living/Dependency/Caregiver (+ Not recorded); Type taps≤4 / select>4; plain Not known checkbox; TextField name; LongText comment; dates | Same kinds via shared components; Not known → `TickField` | **Yes** (style: Not known bordered tick row) |
| New person placement | taps ≤4 / Select “Choose…” ≥5 | Same | **Yes** |
| Move person | native radio list | `SingleChoiceField` rows | **Yes** (kind: single choice; style: bordered radio rows vs plain radios) |
| BlockFields | SelectField + Not recorded / Not asked | Same shared SelectField | **Yes** |
| Biological parents status | dark full-width status taps | left as custom taps | **Yes** (not on shared set — see leftovers) |
| Demographics / caregivers ticks & living | ChoiceButtons / checkboxes / selects | ChoiceButtons / TickField / SelectField | **Yes** |
| Contact details / emergency / contacts | Input / Textarea / Checkbox / select | TextField / LongTextField / TickField / SelectField | **Yes** |
| Funding approval / claim / approval type / medicare | select / Input / Textarea / radio / ChoiceButtons | SelectField / TextField / LongTextField / NumberField / ChoiceButtons / SingleChoiceField | **Yes** |
| Appointment / appointment type | select / Textarea / Input / checkbox | SelectField / LongTextField / TextField / NumberField / TickField | **Yes** |
| Practitioner / practice / membership / report type | Input / Textarea / select | TextField / LongTextField / SelectField (+ file leftover) | **Yes** |
| Treatment / crisis plan fields | Input / Checkbox / RadioGroup | TextField / TickField / SingleChoiceField | **Yes** (style: bordered ticks/rows) |
| Email template / session notes | Input / Textarea / Checkbox | TextField / LongTextField / TickField | **Yes** |
| Report new form | selects / radio modules / appointment checkboxes | SelectField / SingleChoiceField; appointment table left | **Yes** for form fields; table ticks leftover |
| Assessment element control | RadioOptionList rows, ticks, text | SingleChoiceField / MultiChoiceField / TickField / TextField / LongTextField | **Yes** |
| List entry / text list | Input / checkbox | TextField / TickField | **Yes** (passed-away tick bordered) |
| Send panel / send kinds | Input / Textarea / select | TextField / LongTextField / SelectField | **Yes** |
| Login / clients search / record-panel search | Input | TextField | **Yes** |

### Style-only differences (allowed)

- Shared control height / text size / border / spacing from the shared kit (e.g. 44 px selects, `TickField` bordered row vs plain checkbox).
- Treatment/crisis/SAGE-SR module picks use bordered shared rows instead of compact shadcn checkboxes / inline radios.
- Person-list “passed away” uses bordered `TickField`.

### Leftovers (reasoned allowlist)

| Path | Reason |
| --- | --- |
| `app/clients/.../reports/new/report-form.tsx` | Appointment multi-select table rows (not an FD field kind). |
| `app/practitioner/practitioner-form.tsx` | Native file input for signature upload; no shared file field. |
| `components/client-background/tree-levels.tsx` | `TreeInlineSelect` interview Yes/No/Not asked (leave alone). |
| `lib/assessments/shared-form-guard.selftest.ts` | Guard source mentioning RadioGroup as a forbidden pattern. |

Also not allowlisted (no guard hit): Biological parents dark status taps — left as on `main`; no shared component matches that look.

## 4. Choices and assumptions

- Screen chooses kind; never auto-switch rows↔dropdown by option count. Call sites that already branched on count (person Type, placement) keep that **call-site** branch, as on `main`.
- Uncontrolled `defaultValue`/`name` added so server-action forms stay FormData-compatible without inventing a second field API.
- `SelectField` `options` still prepends `emptyLabel` (default “Select…”); forms that need “Not recorded” / “Choose…” pass that as `emptyLabel`.
- FD-4–FD-8 not applied to rewrite existing choices (Not recorded stays where `main` had it).

## 5. Anything unsure

- Whether Biological parents dark taps should later become a named shared “status tap” kind, or fold into ChoiceButtons with a variant — left for Ben.
- Report appointment table: could become TickField rows later; kept as table multi-select for this round.

## 6. Checks

- `npx tsc --noEmit`: passed
- `npm run test:guards`: passed
- every `*.selftest.ts` except `lib/reports/tom-example-db.selftest.ts`: passed
- `npx eslint .`: **23 errors, 69 warnings** (at ceiling)
- Phone (375 px): no signed-in app here (no DB / Supabase secrets). Static mirror of Edit person (ChoiceButtons Sex/Supportive, SelectField Health/Living with Not recorded) and assessment Yes/No rows measured full width with no horizontal overflow. Artifact: `/opt/cursor/artifacts/fd2-fields-375.png` when recorded.

## 7. Noticed outside the round

- Eleven historical page-local select class copies are gone from forms; date-fields still own date selects.
- Age on arrival remains a number field (unchanged).
- Interview Yes / No confirm (FM-9) and calendar/status menus untouched (FD-13).
