# Round FM.0 — Audit of every form field

Branch: `test/fm0-field-audit`, from `origin/test/ce1a-date-fields` at `883825a`.
**Audit only.** This file and `docs/cursor-reports/FM.0.md` are the only files written. No application code was changed. No database was opened.

Ben’s decision (22 Dec 2026): a single choice looks the same everywhere. This audit records how every field is drawn today, before any rule is written.

Phone width asked for in the round is 375 px. The guide’s PH section says screens are designed for a 390 px phone first.

## How to read the counts

A **field** is one place a person types or picks. A date of birth is one field, even though it draws Year, Month and Day. A repeating row (one previous job, one fee row, one organisation link) is counted once. An assessment question is counted as its **element type**, because the questions themselves live in the database, which this round did not open. A crisis-plan or treatment-plan tick list is one control group; the ticks inside it are counted in the note.

Hidden inputs that only carry a saved value are left out.

| Measure | Count |
| --- | --- |
| Field and control-group rows in section 1 | **336** |
| Single-choice sites in section 2 | **162** |
| Shared field components catalogued in section 3 | **28** |

Section 1 is one row per field or control group. A few rows name several questions that share one look (the five demographic Yes / No rows; the 13 stressor rows; the 11 history Yes / No rows; `YesNoDetail` used for three questions). Assessment questions are one row per element type.

## 1. Every field and control group

Defaults, unless a row says otherwise: label above the control; no help text; error only as a form-level red line, not under the field; full width; one column on a 375 px phone (`sm:` pairs stack below 640 px). Colours are the theme border and background unless noted.

Look families, named once:

- **Page select.** Native `<select>`, class copied in each form: `h-9` (36 px), `text-sm` (14 px) at every width. Native arrow is expected. Fails PH-1 and PH-3.
- **Background select.** `SelectField` in `components/client-background/fields.tsx`: `h-9`, `text-base` then `lg:text-sm`. Native arrow expected. Fails PH-1.
- **Date select.** Shared `YearMonthDaySelects` and `TimeField`: `min-h-11`, `text-base` then `lg:text-sm`. Meets PH-1. Native arrow expected.
- **ChoiceButtons.** Wrapping tap buttons, `min-h-10` (40 px), selected `border-primary bg-primary/10`. Fails PH-1.
- **Radio rows.** `RadioOptionList`: full-width bordered rows, `min-h-11`, selected `border-primary bg-primary/5`.
- **Interview Yes / No.** Two compact buttons, `min-h-11`, selected `bg-neutral-900 text-white`.
- **Background text.** `TextField`: shared `Input`, `h-9`, 16 px on small screens. Fails PH-1.

### 1A. The family-member panel Ben found

`PersonFields` in `components/client-background/relationship-panel-shared.tsx`. Opened from the relationship tree, caregivers, and the Background page.

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `relationship-panel-shared.tsx:431` | Edit person → Name | text | `TextField` | above | none | none on the field | full | theme | FM-5 met. `h-9` fails PH-1 |
| `:432` | Edit person → Sex | single choice | `ChoiceButtons`, 4 options, no blank | above | none | none | **wrapping taps**. At 375 px “Prefer not to say” drops to a second row (render, section 5) | selected primary fill | FM-6 met (4). FM-1 wants full-width rows. PH-1 40 px |
| `:343` / `:351` | Edit person → child Type | single choice | dropdown, because `CHILD_TYPES` has 5 | above | none | none | full | theme | dropdown OK for 5. The unused taps branch slices the list to 4 and would drop a choice |
| `:367` / `:375` | Edit person → sibling Type | single choice | taps if 4 or fewer, else dropdown | above | none | none | wrap or full | theme | taps omit “Not recorded” |
| `:441` | Edit person → Parent | single choice | `ChoiceButtons`, Mother / Father | above | none | none | wrap | primary | FM-6 met |
| `:453` | Edit person → caregiver Relationship | single choice | `SelectField`, blank + 6 | above | none | none | full | theme | dropdown OK |
| `:469` | Edit person → Not known | tick | native `<input type="checkbox">` | beside | none | none | `min-h-10` | browser default | not the shared `Checkbox`. Parent only |
| `:473` | Edit person → Date of birth or age | date | `FlexibleDateField` mode person | above, as a legend | **three places:** caption “Year” under the Year box, caption “Age now” under the Age box, then “Pick a year or an age. The other fills in.” Age note under the whole field when shown | none | Year and Age side by side; Month and Day on the next line | the half not tapped is **`bg-muted`**, meaning “filled in for you” | FM-7 / DT-7 met for the dial. Labels under the boxes break the usual label-above pattern. Grey fill is not a locked field; grey elsewhere means locked or not started (CL-2, and `bg-muted` on read-only inputs) |
| `flexible-date-field.tsx:186-221` | Year and Age boxes | date | two drawn boxes; the real `<select>` is `opacity-0` on top | captions **under** | see above | none | side by side | muted fill on the derived half | **no dropdown arrow** on Year or Age. Month and Day are ordinary selects and keep the native arrow |
| `:485` | Edit person → Health | single choice | `SelectField`, blank + 4 | above | none | none | full | theme | 5 choices, dropdown OK |
| `:504` | Edit person → Year of death | date | `FlexibleDateField` date-only | above | none | none | Year, Month, Day side by side | theme | shown when deceased. FM-5 exception in the guide is Age and Passed away, which this panel does not use |
| `:517` | Edit person → Living situation | single choice | `SelectField`, blank + 5 | above | none | none | full | theme | OK |
| `:530` | Edit person → Dependency | single choice | `SelectField`, blank + 4 | above | none | none | full | theme | OK |
| `:548` | Edit person → Supportive | single choice | `ChoiceButtons`: No, Somewhat, Yes, Not recorded | above | none | none | **wrapping**. At 375 px “Not recorded” drops to a second row | primary | FM-6 met. PH-1 40 px |
| `:561` | Edit person → Conflict or strain | single choice | same 4 taps | above | none | none | wrapping | primary | same |
| `:574` | Edit person → Comment | long text | `TextAreaField` | above | none | none | full | theme | FM-5 met |
| `:243` | Group headings on this panel | — | not a field | — | — | — | — | `text-slate-500` | heading, outside `status-colours.ts`. Noted because the colour guard does not flag `slate` |

The same Year / Age dial is used for every person date of birth, including assessment person lists and new-relationship Sex’s neighbour date.

### 1B. New relationship, new person, move, block

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `new-relationship-panel.tsx:159` | New relationship → Name | text | `TextField` | above | none | panel | full | theme | `h-9` |
| `:165` | New relationship → Sex | single choice | `SelectField`, blank + 4 | above | none | none | full | theme | **same Sex as the person panel, drawn as a dropdown there and as taps on the person form** |
| `:178` | New relationship → Date of birth or age | date | `FlexibleDateField` person | above | year/age hints, captions under the boxes | none | Year/Age side by side | muted derived half | same dial as 1A |
| `:149` | New relationship → block fields | mixed | `BlockFields` | above | none | none | full | theme | |
| `relationship-panel-shared.tsx:623` | Block → Relationship status | single choice | `SelectField`, or locked text | above | “Set by the client's relationship status.” when locked, 1 line | none | full | theme | long list, dropdown OK |
| `:639` | Block → Other status | text | `TextField` | above | none | none | full | theme | when status is other |
| `:647` | Block → Relationship (other children) | text | `TextField` | above | placeholder example | none | full | theme | |
| `:656` | Block → Arrangement | single choice | `SelectField`, blank + 6 | above | none | none | full | theme | OK |
| `:671` | Block → Other arrangement | text | `TextField` | above | none | none | full | theme | |
| `:680` and `:688` | Block → Started / Ended | date | two `FlexibleDateField` date-only | above each | none | none | **`grid-cols-2` at every width**, including 375 px | theme | FM-5 and PH-2 allow side by side only for Year / Month / Day. Render at 375 px crushed each select to “Yea”, “Mo”, “Da” |
| `:699` | Block → Children | single choice | `SelectField`: Select…, Yes, None, Not asked | above | none | none | full | theme | 4 choices. FM-6 wants taps |
| `new-person-draft-form.tsx:164` / `:179` | New person → Relationship | single choice | taps if 4 or fewer, else dropdown | above | placement note under, 1 line, plus a list of disabled notes | none | wrap or full | muted note; context strip `bg-muted` | FM-6 split is coded |
| `relationship-panel-shared.tsx:758` | Move person → Relationship | single choice | native radios | legend above, muted | none | red line | stacked, label `min-h-10` | theme | not radio rows, not taps |
| `:777` | Move person → Role | single choice | native radios | legend above | “Choose a relationship first.” | red line | stacked | theme | same |
| `:798` | Move person → Type | single choice | native radios | legend above | none | red line | stacked | theme | same |
| `caregivers-section.tsx:977` | Place person → Relationship | single choice | `SelectField` always | above | none | “Choose a relationship.” | full | theme | dropdown even when the list is short |

### 1C. Personal details panel

Opened from the client page, the Background page, and the interview. Contact fields are `ControlledContactDetailsFields`.

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `contact-details-form.tsx:108` | First name | text | `Input` `min-h-11` | above | none | panel blocks Save if blank | full | theme | FM-5, PH-1 met |
| `:119` | Last name | text | same | above | none | same | full | theme | same |
| `:131` | Preferred name | text | same | above | placeholder, 1 line | none | full | theme | |
| `:145` | Date of birth | date | `DateOfBirthField` | above, “(optional)” | age line under the wheels, 1 line, when complete | red line under; partial date blocks Save | Year, Month, Day side by side | destructive border | DT-8, PH-2 exception met. Selects keep native arrows |
| `:157` | Phone | text | `Input` tel | above | none | none | full | theme | PH-1 met |
| `:168` | Email | text | `Input` email | above | none | none | full | theme | |
| `:180` | Address | text | `Input` | above | placeholder example | none | full | theme | |
| `:201` | Six communication ticks | tick, 6 | shared `Checkbox`, row `min-h-11` | beside | none | none | stacked | checked primary | box is 16 px |
| `personal-details-panel.tsx:282` | Born in Australia? | single choice | `ChoiceButtons` Yes / No | above | client line under the control | none | wrap | primary; client line purple / green / yellow / grey | FM-6 met |
| `:318` | Country of birth | text | `TextField` | above | client line | none | full, indented | theme | when Born in Australia is No |
| `:343` | Age on arrival | number | raw `Input`, `min-h-11` | above | client line | red line under the field | full | destructive | |
| `:376` | Aboriginal or Torres Strait Islander? | single choice | `ChoiceButtons`, 3 | above | client line | none | wrap | primary | FM-6 met |
| `:402` | Cultural or ethnic background? | single choice | `ChoiceButtons` Yes / No | above | client line | none | wrap | primary | |
| `:430` | Which? (culture) | text | `TextField` | above | client line | none | indented | theme | |
| `:455` | Language other than English at home? | single choice | `ChoiceButtons` Yes / No | above | client line | none | wrap | primary | |
| `:485` | Which language? | text | `TextField` | above | client line | none | indented | theme | |
| `:510` | Religion or spiritual practice? | single choice | `ChoiceButtons` Yes / No | above | client line | none | wrap | primary | |
| `:538` | Which? (religion) | text | `TextField` | above | client line | none | indented | theme | |

### 1D. Gender, disability, education, occupation, living

Same editors in the section panels and on the client Edit page.

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `demographics-section.tsx:497` | Sex | single choice | `SelectField`, blank + 4 | above | client answer line | none | full | theme; client line purple | **dropdown**. Person Sex is taps. `h-9` |
| `:519` | Gender identity | text | `TextField` | above | placeholder “if relevant” | none | full | theme | |
| `:535` | Pronouns | text | `TextField` | above | none | none | full | theme | |
| `:550` | Sexual orientation | single choice | `SelectField`, blank + 9 | above | none | none | full | theme | dropdown OK |
| `:588` | Another term | text | `TextField` | above | none | none | full | theme | |
| `:617` | Disability | Yes / No | `YesNoDetail` → dropdown Not recorded / Yes / No | above | none | none | full | theme | 3 choices. FM-6 wants taps |
| `fields.tsx:256` | Disability detail | long text | `TextAreaField` | above, “Detail” | none | none | full | theme | when Yes |
| `demographics-section.tsx:643` | Accessibility needs | text | `TextField` | above | none | none | full | theme | |
| `:745` | Who lives in the home | single choice | `SelectField`, blank + 3 | above | none | none | full | theme | 4 choices. FM-6 wants taps |
| `:791` | Each person: Full-time / Part-time / No | single choice | hand-built taps, not `ChoiceButtons` | person name above the group | none | none | wrapping | selected `border-foreground bg-muted` | FM-6 look is taps. Grey fill here means selected. 40 px |
| `:814` | Dependant | tick | shared `Checkbox` | beside | none | none | `min-h-10` | primary | |
| `:829` | Others in the home → Who | text | `TextField` | above | none | none | full | theme | list entry, one template |
| `:840` | Others → Dependant | tick | `Checkbox` | beside | none | none | `min-h-10` | primary | |
| `:877` | Housing type | single choice | `SelectField`, blank + 7 | above | none | none | full | theme | OK |
| `:900` | Housing stability | single choice | `SelectField`, blank + 3 | above | none | none | full | theme | 4 choices. FM-6 wants taps |
| `:947` | Level of education | single choice | `SelectField`, blank + 7 | above | none | none | full | theme | OK |
| `:969` | Field of study | text | `TextField` | above | none | none | full | theme | |
| `:984` | Currently studying | Yes / No | `YesNoDetail` dropdown | above | none | none | full | theme | FM-6 |
| `:1011` | Disruption to education | Yes / No | `YesNoDetail` dropdown | above | none | none | full | theme | FM-6 |
| `:1073` | Work status | single choice | `SelectField`, blank + 10 | above | none | none | full | theme | OK |
| `:1104` | Role | text | `TextField` | above | none | none | full | theme | |
| `:1121` | Other work status | text | `TextField` | above | none | none | full | theme | |
| `:1158` | Previous job → Role | text | `TextField` | above | none | none | full | theme | one template |
| `:1159` | Previous job → Start / End | date range | `FlexibleRangeField` | above each | “Leave blank if it's ongoing.” | end before start, red line | stacked | theme | FM-7 met |
| `:1193` | Financial hardship | single choice | `SelectField` Not recorded / Yes / No | above, long question | none | none | full | theme | 3 choices. FM-6 wants taps |

### 1E. Caregivers, medical, history

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `caregivers-section.tsx:538` | Who raised you | multiple choice | `Checkbox` in bordered rows `min-h-12` | beside | one intro sentence above | panel error | full-width rows | checked `border-primary bg-primary/5` | 7 choices. Multi-select, so FM-6 does not pick taps vs dropdown |
| `:565` | Who raised you → Describe | text | `TextField` | above | none | none | indented | theme | when Other |
| `:574` | Who raised you → From / To | date range | `FlexibleRangeField` | above | ongoing hint; age hint | end before start | stacked | theme | |
| `:668` | Parents’ relationship | single choice | custom full-width rows, `min-h-12` | none above; `aria-label` only | none | Save error if Other is blank | full-width rows | selected `bg-neutral-900 text-white` | 8 statuses, including Unknown. Closer to FM-1 than to taps |
| `:700` | Describe parents’ relationship | text | `TextField` | above | none | red line | full | theme | |
| `:708` | Started (optional) | date | `FlexibleDateField` date-only | above | none | none | Y/M/D side by side | theme | |
| `:716` | Ended (optional) | date | same | above | none | none | same | theme | |
| `medical-supervision-panel.tsx:213` | Currently taking any medication? | single choice | `ChoiceButtons` Yes / No | above | none | none | wrap | primary | FM-6 met, 40 px |
| `:252` | Supervising professional | multiple choice | `Checkbox` in bordered row `min-h-11` | beside, the name | none | none | full-width rows | checked primary | |
| `:301` | Add professional | single choice | native select | above | none | red line | full; `h-11` then `lg:h-9` | theme | |
| `medical-contacts-section.tsx:238` | Add medical contact → Professional | single choice | native select, own class | above | “Need someone new?” plus a link, 1 line | red line on the form | full | theme | `h-9 text-sm` |
| `:269` | Note (optional) | text | `Input` | above | none | none | full | theme | `h-9` |
| `:276` | Main contact | tick | `FormCheckboxField` | beside | none | none | no min height on the row | primary | |
| `prescriber-field.tsx:64` | Prescribed or supervised by | single choice | `SelectField` | above | none | none | full | theme | |
| `:100` | Add medical contact dialog → Professional | single choice | native select | above | link line | red line | full | theme | `h-9 text-sm` |
| `smart-history-forms.tsx:66` | New issue → Who | single choice | `SelectField` | above | none | none | full | theme | list can be long |
| `:87` | New issue → Describe | text | `TextField` | above | none | none | full | theme | |
| `:101` | New issue → Issue | text | `TextField` | above | placeholder examples | none | full | theme | |
| `:110` | New issue → Started | date | `FlexibleDateField` | above | age hints | none | Year/Age | muted derived half | |
| `:125` | New issue → Ended | date | same | above | ongoing line | none | same | theme | |
| `:138` | New issue → Ended / ongoing | single choice | `SelectField`, 3 | above | none | none | full | theme | FM-6 wants taps |
| `:206` | New event → Event type | single choice | wrapping buttons, not `ChoiceButtons` | legend “Event type”, `text-xs` | none | none | wrap | selected `bg-primary` | TX-1: legend is 12 px. No 44 px height |
| `:237` | New event → Treatment type | single choice | `SelectField` | above | none | none | full | theme | |
| `:266` | New event → Admission type | single choice | `SelectField` | above | none | none | full | theme | |
| `:281` | Facility | text | `TextField` | above | none | none | full | theme | |
| `:289` | Length | text | `TextField` | above | none | none | full | theme | free text |
| `:297` | Who provided it | text | `TextField` | above | placeholder | none | full | theme | |
| `:306` | Medication name | text | `TextField` | above | none | none | full | theme | |
| `:314` | Prescriber | single choice | `PrescriberField` | above | none | dialog error | full | theme | |
| `:329` | Title | text | `TextField` | above | placeholder | none | full | theme | |
| `:339` | Started or Date | date | `FlexibleDateField` | above | age hints | none | Year/Age | theme | |
| `:356` | Ended | date | same | above | ongoing line | none | same | theme | |
| `:371` | Ended / ongoing | single choice | `SelectField`, 3 | above | none | none | full | theme | FM-6 |
| `:390` | Substance status | single choice | `SelectField`, blank + 3 | above | none | none | full | theme | 4 choices. FM-6 |
| `:405` | Abstinent since | date | `FlexibleDateField` date-only | above | none | none | Y/M/D | theme | |
| `:418` | Description | long text | `TextAreaField` | above | none | none | full | theme | |
| `history-section.tsx:756` | Event edit → About | single choice | `SelectField`, 2 | above | none | panel error | full | theme | hidden when context is locked. FM-6 |
| `:773` | Event edit → Who | single choice | `SelectField` | above | none | none | full | theme | |
| `:803` | Event edit → Event type | single choice | `SelectField` | above | none | none | full | theme | long list |
| `:852` | Event edit → Self-harm type | single choice | `SelectField`, blank + 2 | above | none | none | full | theme | 3 choices. FM-6 |
| `:883` | Event edit → Admission type | single choice | `SelectField` | above | none | none | full | theme | |
| `:931` | Event edit → start | date | `FlexibleDateField` | above | age hints | none | Year/Age or Y/M/D | theme | |
| `:948` | Event edit → end | date | same | above | ongoing | none | same | theme | |
| `:964` | Event edit → Resolved / Ongoing | single choice | `SelectField`, 3 | above | none | none | full | theme | FM-6 |
| `:981` | Event edit → Substance status | single choice | `SelectField`, 4 | above | none | none | full | theme | FM-6 |
| `:995` | Event edit → Abstinent since | date | `FlexibleDateField` | above | none | none | Y/M/D | theme | |
| `history-tree-section.tsx:903` | History step → Title | text | hand-built `<input>` `h-11` | **above, `text-xs` muted** | none | none | full | plain border | not `Input`. Label 12 px |
| `:909` | History step → Date | date | `FlexibleDateField` | above | age hints | none | Year/Age | theme | |
| `:923` | History step → Note | long text | hand-built `<textarea>` | above, `text-xs` | none | none | full | plain border | |
| `:711` | History context → About | single choice | `SelectField`, 2 | above | none | none | full | theme | FM-6 |
| `:732` | History context → Category | single choice | `SelectField`, 3 | above | none | none | full | theme | FM-6 |
| `:1034` | History heading screening | single choice | `TreeInlineSelect`, `w-[140px]` | beside, 13 px | none | none | narrow select beside the heading | `text-zinc-900` | **not shown today.** Interview passes `hideScreeningControls`. Background and Edit do not pass `onScreeningChange`. See section 6 |

### 1F. Interview choices that are not record fields

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `interview-section-row.tsx:255` | Born in Australia; Disability; Currently studying; Disruption to education; Financial hardship | Yes / No, 5 rows | two radio buttons | row label above, `text-xs` | client line under | none on the buttons | buttons sit beside the text; the row wraps | FM-9 purple / green / yellow / grey; selected `bg-neutral-900` | FM-9 met. Label 12 px, under TX-1 |
| `interview-section-row.tsx:113` and `interview-stressors.ts:226` | 13 stressor categories | Yes / No | same compact buttons | label above | client comparison | none | wrap | same | 13 rows, one look |
| `interview-page.tsx:999` | Client history: Physical health, Substance use, Mental health, Self-harm, Traumatic events, Other significant events | Yes / No, 6 | `InterviewYnLine` | text on the left | yellow note under the line when needed | none | wraps | FM-9 soft colours; selected `bg-neutral-900` | FM-9 met |
| same | Significant-other history: Physical health, Substance use, Mental health, Self-harm, Significant events | Yes / No, 5 | same | same | same | none | wrap | same | |
| `interview-intimate-section.tsx:631` | Relationship status picker | single choice | full-width rows, `min-h-12` | none | “Tap the right status to confirm it.” | red line | full-width rows | selected `bg-neutral-900`; client choice outlined purple | 11 statuses |
| `:657` | Other relationship status | text | `TextField` | above | hint can be the client line | “Enter the other relationship status.” | full | theme | |
| `interview-relationship-status-line.tsx:52` | Relationship status line | single choice | tap the line to open the picker | the value is the control | yellow “tap to confirm or change” | none | full | FM-9 colours | IV-3 |
| `caregivers-section.tsx:206` | Who raised you line | opens multi-choice | status-style line | the value | none | none | full | neutral | |
| `interview-answer-buttons.tsx:21` | Heading answers, if a question kind is shown | single choice | segmented buttons `min-h-10` | none on the group | none | none | wrap | selected `bg-neutral-900` | includes Not applicable for some kinds. FM-9 says Yes / No lines have no Not applicable. Callers may be unused; see section 6 |
| `interview-client-entry-row.tsx:33` | Client history entry | tick or cross | icon buttons `size-11` | line text | none | none | wrap | client soft | FM-10, not a typed field |
| `intake-link-lines.tsx:246` | Intake link → insurer kind | single choice | two buttons | **none** | none | “Choose WorkCover or Private.” | wrap | selected `border-primary` | |
| `record-panel.tsx:383` | Intake link → search | search | `Input` `min-h-11` | placeholder only | none | panel error | full | theme | |
| `:389` | Intake link → candidate | single choice | result buttons | none | “Best match” on the closest | none | full-width rows | theme | |

### 1G. Clients, contacts, emergency contacts

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `contact-details-form.tsx:351` | Edit details → First name | text | `Input` default `h-9` | above | none | required | stacks on phone; **side by side with Last name from 640 px** | theme | page form, not the panel layout |
| `:360` | Edit details → Last name | text | same | above | none | required | same pair | theme | |
| `:371` | Preferred name | text | `Input` | above | placeholder | none | full | theme | |
| `:379` | Date of birth | date | `DateOfBirthField` | above | age line | under the field | Y/M/D side by side | theme | |
| `:389` | Phone | text | `Input` tel | above | none | none | full | theme | |
| `:398` | Email | text | `Input` email | above | none | none | full | theme | |
| `:407` | Address | text | `Input` | above | placeholder | none | full | theme | |
| `:417` | Notes | long text | `Textarea` | above | placeholder | none | full | theme | only when `showNotes` |
| `:281` | Communication ticks on the page form | tick, 6 | `FormCheckboxField` | beside | none | none | stacked | primary | the Edit page mounts this form twice, so the Communication panel still shows name, date of birth, phone, email and address |
| `client-status-control.tsx` | Account status | single choice | badge + dropdown menu | none as a form label | none | none | badge | status badge colours | saves on pick |
| `organisation-form.tsx:128` | Organisation name | text | `Input` `min-h-11` | above | none | form bottom | full | theme | |
| `:139` | Organisation type | text | same | above | none | same | full | theme | |
| `:149` | Street / Postal address | text | same | above | none | same | pair from 640 px | theme | |
| `:171` | Phone / Fax | text | same | above | none | same | pair from 640 px | theme | |
| `:193` | Fax email | text | same | above | placeholder | same | full | theme | |
| `:205` | Email / Claims email | text | same | above | none | same | pair from 640 px | theme | |
| `:229` | Secure messaging / Website | text | same | above | none | same | pair from 640 px | theme | |
| `professional-form.tsx:289` | Title / First name / Last name | text | `Input` `h-9` | above | none | form bottom | three columns from 640 px | theme | |
| `:320` | Profession | single choice | page select | above | none | same | full | theme | list size depends on the practice |
| `:361` | Organisation, per link | single choice | page select | above, no `htmlFor` | help under the first link only | same | full | theme | repeating link, one template |
| `:387` | Medicare provider no. / secure messaging / phone / email | text | `Input` | above, no ids | none | same | pairs from 640 px | theme | |
| `professions-manager.tsx:36` | Profession name | text | `Input` | above, plain `<label>` | placeholder | form | field and button wrap | theme | |
| `emergency-contact-dialog.tsx:64` | Role, Name, Phone, Email | text | `Input` `h-9` | above | Role placeholder “e.g. Partner” | under the fields | stacked | theme | dialog, not the side panel |
| `emergency-contact-edit-form.tsx:40` | Same four fields on the edit page | text | `Input` | above | same placeholder | under the fields | stacked | theme | second copy of the dialog fields |

### 1H. Funding and appointments

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `claim-form.tsx:142` | Claim → Client | single choice | page select | above | none | form bottom | full | theme; disabled when editing | |
| `:163` | Claim type | single choice | page select | above | none | same | full | theme | |
| `medicare-fields.tsx:25` | Medicare card no. | text | `Input` | above | placeholder “10 digits” | none | full on phone; beside IRN from 640 px | theme | `h-9` |
| `:36` | IRN | text | `Input` | above | placeholder “1” | none | same pair | theme | |
| `:45` | Card expiry | date | `MonthYearField` | above | “This card has expired.” when past, 1 line | none on this field | Month then Year; stacked on phone | theme | DT-8 met |
| `claim-form.tsx:190` | NDIS number | text | `Input` | above | none | none | full | theme | |
| `:198` | Plan management | single choice | two native radios, stacked `min-h-11` | legend above | none | none | stacked | browser radio | not taps, not radio rows |
| `:221` | Plan manager | single choice | page select | above | none | none | full | theme | |
| `:247` | Insurance organisation | single choice | page select | above | none | none | full | theme | |
| `:268` | Insurance reference no. | text | `Input` | above | none | none | full | theme | |
| `:281` | Start / End date | date range | `DateRangeField` | above each | “Leave blank if it's ongoing.” | end before start | stacked; pair from 640 px | theme | DT-8 |
| `funding-approval-form.tsx:536` | Type | single choice | two native radios **in a row**, `flex-wrap` | legend above | none | none | side by side, wraps | browser radio | |
| `:565` | Client | single choice | page select | above | none | form bottom | full | theme | |
| `:590` | Claim | single choice | page select | above | none | same | full; “+ Add claim” can wrap beside | theme | |
| `:633` | Funding approval type | single choice | page select | above | none | same | beside Claim from 640 px | theme | |
| `:662` | Referrer | single choice | page select | above | one line: Medicare required / leave blank | same | full | theme | |
| `:728` | Referral source | single choice | page select, 3 + blank | above | none | same | full | theme | short list, still a dropdown |
| `:756` | Who | single choice | page select | above | none | same | full | theme | |
| `:792` | Describe who | text | `Input`, **no label** | placeholder only | none | same | full | theme | |
| `:813` | Add person → Given name | text | `Input` | above | none | under the mini-form | full | theme | |
| `:825` | Add person → Relationship | single choice | grouped page select, 11 roles | above | none | same | full | theme | |
| `:876` | Describe | text | `Input` | above | placeholder | same | full | theme | |
| `:907` | Referral date | date | `DateField` | above | none | none | full | theme | DT-8 |
| `:915` | Referrer comments | long text | `Textarea` | above | none | none | full | theme | |
| `:939` | Approval start / end | date range | `DateRangeField` | above | ongoing hint | range error | stacked; pair from 640 px | theme | |
| `:956` | Appointments approved | number | `Input type="number"` | above | none | none | pair with attended from 640 px | theme | |
| `:970` | Appointments attended | number, read-only | `Input` `bg-muted` | above | none | none | same pair | **grey fill means locked** | |
| `:981` | Status | single choice | page select, 4 | above | none | none | full | theme | short list, dropdown |
| `approval-type-form.tsx:111` | Approval type → Name | text | `Input` | above | none | form | full | theme | |
| `:120` | Claim type / Duration | single choice | two page selects; Duration has 3 | above | none | form | pair from 640 px | theme | |
| `:152` | No. of appointments | number | `Input` | above | none | form | full | theme | |
| `:180` | Reporting row → Appointment no. | number | `Input` | `text-xs` label | none | none | grid from 640 px | theme | repeating |
| `:210` | Reporting row → Report type | single choice | page select | `text-xs` label | none | none | same grid | theme | |
| `claim-types-manager.tsx:98` | Claim type name, add | text | `Input` | above | placeholder | form | field and button wrap | theme | |
| `:147` | Claim type name, edit | text | `Input` **no visible label** | none | none | none shown | inline | theme | |
| `attach-to-claim-picker.tsx:85` | Attach to claim | single choice | full-width tap buttons `min-h-11` | none as a field label | none | form | full-width rows | selected **`border-slate-700 bg-slate-50`** | CL-1: slate is outside the colour file |
| `appointment-form.tsx:339` | Client | single choice | page select | above | none | form | full | theme | |
| `:369` | Date / Time | date and time | `DateTimeField` | above each | none | per field | stacked; pair from 640 px | theme | DT-8 |
| `:391` | Funding approval | single choice | `FundingApprovalSelect` | above | “Select a client…” when none | none | full | theme | |
| `:401` | Appointment type | single choice | page select | above | none | none | full | theme | |
| `:429` | Duration | single choice | page select, 3 | above | none | none | pair with Mode from 640 px | theme | short list |
| `:446` | Mode | single choice | page select, 2 | above | none | none | same pair | theme | short list |
| `:464` | Location | single choice | page select | above | none | none | full, inside a two-column grid | theme | |
| `:487` | Notes | long text | `Textarea` | above | none | none | full | theme | |
| `appointment-status-control.tsx` | Appointment status | single choice | badge menu | none | none | none | badge | status colours | saves on pick |
| `appointment-type-form.tsx:141` | Nickname / Name | text | `Input` | above | none | form | pair from 640 px | theme | |
| `:162` | Reference number | text | `Input` | above | none | form | full | theme | |
| `:171` | Claim type / Mode | single choice | page selects; Mode has 3 | above | none | form | pair from 640 px | theme | |
| `:203` | Duration / Status | number / single choice | `Input` / page select, Status has 2 | above | none | form | pair from 640 px | theme | |
| `:228` | No-show fee | tick | native checkbox | beside, a sentence | **3 lines** under | none | full | theme | |
| `:262` | Fee row: Fee, Tax, Total, dates, Status | number, read-only, date range, single choice | mixed | above | none | form | 2 then 3 columns from 640 px | Total `bg-muted` means calculated, locked | repeating row |

### 1I. Practice, practitioner, settings, login, search

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `practice-form.tsx:48` | Practice name | text | `Input` | above | none | form | full | theme | |
| `:57` | Location nickname | text | `Input` | above | placeholder, then 2 lines under | form | full | muted help | |
| `:71` | Timezone | text | `Input` | above | none | form | full | theme | typed, not a list |
| `:79` | ABN | text | `Input` | above | none | form | full | theme | |
| `:83` | Phone / Fax | text | `Input` tel | above | none | form | pair from 640 px | theme | |
| `:103` | Email | text | `Input` email | above | none | form | full | theme | |
| `:112` | Website | text | `Input` url | above | none | form | full | theme | |
| `:121` | Address | text | `Input` | above | none | form | full | theme | |
| `practitioner-form.tsx:104` | Title | text | `Input` | above | placeholder “Dr” | form | full | theme | |
| `:113` | First name / Preferred name | text | `Input` | above | none | form | pair from 640 px | theme | |
| `:132` | Last name | text | `Input` | above | none | form | full | theme | |
| `:141` | Registration number / body | text | `Input` | above | placeholder “AHPRA” | form | pair from 640 px | theme | |
| `:160` | Phone / Email | text | `Input` | above | none | form | pair from 640 px | theme | |
| `:180` | Report signature | long text | `Textarea` | above | 1 line | form | full | muted | |
| `:193` | Report introduction | long text | `Textarea` | above | 1 paragraph | form | full | muted | |
| `:205` | Signature image | file | `Input type="file"` | above | 2 muted lines | `text-xs` red under the input | full | theme | |
| `:244` | Calendar start / end | time | `TimeField` | above | none | per field | pair from 640 px | theme | DT-8 |
| `:266` | Time interval | single choice | page select, 3 | above | 1 line | form | full | theme | short list |
| `membership-form.tsx:148` | New practice name | text | `Input` | above | none | form | full | theme | |
| `:156` | Timezone | text | `Input` | above | none | form | full | theme | |
| `:200` | Practice | single choice | page select | above | none | form | full | theme | |
| `:244` | Role / Medicare provider number | text | `Input` | above | none | form | pair from 640 px | theme | |
| `:285` | Availability: Day, Start, End, Mode | single choice and time | page selects and `TimeField` | Day and Mode labels `text-xs` | none | form | four columns from 640 px | theme | |
| `email-template-form.tsx:183` | Name | text | `Input` | above | none | form | full | theme | |
| `:193` | Subject | text | `Input` | above | none | form | full | theme | |
| `:203` | Message | long text | `Textarea` forced to `text-sm` | above | system note above the form, 1–3 lines | form | full | theme | PH-3: 14 px on a phone |
| `:217` | Insert variable | not a field | chips | heading above | disabled chip title | none | wrap | theme | |
| `:252` | CC preset | text | `Input` | above | placeholder | form | full | theme | |
| `:262` | BCC preset | text | `Input` | above | placeholder | form | full | theme | |
| `:279` | Has action button | tick | shared `Checkbox` | beside | none | none | full | primary | |
| `:298` | Action button label | text | `Input` | above | 2 lines when not a system template | form | full | muted | |
| `report-type-form.tsx:59` | Report type name | text | `Input` | above | none | form | full | theme | |
| `:69` | Template | single choice | page select, 4 | above | none | form | full | theme | short list |
| `app/login/page.tsx:54` | Email | text | `Input` | above | placeholder | form-level red line | full | theme | could not open: see section 5 |
| `:66` | Password | text | `Input` password | above | none | same | full | theme | |
| `clients-table.tsx:67` | Clients → search | search | `Input` | **placeholder only**; `aria-label` | none | none; empty line | `max-w-sm`, `h-9` | theme | |
| `assessments-table.tsx:93` | Assessments → Type filter | single choice | page select | **beside** the select from 640 px; above on a phone | none | none | full width, `max-w-xs` | theme | list omits several assessments; see section 6 |
| `feedback-over-time-table.tsx:82` | Feedback → From / To | date range | `DateRangeField` | above | none | range error | stacked | theme | |
| `appointments-filter.tsx` | Appointments → Upcoming / Past / All | single choice | link buttons `size="sm"` | none | none | none | wrap | active = primary button | not a form field; 28 px |
| `session-notes-filter.tsx` | Session notes → All / Draft / Finalised | single choice | same buttons | none | none | none | wrap | same | |
| `calendar-controls.tsx` | Calendar → Day / Week / Month | single choice | segmented links on a phone, buttons on desktop | none | none | none | `text-xs` on a phone | theme | |
| `confirm-dialog.tsx:133` | Type DELETE | text | `Input` | above, “Type DELETE to confirm” | description sentence | confirm stays disabled until the text matches | full | theme | |
| `import-sage-sr-dialog.tsx:242` | Import SAGE-SR → PDF files | file | native file input | above | dialog description | per-file red line | full | theme | |
| `start-assessment-row.tsx` | Start assessment, when preselected | single choice | full-width row buttons `min-h-14` | row text | none | `role="alert"` | full | selected `border-foreground bg-muted/60` | |

### 1J. Reports, plans, session notes, send panel

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `report-form.tsx:767` | Funding approval | single choice | page select | above | none | form-level | full | theme | `h-9 text-sm` |
| `:791` | Outstanding required reporting | single choice | page select | above | none | none | full | theme | |
| `:815` | Report type | single choice | page select | above | placeholder option | Save stays off until chosen | full | theme | |
| `:836` | Address report to | single choice | page select | above | none | none | full | theme | |
| `:854` | Report date | date | `DateField` | above | none | none | full | theme | DT-8 |
| `:871` | SAGE Core import | single choice | native radios in a column | label above, no `htmlFor` | none | incomplete imports disabled, muted | stacked | muted | options come from the database |
| `:878` | SAGE Background import | single choice | native radios, including None | same | none | same | stacked | muted | |
| `:886` | SAGE Personality import | single choice | same | same | none | same | stacked | muted | |
| `:929` | Appointments to include | multiple choice | native checkbox `h-4 w-4` in a table row | table headers | reporting-period line, muted | preview error | table scrolls sideways | theme | third checkbox look |
| `:986` | Date range when no approval | date range | `DateRangeField`, end required | above | none | preview and range error | stacked | theme | |
| `letter-body-editor.tsx` | Letter body | long text | Tiptap | no field label; toolbar Bold / Heading / lists | “This letter will be generated once you save this draft.” | form | full | theme | |
| `editable-paragraph.tsx:28` | Clinical summary, recommendations, referral notes, SAGE draft paragraphs | long text | raw textarea, no border until hover | heading above, not a `<label>` | placeholder | form | full | theme; SAGE exclusion uses attention; alerts use destructive | `text-sm`, so 14 px on a phone |
| `sage-sr-diagnostic-report-editor.tsx:78` | SAGE draft paragraphs (Introduction, exclusion, background, alerts, diagnoses, …) | long text | `EditableParagraph` | uppercase muted caption above | none | form line | full | attention on exclusion; destructive on alerts | count of diagnosis paragraphs depends on the report |
| `treatment-plan-form.tsx:209` | Start / End date | date range | `DateRangeField` | above | ongoing hint | range error | stacked | theme | |
| `:230` | Diagnosis | long text | `Textarea` | above | help line; placeholder | none | full | theme | |
| `:244` | Report date | date | `DateField` optional | above | none | none | full | theme | |
| `:262` | Therapeutic target | text | `Input` | above | placeholder | none | full | theme | |
| `form-fields.tsx:267` | SMART goals | list entry | repeating `Input` | group label, no `htmlFor` | placeholder | none | full | theme | |
| `:124` | Treatment modalities | multiple choice, 2 + Other | `FormCheckboxField` | beside | none | none | two columns from 640 px | primary tick | |
| `:140` | Other modality | list entry | `Input` | “Other” | placeholder “Custom item” | none | full | theme | |
| `:180` | Treatment model | single choice | `RadioGroup` + small round radio, label beside | beside each option; card title is the group | none | none | stacked | primary radio | not full-width rows |
| `:67` | Ongoing assessment tools | multiple choice, 3 | `FormCheckboxField` | beside | none | none | two columns from 640 px | primary | |
| `:223` | Other support services | multiple choice, 6 | `FormCheckboxField` | beside; sublines are read-only | none | none | stacked | primary | |
| `:345` | Suicide attempt → Date | date | `FlexibleDateField` | legend “Date” | year/age hints; “Enter at least the year.” | red line | Year/Age then Month/Day | muted derived half | DT-7 |
| `:366` | Suicide attempt → Notes | text | `Input` | `text-xs` | placeholder | none | full | theme | |
| `crisis-plan-form.tsx:149` | Date of plan | date | `DateField` | above | none | required | full | theme | |
| `crisis-plan/form-fields.tsx:170` | Contact → Role, Name, Phone, Email | text | `Input` | above | placeholders | Name required | stacked on phone; two columns from 640 px | theme | |
| `:78` | Other, on each tick list | list entry | `Input` | “Other” | placeholder “Custom item” | none | full | theme | |
| `crisis-plan/form-fields.tsx:16` | Emergency numbers | multiple choice, 11 ticks | `FormCheckboxField` | beside | none | none | stacked | primary tick, 16 px | |
| same | Doing well | multiple choice, 10 | same | beside | none | none | stacked | same | |
| same | Stay well | multiple choice, 9 | same | beside | none | none | stacked | same | |
| same | Becoming unwell | multiple choice, 22 | same | beside | none | none | stacked | same | |
| same | Get better | multiple choice, 15 | same | beside | none | none | stacked | same | |
| same | Unwell | multiple choice, 17 | same | beside | none | none | stacked | same | |
| same | Crisis response | multiple choice, 9 | same | beside | none | none | stacked | same | |
| `session-notes-editor.tsx:42` | Practitioner notes | long text | `Textarea`, borderless | card title, not `htmlFor` | placeholder | save error on the panel | full | theme | |
| `:58` | Same notes, fullscreen | long text | `Textarea` `text-base` | “Practitioner notes” | same placeholder | same | full screen | theme | |
| `session-date-time-editor.tsx:70` | Session date / time | date and time | `DateTimeField` | above | time optional | under the fields | stacked | theme | **no importer found** |
| `send-email-panel.tsx:322` | To | email | `Input` | above | “No email address on file…” when missing; placeholder when editable | panel alert | full | locked To uses `bg-muted`, meaning not editable | |
| `:353` | CC | email | `Input` | above | placeholder “Optional” | same | full | theme | communication only |
| `:368` | BCC | email | `Input` | above | placeholder “Optional” | same | full | theme | |
| `:387` | Subject | text | `Input` | above | none | same | full | theme | |
| `:401` | Message | long text | `Textarea` `text-sm` | above | unfilled-variable line | same | full | theme | PH-3 |
| `send-kinds.tsx:1153` | Email template | single choice | page select | above | none | same | full | theme | options from the practice |
| `:1178` | Insert variable | chips | buttons | heading | disabled title | none | wrap | theme | |
| `:1198` | Assessments to send | multiple choice | toggle chips | heading | none | at least one must stay on | wrap | theme | |
| `:1222` | Known clinic addresses | single choice | page select | above | none | same | full | theme | |

### 1K. Assessment form engine

Every questionnaire, practitioner assessment, client form, intake and the Agreement tick is drawn by `ElementControl`. Callers: `client-questionnaire-form.tsx`, `questionnaire-practitioner-form.tsx`, `practitioner-assessment-form.tsx`, and `app/q/client-assessment-form.tsx`. One row per element type. Question text, help and option labels come from the definition. The client form also shows the Agreement body as text; the accept control is the tick element.

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `element-control.tsx:59` | Yes / No | single choice | `RadioOptionList` | question above, bold on numbered forms | `helpText` above the control: `text-sm` on questionnaires, `text-xs` on section forms | red outline on the question and one red line under it. Option rows do not turn red | full-width rows `min-h-11` | selected `border-primary bg-primary/5` | FM-1, FM-4, AT-7, AT-8 |
| `:59` | Radio | single choice | same | same | same | same | same | same | FM-1 |
| `form-rules.ts:137` | In-person option | single choice, last row | same list | the row label | none | same question error | full-width row | same | FM-1, CP-3. Intake Yes / No has no in-person row |
| `:74` | Checkbox | multiple choice | native checkbox in a bordered row | option text in the row | `helpText` | row `border-destructive` plus the question outline | `min-h-11` rows | selected primary | FM-1. Not the shared `Checkbox` |
| `:120` | Tick | tick | bordered row; the question is the row label | on the row, with `*` when required | group hint “Answer at least one of these.” | row border | `min-h-11` | selected primary | FM-1, AT-12. Agreement uses this |
| `:207` | Short text | text | `Input` `min-h-11` | question above | `helpText` | destructive border on the box | full | theme | FM-1 |
| `:208` | Medicare / NDIS on file | not typed until Change | bordered row + Change | the partial number | none | none | full | theme | CP-11 |
| `:193` | Long text | long text | `Textarea` `min-h-28` | question above | `helpText` | destructive border | full | theme | FM-1 |
| `:251` | Date, not a date of birth | date | `DateField`, label hidden | question above | none on the control | invalid border | full | theme | DT-8 Date. Native phone picker |
| `:252` | Date of birth | date | `DateOfBirthField`, label hidden | question above | age line | invalid border; intake future date is a form message | Y/M/D side by side | theme | DT-8 |
| `:238` | Month and year | date | `MonthYearField`, label hidden | question above | none | invalid border | Month then Year; stacks on phone | theme | FM-1, DT-8 |
| `:152` | Text list | list entry | growing `Input`s | question above; boxes have placeholders only | `helpText` | destructive border on each box | full | theme | FM-1 |
| `:163` | Person list | list entry | `ListEntryInput` | question above | add hint when the last card is incomplete | card border | one field per line | theme | FM-1, CP-7 |
| `:178` | History list | list entry | `ListEntryInput` | question above | none on What; When uses the flexible-date hints | card border | stacked | theme | |
| `:118` | Note | none | muted text | none | the note is the text | none | full | muted | FM-1 |
| `assessment-details-card.tsx:147` | Assessment details → Date | date | `DateField` | above | none | “Enter a valid date.” / “The date can't be in the future.” | full | theme | AT-4. Client name is text, not a field |

Person-list inner fields, `list-entry-input.tsx`. Captions are `text-sm font-medium` above the control. Errors show on the card border, not under each inner field. All stack on a phone.

| File and line | Screen | Kind | Built | Label | Help | Error | Phone | Colours | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `:599` | First name | text | `Input` `min-h-11` | above | definition help, or “Initials are fine.” | card border | full | theme | |
| `:625` | Last name | text | same | above | optional help | card | full | theme | |
| `:675` | Age | date | `FlexibleDateField` person | above | Year/Age captions under the boxes, plus the fill-in hint | none on the field | Year/Age side by side | muted derived half | same dial as the family panel |
| `:567` | Passed away, when combined with Age | tick | native checkbox, **no bordered row** | beside | none | none | `min-h-11` | theme | FM-5’s Age and Passed away line is not how this is drawn; they stack |
| `:649` | Passed away, alone | tick | bordered row | on the row | none | none | `min-h-11` | selected primary | |
| `:694` | Year they passed away | date | `FlexibleDateField` date-only | above | “A rough guess is fine.” | none | Y/M/D | theme | |
| `:698` | Relationship | single choice | `RadioOptionList` | above | none | none | full-width rows | selected primary | FM-1. Choices from the definition |
| `:718` | Lives with you? | single choice | `RadioOptionList` Yes / No | above | none | none | full-width rows | same | FM-1 |
| `:733` | From year / To year | date range | `FlexibleRangeField` date-only | above | “Leave blank if it's ongoing.” | range error | stacked | theme | |
| `:767` | Phone, Role, Organisation | text | `Input` | above | none | card | full | theme | |
| `:788` | How it ended | single choice | `RadioOptionList` | above | none | none | full-width rows | selected primary | choices from the definition |
| `:838` | History → What | text | `Input` | above | none | card | full | theme | |
| `:848` | History → When | date | `FlexibleDateField` | above | age hints; “Previously entered: …” | none | Year/Age or Y/M/D | theme | DT-7 |

## 2. Every single choice

Ben wants one look. Today there are at least eight.

| Look | Where |
| --- | --- |
| Full-width radio rows | Assessment Yes / No and radio; person-list Relationship, Lives with you, How it ended |
| Wrapping tap buttons | `ChoiceButtons`; living Full-time / Part-time / No; new-event type; insurer WorkCover / Private; attach-to-claim |
| Dropdown | Most record forms, page forms, filters, and several background fields with 2–4 choices |
| Compact Yes / No buttons | Interview demographic rows, stressors, history headings |
| Native radio, small circle, label beside | Plan management; funding Type; SAGE import picker; treatment model (`RadioGroup`) |
| Full-width custom rows, selected near-black | Parents’ relationship; interview relationship-status picker |
| Segmented switch | Calendar Day / Week / Month; appointment and session-note filters |
| Badge menu | Client status; appointment status |
| Date lists | Year, Month, Day, Month-and-year, Time — one value each, drawn as selects |

### 2A. Record and background choices

| File and line | Screen | How | Options |
| --- | --- | --- | --- |
| `relationship-panel-shared.tsx:432` | Person → Sex | taps, wrap | Female, Male, Another term, Prefer not to say |
| `:343` | Person → child Type | dropdown | 5 child types |
| `:367` | Person → sibling Type | taps or dropdown | 2, 3 or 6, depending on the block |
| `:441` | Person → Parent | taps | Mother, Father |
| `:453` | Person → caregiver Relationship | dropdown | blank + 6 |
| `:485` | Person → Health | dropdown | blank + 4 |
| `:517` | Person → Living situation | dropdown | blank + 5 |
| `:530` | Person → Dependency | dropdown | blank + 4 |
| `:548` | Person → Supportive | taps, wrap | No, Somewhat, Yes, Not recorded |
| `:561` | Person → Conflict | taps, wrap | same 4 |
| `:623` | Block → Relationship status | dropdown | blank + status list |
| `:656` | Block → Arrangement | dropdown | blank + 6 |
| `:699` | Block → Children | dropdown | Select…, Yes, None, Not asked |
| `:758` | Move → Relationship | native radio | one per target |
| `:777` | Move → Role | native radio | roles for that block |
| `:798` | Move → Type | native radio | types for that role |
| `new-relationship-panel.tsx:165` | New relationship → Sex | dropdown | blank + 4 |
| `new-person-draft-form.tsx:164` | New person → Relationship | taps or dropdown | placement list |
| `caregivers-section.tsx:977` | Place person → Relationship | dropdown | Choose… + placements |
| `caregivers-section.tsx:668` | Parents’ relationship | full-width rows | 8 statuses |
| `demographics-section.tsx:497` | Client → Sex | dropdown | blank + 4 |
| `:550` | Sexual orientation | dropdown | blank + 9 |
| `fields.tsx:244` | Disability; Currently studying; Disruption | dropdown | Not recorded, Yes, No — three fields |
| `demographics-section.tsx:745` | Who lives in the home | dropdown | blank + 3 |
| `:791` | Each household person | custom taps | Full-time, Part-time, No — one per person |
| `:877` | Housing type | dropdown | blank + 7 |
| `:900` | Housing stability | dropdown | blank + 3 |
| `:947` | Education level | dropdown | blank + 7 |
| `:1073` | Work status | dropdown | blank + 10 |
| `:1193` | Financial hardship | dropdown | Not recorded, Yes, No |
| `personal-details-panel.tsx:282` | Born in Australia? | taps | Yes, No |
| `:376` | ATSI | taps | Yes, No, Prefer not to say |
| `:402` | Cultural background? | taps | Yes, No |
| `:455` | Language? | taps | Yes, No |
| `:510` | Religion? | taps | Yes, No |
| `medical-supervision-panel.tsx:213` | Taking medication? | taps | Yes, No |
| `:301` | Add professional | dropdown | practice professionals |
| `medical-contacts-section.tsx:238` | Add contact → Professional | dropdown | professionals |
| `prescriber-field.tsx:64` | Prescriber | dropdown | contacts + Add |
| `:100` | Add prescriber dialog | dropdown | professionals |
| `smart-history-forms.tsx:66` | New issue → Who | dropdown | people + Other |
| `:138` | New issue → Ended / ongoing | dropdown | 3 |
| `:206` | New event → Event type | custom taps | Episode, Treatment, Other |
| `:237` | Treatment type | dropdown | blank + 4 |
| `:266` | Admission type | dropdown | blank + 4 |
| `:371` | Ended / ongoing | dropdown | 3 |
| `:390` | Substance status | dropdown | blank + 3 |
| `history-section.tsx:756` | Event → About | dropdown | Self, Significant other |
| `:773` | Event → Who | dropdown | people + Other |
| `:803` | Event → Event type | dropdown | event types |
| `:852` | Self-harm type | dropdown | blank + 2 |
| `:883` | Admission type | dropdown | 5 |
| `:964` | Resolved / Ongoing | dropdown | 3 |
| `:981` | Substance status | dropdown | 4 |
| `history-tree-section.tsx:711` | Context → About | dropdown | 2 |
| `:732` | Context → Category | dropdown | 3 |
| `:1034` | History screening | narrow dropdown | Select…, Yes, No, Not asked — hidden by current callers |
| `interview-section-row.tsx:255` | 5 demographic Yes / No | compact buttons | Yes, No |
| `interview-stressors.ts:226` | 13 stressor Yes / No | compact buttons | Yes, No |
| `interview-page.tsx:999` | 11 history Yes / No | compact buttons | Yes, No |
| `interview-intimate-section.tsx:631` | Relationship status | full-width rows | 11 statuses |
| `interview-answer-buttons.tsx:21` | Heading answers | segmented | depends on kind, sometimes Not applicable |
| `intake-link-lines.tsx:246` | Insurer kind | two buttons | WorkCover, Private |
| `record-panel.tsx:389` | Link candidate | result rows | matches |

### 2B. Page forms, filters, plans, send

| File and line | Screen | How | Options |
| --- | --- | --- | --- |
| `claim-form.tsx:142` | Client | dropdown | clients |
| `:163` | Claim type | dropdown | claim types |
| `:198` | Plan management | native radio, stacked | Plan managed, Self-managed |
| `:221` | Plan manager | dropdown | organisations |
| `:247` | Insurance organisation | dropdown | organisations |
| `funding-approval-form.tsx:536` | Type | native radio, side by side | Referral, Funding approval |
| `:565` | Client | dropdown | clients |
| `:590` | Claim | dropdown | claims |
| `:633` | Approval type | dropdown | types |
| `:662` | Referrer | dropdown | professionals |
| `:728` | Referral source | dropdown | Self-referral, Family or friend, Other |
| `:756` | Who | dropdown | people + Other |
| `:825` | Add person → Relationship | dropdown | 11 roles |
| `:981` | Status | dropdown | Active, Expired, Exhausted, Cancelled |
| `approval-type-form.tsx:120` | Claim type | dropdown | claim types |
| `:138` | Duration | dropdown | No limit, 12 months, 24 months |
| `:210` | Report type on a requirement row | dropdown | report types |
| `attach-to-claim-picker.tsx:85` | Claim | full-width taps | claims |
| `appointment-form.tsx:339` | Client | dropdown | clients |
| `:391` | Funding approval | dropdown | approvals |
| `:401` | Appointment type | dropdown | types |
| `:429` | Duration | dropdown | 50, 80, 110 min |
| `:446` | Mode | dropdown | Face to face, Online |
| `:464` | Location | dropdown | practices |
| `appointment-type-form.tsx:171` | Claim type | dropdown | claim types |
| `:189` | Mode | dropdown | No default, Face to face, Online |
| `:215` | Status | dropdown | Active, Inactive |
| `:313` | Fee-row status | dropdown | Active, Inactive |
| `membership-form.tsx:200` | Practice | dropdown | practices |
| `:292` | Availability day | dropdown | 7 weekdays |
| `:329` | Availability mode | dropdown | Face to face, Online, Both |
| `practitioner-form.tsx:266` | Time interval | dropdown | 15, 30, 60 min |
| `report-type-form.tsx:69` | Template | dropdown | 4 templates |
| `professional-form.tsx:320` | Profession | dropdown | professions |
| `:361` | Organisation on a link | dropdown | organisations |
| `client-status-control.tsx` | Account status | badge menu | next statuses |
| `appointment-status-control.tsx` | Appointment status | badge menu | next statuses |
| `report-form.tsx:767` | Funding approval | dropdown | approvals + none |
| `:791` | Outstanding reporting | dropdown | requirements + none |
| `:815` | Report type | dropdown | report types |
| `:836` | Address report to | dropdown | Referrer, Client, No recipient |
| `:871` | SAGE Core | native radio | imports |
| `:878` | SAGE Background | native radio | None + imports |
| `:886` | SAGE Personality | native radio | None + imports |
| `treatment-plan/form-fields.tsx:180` | Treatment model | small radio, label beside | 2 models |
| `send-kinds.tsx:1153` | Email template | dropdown | templates |
| `:1222` | Known clinic addresses | dropdown | addresses |
| `assessments-table.tsx:93` | Assessment type filter | dropdown | All + 7 codes |
| `appointments-filter.tsx` | Appointment filter | buttons | Upcoming, Past, All |
| `session-notes-filter.tsx` | Session-note filter | buttons | All, Draft, Finalised |
| `calendar-controls.tsx` | Calendar view | segmented | Day, Week, Month |
| `start-assessment-row.tsx` | Preselected assessment | row buttons | enabled assessments |

### 2C. Assessment engine and date lists

| File and line | Screen | How |
| --- | --- | --- |
| `element-control.tsx:59` | Every `yes_no` question | radio rows |
| `:59` | Every `radio` question | radio rows |
| `form-rules.ts:137` | In-person row, when switched on | last radio row |
| `list-entry-input.tsx:709` | Person → Relationship | radio rows |
| `:722` | Lives with you? | radio rows, Yes / No |
| `:797` | How it ended | radio rows |
| `year-month-day-selects.tsx:76` | Date of birth Year | dropdown |
| `:102` | Date of birth Month | dropdown |
| `:128` | Date of birth Day | dropdown |
| `month-year-field.tsx` | Card expiry Month | dropdown |
| same | Card expiry Year | dropdown |
| `flexible-date-field.tsx:152` | Flexible date-only Year, Month, Day | dropdowns |
| `:217` | Flexible Year or Age | one hidden dropdown; the closed look has no arrow |
| `:97` | Flexible Month | dropdown |
| `:121` | Flexible Day | dropdown, always 1–31 |
| `time-field.tsx:51` | Time | dropdown |

`DateField` is the phone’s date picker, not a list of options.

**Single-choice count: 162.**

| Part | Table rows | Counted sites |
| --- | --- | --- |
| 2A | 64 | 92 — `YesNoDetail` is 3 questions (+2); demographic Yes / No is 5 (+4); stressors are 13 (+12); history Yes / No is 11 (+10) |
| 2B | 52 | 52 |
| 2C | 16 | 18 — the flexible date-only row is Year, Month and Day (+2) |
| Total | 132 | **162** |

Assessment Yes / No and radio are counted once each, as control types, because each instrument’s questions live in the database. Date lists are included because each one picks a single value. Household “one per person” taps are counted once, as a template.

## 3. Shared field components and callers

| Component | File | Callers | Same job as |
| --- | --- | --- | --- |
| `Input` | `components/ui/input.tsx` | almost every text field | hand-built `<input>` on the history step |
| `Textarea` | `components/ui/textarea.tsx` | notes, plans, send panel, session notes | `EditableParagraph`; history-step `<textarea>`; Tiptap letter body |
| `Label` | `components/ui/label.tsx` | most page forms | plain `<label>`, `Field`, date legends, list captions |
| `Checkbox` | `components/ui/checkbox.tsx` | contact ticks, plans, caregivers, medication | native checkboxes on assessments, reports, person Not known, appointment-type fee |
| `RadioGroup` | `components/ui/radio-group.tsx` | treatment model only | `RadioOptionList` uses it inside full-width rows |
| `Field`, `TextField`, `TextAreaField`, `SelectField`, `ChoiceButtons`, `YesNoDetail` | `components/client-background/fields.tsx` | background panels, history, caregivers, medication, prescriber | page forms copy their own label + `Input` + select class |
| `RadioOptionList` | `components/assessments/form/radio-option-list.tsx` | assessment Yes / No and radio; person-list relationship, lives with, how ended | interview Yes / No; `ChoiceButtons` |
| `ElementControl` | `element-control.tsx` | every assessment form | interview does not use it (AT-1 exception) |
| `ListEntryInput` | `list-entry-input.tsx` | person and history lists | background person panel is a separate form |
| `TextListInput` | `text-list-input.tsx` | text-list questions | |
| `DateField` | `date-field.tsx` | assessment dates, report date, plan dates, referral date, details card | |
| `DateOfBirthField` | `date-of-birth-field.tsx` | client contact forms; assessment keys containing `date_of_birth` | |
| `DateRangeField` | `date-range-field.tsx` | claim, approval, treatment plan, appointment-type fees, report range, feedback filter | `FlexibleRangeField` for partial dates |
| `DateTimeField` | `date-time-field.tsx` | appointment form; unused session editor | |
| `TimeField` | `time-field.tsx` | appointments, membership, practitioner calendar | |
| `MonthYearField` | `month-year-field.tsx` | Medicare expiry; assessment `month_year` | |
| `FlexibleDateField` | `flexible-date-field.tsx` | person dates, history, jobs’ sibling range, suicide attempts, person-list age | |
| `FlexibleRangeField` | `flexible-range-field.tsx` | jobs, caregiver years, person-list years | |
| `YearMonthDaySelects` | `year-month-day-selects.tsx` | inside date of birth, month-year, flexible date-only | flexible Month and Day are a second copy of the same selects |
| `FormCheckboxField` | copied in `treatment-plan/form-fields.tsx` and `crisis-plan/form-fields.tsx` | plans; contact page ticks; medical Main contact | |
| `MedicareFields` | `medicare-fields.tsx` | claim form; interview Medicare editor | |
| `FundingApprovalSelect` | `funding-approval-select.tsx` | appointment form | |
| `ControlledContactDetailsFields` | `contact-details-form.tsx` | add client; personal details panel | page `ContactDetailsForm` is a second layout of the same fields |
| Page `selectClassName` | copied in 12 files | claims, approvals, appointments, contacts, reports, send panel, filters | `SelectField`; date selects |
| `PrefilledTag` | `components/shared/prefilled-tag.tsx` | practitioner assessment forms | client pre-fill hint is a different muted sentence (CP-11) |
| `ConfirmDialog` typed field | `confirm-dialog.tsx` | high-risk deletes | |
| Record-panel search | `record-panel.tsx` | choosing a record | clients-list search |
| Send panel fields | `send-email-panel.tsx` | every send | |

There is no shared `Select` component. Dropdowns are native `<select>` with a class string copied per form.

Two layouts of client contact details: the panel layout (`min-h-11`, one field per line) and the Edit page layout (`h-9`, first and last name side by side from 640 px).

## 4. The guide: TX, FM, PH, CP, AT

Rules that say how a field looks, and where the guide is silent or the code differs.

### Contradictions

| Rules | What conflicts |
| --- | --- |
| **FM-1 vs FM-6** | FM-1: assessment single choices are full-width radio rows. FM-6: record-form choices of four or fewer are tap buttons. Ben has now decided a single choice looks the same everywhere. The two rules cannot both stay as written. |
| **FM-1 vs FM-9** | Interview Yes / No is two compact buttons on one line, by FM-9. That is a third single-choice look, required by the guide. |
| **FM-5 vs PH-2 vs the date dial** | FM-5: one field per line, except Age and Passed away. PH-2: one column on phones, except Year / Month / Day. DT-7 also puts Year and Age on one line. The relationship block puts Started and Ended on one line at every width (`grid-cols-2`), which none of these exceptions allow. |
| **TX-1 vs TX-4 vs what code does** | TX-1 sets label size. It does not say the label sits above. TX-4 spaces “a label and its control” without saying which comes first. LS-1 puts the label above the value on read-only rows. The flexible-date dial puts “Year” and “Age now” under the boxes. |
| **CL-2 vs the date dial vs locked fields** | CL-2: grey means not started or nothing to flag. Read-only inputs use `bg-muted` and mean locked. The Year / Age dial uses `bg-muted` to mean “filled in for you”. Living-situation taps use `bg-muted` to mean selected. |
| **PH opening vs this round** | PH: designed for a 390 px phone first. This audit was asked to check 375 px. |
| **CP-9 comment vs AT-9** | `assessment-form-core.tsx:175` says client forms never indent. AT-9 and CP-9 say sub-questions are indented. The client form does not pass `disableIndent`, so follow-ups are indented. |
| **FM-15 vs practitioner one-section form** | FM-15: questions sit directly under the header. The practitioner assessment still wraps them in a card. |

### Missing rules

The guide does not say:

- where a field label goes (above, under, beside);
- where help text goes, or that it is one place;
- what a grey fill on an editable control means;
- how a dropdown looks, including whether it shows an arrow;
- a shared dropdown component;
- how errors look on a record form (FM-4 is written for assessment questions);
- how search and filter boxes look;
- how checkboxes look outside assessments (FM-1 covers assessment ticks only);
- whether “Not recorded” counts toward FM-6’s four;
- the look of filters, badge menus, and calendar view switches.

### Code that does not match a rule

| Rule | Where the code differs |
| --- | --- |
| FM-1 | Interview and record forms use other single-choice looks. Expected until the new rule exists. Assessment engine itself matches FM-1. |
| FM-4 | Record forms show one error at the bottom, not a red line under the field. Date of birth and a few panel fields do show a line under the field. |
| FM-5 | Person panel is one field per line. Relationship Started / Ended share a row. Many page forms pair fields from 640 px. |
| FM-6 | Applied in some background panels. Not applied on page forms. Several background lists of 3 or 4 are still dropdowns (`YesNoDetail`, housing, hardship, Children, history status). Client Sex is a dropdown; person Sex is taps. New-relationship Sex is a dropdown. |
| FM-7 / DT-8 | Dates in the audited forms use the shared tools. Flexible Day lists 1–31 and does not limit days to the month (DT-8 point 5). |
| PH-1 | Date tools, assessment rows, contact panel inputs: 44 px. `TextField`, `SelectField`, page selects, `ChoiceButtons`, plan checkboxes, filter buttons: under 44 px. Known gap already records the default button height. |
| PH-2 | Most `sm:` pairs stack at 375 px. Relationship dates do not. |
| PH-3 | Page selects, send-panel message, email-template message, and `EditableParagraph` stay 14 px. |
| TX-1 | Several labels are 12 px: history step, new-event type, interview row labels, fee-row labels. |
| CL-1 | Selected interview buttons use `bg-neutral-900`. Attach-to-claim uses `slate`. Group headings use `slate`. The colour guard does not flag those families. |
| CP-2 | Client pages use the form engine. Confirmed in code. |
| AT-7 | Questionnaire help is `text-sm`; section-form help is `text-xs`. |
| DT-7 | `DateOfBirthField` accepts `clientFacing` and ignores it. |

## 5. Phone at 375 px

**How this was checked.** The dev server started, but `/login` returned a runtime error: Supabase URL and key are not set in this environment. No signed-in screen could be opened, and no database was used. A 375×812 screenshot of that error page is not a form check.

Instead, the person-panel controls were rebuilt as a static page using the same widths, heights, wrapping and captions as the code, and Chrome rendered it at **375 px** wide. That render is a layout check, not a screenshot of the running app. Column pairing that uses `sm:` (640 px) stacks at 375 px in the class names; those were not re-rendered.

What the 375 px render showed:

| Control | What happened |
| --- | --- |
| Person → Sex taps | “Prefer not to say” wrapped onto a second line. Buttons stayed inside the panel. |
| Person → Supportive taps | “Not recorded” wrapped onto a second line. |
| Date of birth or age | Year and Age boxes fitted side by side. Captions sat under the boxes. The Age box was grey. Neither box showed an arrow. Month and Day selects showed native arrows and fitted. |
| Help text | Three lines of secondary text around one date: two captions and the fill-in sentence. |
| Relationship Started and Ended | Two date fields side by side. Each Year / Month / Day select was crushed. The visible text read “Yea”, “Mo”, “Da”. |
| Assessment Yes / No | Full-width rows fitted. |
| Interview Yes / No | Label and the two buttons fitted on one line. |

Other phone risks read from class names, not rendered:

- Clients search is `max-w-sm` and `h-9`.
- Report appointment table scrolls sideways.
- Page selects are 36 px tall and 14 px text.
- Crisis-plan contact fields stack below 640 px; the two-column grid starts at `sm`.
- Month-and-year stacks below 640 px.
- Flexible Month and Day use `w-0 flex-1`, so they shrink rather than overflow. Year / Month / Day on a full-width date of birth should fit at 375 px; this was not rendered in the running app.
- History screening select is `w-[140px]`. It is not shown by current callers.

## 6. Unsure, noticed, method

### Unsure

- Assessment option labels and which lists a definition turns on. Not read: no database.
- Whether “Not recorded” counts as one of FM-6’s four. The `ChoiceButtons` comment counts it. If it does not, Client Sex (4 values) and Person Health (4 values) change category.
- `InterviewAnswerButtons` and `InterviewLinedRow`: the buttons still exist; current history headings use `InterviewYnLine`. Whether any heading still mounts the older buttons was not proven on a running page.
- `SessionDateTimeEditor`, `QuestionnaireLinkPanel`, `HistorySection`, `InterviewFieldsEditor`, `InterviewLivingEditor`: no live importer found, except `EventEditor` from the history tree.
- History screening dropdown: code path exists; current Background, Edit and interview callers do not show it.
- Native select arrows: the class strings do not hide them, except the Year / Age dial, whose select is invisible. iPhone shows a wheel. Not checked on a device.
- Assessments type filter lists All, PHQ-9, GAD-7, ASSIST, ASQ, BTP, PSF, Stressors. Other assessments are missing from the filter. Product question, not changed.
- Child Type taps branch slices to 4 options. It does not run while `CHILD_TYPES` has 5 values.
- Flexible Day 1–31 can offer 31 February. The date-of-birth field does limit days.
- `dateOfBirthErrorToShow` only emits the missing-parts message. Invalid and future constants exist and are not returned by that helper. Intake checks a future date separately.
- Edit details mounts the full contact form on the Communication panel as well as the Details panel.

### Noticed outside the audit

Not fixed.

- Professional form and funding-approval form keep a draft in `sessionStorage`, including names and provider numbers.
- Page contact inputs, organisation links and several dialogs are 36 px tall.
- `FormCheckboxField` is copied between treatment plan and crisis plan.
- History step title and note are hand-built inputs, not `Input` / `Textarea`.
- Send panel locks To with a grey fill. That is the “locked” meaning of grey, and it is the meaning the date dial reuses.
- Known gaps in the guide still list full-page forms, short buttons, and dialogs chosen without a rule. This audit did not update that table.

### Method

1. Read `docs/design-guide.md` sections TX, FM, PH, CP, AT, and the IV and DT rules those sections point at.
2. Listed every `app/**/page.tsx` and every form-like file under `components/`.
3. Searched `*.tsx` for `<Input`, `<Textarea`, `<select`, `<input`, `<textarea`, `<Checkbox`, `<ChoiceButtons`, `<SelectField`, `<TextField`, `<RadioOptionList`, `<RadioGroup`, date-tool tags, `type="checkbox"`, `type="radio"`, `type="file"`, `contentEditable` / Tiptap, and `placeholder=`.
4. Read the shared controls in full: `components/ui` inputs, `components/client-background/fields.tsx`, assessment `element-control.tsx`, `list-entry-input.tsx`, `radio-option-list.tsx`, and every file in `components/shared/date-fields/`.
5. Read the person panel, new-relationship panel, personal details, demographics, history, caregivers, interview Yes / No, and the page forms named in section 1.
6. Checked callers of unused-looking editors with search.
7. Tried the running app at 375 px. It stopped at the missing Supabase settings. Rendered the person-panel layout at 375 px in Chrome and read the screenshot.

What this can still miss: a field drawn only after a database definition loads; a control built without the tags searched for; a screen that exists only behind sign-in and was judged from class names. Assessment questions are covered as element types, not as each instrument’s wording.

Privacy impact: none. Source was read. No client data was opened, logged, or stored. No database was touched.
