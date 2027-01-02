# Practice MVP: Design guide

> **Read this before designing, mocking up or building anything.** It is the single source of truth for how every page, field and control in Practice MVP looks and behaves. Readable copy for review: the "Practice MVP: Design guide" doc on claude.ai, kept identical to this file.

## 0. How to use this guide (GU)

| # | Section | Code |
| --- | --- | --- |
| 0 | How to use this guide | GU |
| 1 | Pages | PG |
| 2 | Text and spacing | TX |
| 3 | Buttons and links | BT |
| 4 | Fields and forms | FM |
| 5 | Panels, dialogs and confirmations | PN |
| 6 | Lists, tables, trees and empty states | LS |
| 7 | Colours and status | CL |
| 8 | Dates, numbers and wording | DT |
| 9 | Phone and touch | PH |
| 10 | Client-facing pages | CP |
| 11 | Assessments and results | AS |
| 12 | Background interview and trees | IV |
| 13 | Navigation and the back arrow | NV |
| 14 | Privacy and security | PV |
| 15 | Assessment templates | AT |
| 16 | Fields | FD |
| 17 | Details | DP |
| 18 | Messages | MS |
| A | Appendix: Known gaps | — |
| B | Appendix: Change log | — |

- **GU-1 Rule IDs.** Every rule has an ID: its section code and a number, e.g. FM-3. Prompts, mockups and reviews cite IDs ("follow FM-3"). An ID is never renumbered or reused. A retired rule is deleted here and recorded in the Change log.
- **GU-2 Who reads it.** Every new Claude chat and every Cursor session reads this guide before starting. Cursor gets it through `.cursor/rules/design-guide.mdc` (always on) and the pointer at the top of `AGENTS.md`.
- **GU-3 One master.** This file is the master. The claude.ai doc is its readable copy, and Claude keeps the two identical: every change lands in both in the same step.
- **GU-4 Code holds the values.** Colours come from `lib/ui/status-colours.ts`, and shared parts from `components/ui` and `components/shared`. The guide names which to use and when; it never repeats hex codes or class strings.
- **GU-5 Changing it.** A new pattern is agreed with Ben, added here with the next free ID and a Change log row, then built. If the code and the guide disagree, the guide wins, and the gap goes in Known gaps. Cursor never changes this file unless a prompt says exactly what to change.
- **GU-6 Keeping it tidy.**
  - A new topic becomes a new numbered section at the end (before the appendices), with its own code, added to the contents table. Existing sections are never renumbered.
  - Each section opens with one sentence saying what it covers. A section that grows past about a screen is split into lettered parts (e.g. IV-A, IV-B), keeping its rule IDs.
  - Feature-specific detail (one screen's exact layout) belongs in that feature's mockup board and code comments. The guide keeps the rule that applies everywhere.
- **GU-7 Mockups** on the design canvas follow this guide. A mockup is never a source of truth on its own.
- **GU-8 Reuse first.** Before designing or building anything new (a page, panel, form, field, list, email, PDF, helper or process), check what exists: this guide, the shared code (`components/shared`, `components/ui`, `lib`) and the decisions doc. If something does the job, use it, extended if needed, never copied. Something new, or a second way of doing something, is built only after Ben has been shown what exists and has confirmed he wants it (GU-5). Every process lives once in shared code, so changing it changes the whole app; a guard test protects it where possible.
- **GU-9 One shared part for each kind.** Every part of a page has one shared component, listed here. New work uses it. Never build a second version. If nothing on the list fits, stop and ask Ben (GU-8). A button row belongs to the nearest layer around it.

| Part | Component | Rule | Guard |
| --- | --- | --- | --- |
| Fields | `components/shared/fields/` | FD | `lib/ui/fields-guard.selftest.ts` |
| Answer row | `AnswerRow` in `components/shared/fields/answer-row.tsx` | FD-4, FD-6 | `lib/ui/fields-guard.selftest.ts` |
| Field look | `lib/ui/field-look.ts` | FD-2, FD-3, FD-7, FD-9 | `lib/ui/fields-guard.selftest.ts` (fails by default) |
| Dropdown | `Dropdown` in `components/shared/fields/dropdown.tsx`. Pages use `SelectField`. Only the named date tools, `SelectField` and the tree dropdown use `Dropdown`. | FD-7 | `lib/ui/fields-guard.selftest.ts` (fails by default) |
| Typing in a document | `DocumentTextField` in `components/shared/fields/document-text-field.tsx` | FD-14 | `lib/ui/fields-guard.selftest.ts` |
| Date tools | `components/shared/date-fields/` | DT-8 | `lib/ui/date-fields-guard.selftest.ts` |
| Date picker and month grid | `DateField` and `DatePicker` in `components/shared/date-fields/`; `MonthGrid` in `components/shared/date-fields/month-grid.tsx` | DT-8 | `lib/ui/date-fields-guard.selftest.ts` (fails by default), `components/shared/date-fields/date-picker.dom.selftest.tsx` |
| Written dates | `lib/dates/format.ts`; today and the Sydney day in `lib/dates/practice-time.ts` | DT-1 | `lib/dates/format-guard.selftest.ts` (fails by default), `lib/dates/format.selftest.ts` |
| Calendar layout | `layoutCalendarGrid` in `lib/calendar/layout.ts`, drawn by `CalendarTimedGrid` | DT-9 | `components/calendar/calendar-layout.dom.selftest.tsx` |
| Details | `components/shared/details/` | DP | `lib/ui/details-guard.selftest.ts` |
| Name and status chip | `NameWithStatus` in `components/shared/details/` | LS-6, DP-6, PG-1, CL-7 | `lib/ui/name-status-guard.selftest.ts` (fails by default), `components/shared/details/name-with-status.dom.selftest.tsx` |
| Titles | `titleWords`, `asTyped` in `lib/ui/title-words.ts` | TX-5 | `lib/ui/heading-case-guard.selftest.ts`, `lib/ui/title-words.selftest.ts` |
| Client names | `lib/clients/client-name.ts` | TX-6 | `lib/clients/client-name-guard.selftest.ts` (fails by default), `lib/clients/client-name.selftest.ts` |
| Lists | `RecordList` in `components/shared/record-list/`, with `RecordStatusLine` for each extra status | LS-1, LS-5, LS-6 | `lib/ui/record-list-guard.selftest.ts`, `components/shared/record-list/record-list.dom.selftest.tsx` |
| Results page | `ResultHeader`, `ResultSummaryBox`, `ResultInstructions` and `AnswerSections` in `components/assessments/answers/`; the registry in `lib/assessments/result-summaries.ts` | AS-2, AT-23 | `lib/assessments/result-scores-guard.selftest.ts` (fails by default), `lib/assessments/result-summaries.selftest.ts` |
| Scores | `formatScore` in `lib/assessments/format-score.ts`; `ScoreTable` in `components/shared/score-table/`; `drawScoreTable` in `lib/pdf/draw-score-table.ts` | AS-11, DP-8 | `lib/assessments/result-scores-guard.selftest.ts` (fails by default) |
| PDFs | `makePdf` in `lib/pdf/pdf-document.ts`; its table is `drawScoreTable` in `lib/pdf/draw-score-table.ts` | DP-9, DP-8 | `lib/pdf/pdf-guard.selftest.ts`, `lib/pdf/pdf-documents.db.selftest.ts` |
| Documents | `lib/documents/` (kinds, versions, rules, the one PDF store); `DocumentCorner`, `DocumentPreview`, `DocumentNotices`, `PreviousVersions` and `DraftWordsRow` in `components/shared/document/`; `previewHref` in `lib/ui/after-save.ts` | DP-10, DP-11 | `lib/documents/document-guard.selftest.ts` (fails by default), `lib/documents/documents.db.selftest.ts`, `components/shared/document/document.dom.selftest.tsx` |
| What a document says | `lib/documents/sections.ts`; each kind's words and sections in `lib/crisis-plans/sections.ts`, `lib/treatment-plans/sections.ts`, `lib/session-notes/sections.ts`, `lib/reports/sections.ts`, `lib/reports/sage-sr-sections.ts`; `SCORE_WORDS` in `lib/score-table/score-table.ts`; `DocumentSections` in `components/shared/document/`; `drawSections` in `lib/pdf/draw-sections.ts` | DP-13 | `lib/documents/document-words-guard.selftest.ts` (fails by default) |
| Sending an email | `sendClientEmail` in `lib/email/send-email.ts`; `sendDocumentEmail` and `loadDocumentSend` in `lib/email/send-document-email.ts`; who a document goes to, in `lib/documents/rules.ts` | PN-8 | `lib/email/email-guard.selftest.ts` (fails by default), `lib/email/send-email.db.selftest.ts`, `lib/documents/send-document.db.selftest.ts` |
| Audit log | `recordAudit` in `lib/audit/record.ts`; `recordView` and `recordEvent` in `lib/audit/record-opened.ts`; `saveTogether` in `lib/save-together.ts`; PDFs in `lib/pdf/send-pdf.ts`; the events in `lib/audit/events.ts`; every page in `lib/audit/page-views.ts` | PV-6, PV-12 | `lib/audit/audit-guard.selftest.ts` (fails by default), `lib/audit/record.db.selftest.ts` |
| Whose questions | `lib/assessments/element-scope.ts` | AS-10 | `lib/assessments/element-scope-guard.selftest.ts` (fails by default) |
| Status words | `lib/status/index.ts` | CL-7 | `lib/ui/record-list-guard.selftest.ts` |
| Link | `Link` in `components/shared/page-link.tsx` | PN-2, BT-5 | `lib/ui/record-panel-guard.selftest.ts` |
| Treating professionals and emergency contacts | Cards: `components/medical-contacts/treating-professionals.tsx`, `components/emergency-contacts/emergency-contacts.tsx`. Cards to read and change: `treating-professionals-section.tsx`, `emergency-contacts-section.tsx` | DT-6 | `lib/ui/details-guard.selftest.ts` |
| Emergency contacts | `components/emergency-contacts/emergency-contacts.tsx` | DP-6 | `lib/ui/details-guard.selftest.ts` |
| Side panel | `SidePanel` and `SidePanelFooter` in `components/shared/side-panel.tsx`. The overlay stack is `components/shared/overlay-stack.ts`. The header is `OverlayHeader` in `components/shared/overlay-header.tsx`, shared with the full-size view. A form's submit `ButtonRow` moves to the panel footer, at any depth. A button row belongs to the nearest layer around it. | PN-2 | `lib/ui/record-panel-guard.selftest.ts`, `components/shared/side-panel.dom.selftest.tsx`, `components/shared/side-panel.pn31.dom.selftest.tsx`, `components/shared/side-panel.pn32.dom.selftest.tsx`, `components/shared/side-panel.pn4.dom.selftest.tsx` |
| Record panel: every New and Edit form that isn't longer writing | One list of record types, `components/shared/record-panel/record-types.tsx`: each type's form, details, delete and title. What they load: `lib/record-panels/load.ts`. One `PanelHost` in the app's frame opens whatever an address asks for; pages link with `panelHref` (`lib/navigation/panel-url.ts`). Save and Cancel: `RecordFormButtons` | PN-1, PN-2 | `lib/ui/record-forms-guard.selftest.ts` (fails by default), `lib/ui/record-panel-guard.selftest.ts`, `components/shared/record-panel/record-panel.dom.selftest.tsx`, `lib/record-panels/load.db.selftest.ts`, `lib/navigation/panel-url.selftest.ts` |
| Choosing a client, professional or organisation | `RecordPicker` in `components/shared/record-picker/`; the choosing step is in `components/shared/record-panel/`; who can be chosen, in `lib/pickers/` | FD-16, PN-2 | `lib/ui/record-picker-guard.selftest.ts` (fails by default), `components/shared/record-picker/record-picker.dom.selftest.tsx`, `lib/pickers/rows.db.selftest.ts` |
| Send panel | `components/shared/send-email-panel/`; what it needs for one client `lib/email/client-send-setup.ts` | PN-7 | `lib/ui/send-panel-guard.selftest.ts` |
| Add assessment panel | `components/assessments/add-assessment-panel.tsx`; its rows `lib/assessments/add-assessment-rows.ts`; what it loads `lib/assessments/load-add-assessment.ts`; opened with `addAssessmentHref` | AS-7 | `lib/ui/one-part-guard.selftest.ts` |
| Confirm dialog | `ConfirmDialog` | PN-5 | `lib/ui/confirm-dialog.selftest.ts` |
| Full-size view | `FullSizeView` in `components/shared/full-size/`. The header is the same `OverlayHeader` as the side panel. | PN-1 | `lib/ui/record-panel-guard.selftest.ts` |
| Page headers | `PageHeader` in `components/shared/page-header/` | PG-1 | `lib/ui/page-header-guard.selftest.ts` |
| Card corner | `SectionCard`, `CardGroup` and the results header draw the corner; pages pass only the controls (`CardEditLink`, `CardEditButton`, `CardCornerLink`, `CardCornerButton`) or a status badge | PG-7 | `lib/ui/page-header-guard.selftest.ts`, `lib/ui/button-guard.selftest.ts` (fails by default) |
| Page body | `PageBody` in `components/shared/page-body/`; width in `lib/ui/page-width.ts` | PG-3 | `lib/ui/section-card-guard.selftest.ts` (fails by default), `components/shared/page-body/page-spacing.dom.selftest.tsx` |
| Section card | `SectionCard`, `SectionCards`, `CardGroup` and `FormCard` in `components/shared/section-card/` | PG-4 | `lib/ui/section-card-guard.selftest.ts` (fails by default), `components/shared/section-card/section-card.dom.selftest.tsx` |
| Lines in a card | `CardLine`, `CardLines` in `components/shared/section-card/` | PG-13 | `components/clients/client-details.dom.selftest.tsx` |
| Folding card | `FoldingCard` and `FundingFoldingCard` in `components/shared/section-card/`; which pages may fold in `lib/ui/section-folding.ts` | PG-9 | `lib/ui/section-card-guard.selftest.ts` (fails by default), `components/shared/section-card/section-card.dom.selftest.tsx`, `lib/ui/fold-edit-guard.selftest.ts` |
| Save a form | `SaveForm` in `components/shared/save-form.tsx` | FM-8 | `lib/ui/save-form-guard.selftest.ts` (fails by default), `lib/ui/silent-refuse-guard.selftest.ts` (fails by default), `components/shared/save-form.pn41.dom.selftest.tsx` |
| Leaving with something unsaved | `LeaveQuestion`, `useUnsaved` and `usePageMove` in `components/shared/leaving/` | FM-17 | `lib/ui/leaving-guard.selftest.ts` (fails by default), `components/shared/leaving/leaving.dom.selftest.tsx` |
| ☰ button | `MenuTriggerButton` in `components/shared/document-menu/` | PG-8 | `components/shared/document-menu/document-menu.dom.selftest.tsx` |
| Menu | `Menu` in `components/shared/menu/`; row look in `lib/ui/menu-look.ts` | LS-8 | `lib/ui/one-part-guard.selftest.ts`, `components/shared/record-list/find-list.dom.selftest.tsx` |
| Small headings | `GroupHeading` and `SubHeading` in `components/shared/section-card/headings.tsx` | TX-7 | `lib/ui/one-part-guard.selftest.ts` |
| Not found, failed, loading | `PageNotFound`, `PageFailed` and `PageLoading` in `components/shared/page-message/` | PG-10 | `lib/ui/one-part-guard.selftest.ts` |
| Long lists: search, filters, Show more | `FindList`, `FilterRow` and `ListMore` in `components/shared/record-list/`; each list in `lib/lists/find-lists.ts` | LS-7 | `lib/ui/record-list-guard.selftest.ts`, `components/shared/record-list/find-list.dom.selftest.tsx`, `lib/lists/find-lists.db.selftest.ts` |
| Professional's name | `professionalName` in `lib/client-background/professionals.ts` | TX-8 | `lib/clients/client-name-guard.selftest.ts` (fails by default) |
| Onboarding card, Agreement needed, Open here | `components/onboarding/`; rules `lib/onboarding/steps.ts`; before a new note `lib/onboarding/note-gate.ts` | CP-13, CP-14 | `lib/onboarding/steps.selftest.ts`, `lib/onboarding/onboarding.db.selftest.ts` |
| Notifications | `loadNotices` and `noticeSeen` in `lib/onboarding/notices.ts` | PG-11 | `lib/onboarding/onboarding.db.selftest.ts` |
| Communications history, sent and received | `loadCommunications` in `lib/communications/load.ts`; its list `communicationHistory`; `EmailPanel` | PG-12 | `lib/communications/communications.db.selftest.ts`, `lib/ui/communications-guard.selftest.ts` |
| Is it this practice's? | `missingFromPractice` in `lib/practice/in-practice.ts` | PV-13 | `lib/practice/in-practice-guard.selftest.ts`, `lib/lists/find-lists.db.selftest.ts` |
| asChild children | `checkAsChildSource` in `lib/ui/guard-tools.ts` | GU-10 | `lib/ui/as-child-guard.selftest.ts` |
| A page in memory | `lib/testing/real-dom.tsx` | GU-10 | `components/shared/document-menu/document-menu.dom.selftest.tsx` |
| Back button | `BackButton` | PG-2, NV | `lib/navigation/page-registry-guard.selftest.ts` |
| Buttons | `Button`, `ButtonRow`, `AddButton`, `AddMenu`, `IconButton` and `RemoveEntry` in `components/shared/buttons/` | BT-1, BT-7, BT-8 | `lib/ui/button-guard.selftest.ts` (fails by default), `components/shared/buttons/buttons.dom.selftest.tsx` |
| Remove an entry | `RemoveEntry` in `components/shared/buttons/remove-entry.tsx` | BT-7, FD-10 | `lib/ui/button-guard.selftest.ts` (fails by default) |
| Button looks | `lib/ui/button-look.ts` | BT-1 | `lib/ui/button-guard.selftest.ts` (fails by default) |
| Button words | `lib/ui/button-words.ts` | BT-10 | `lib/ui/button-guard.selftest.ts` (fails by default) |
| Status colours | `lib/ui/status-colours.ts` | CL-1 | `lib/ui/status-colours-guard.selftest.ts` |
| Assessment form parts | `components/assessments/form/` | AT | assessment guards in `npm run test:guards` |
| Client answer line | `ClientAnswerLine` in `components/client-background/client-answer-line.tsx` | IV-3 | `lib/ui/client-answer-line-guard.selftest.ts` |
| Section rows | `InterviewSectionRowsList` in `components/client-background/interview-section-rows-list.tsx` | IV-1, IV-3 | `lib/ui/client-answer-line-guard.selftest.ts` |
| Undo a client decision | `undoableLineKinds` in `lib/client-background/client-decision-undo.ts`, applied by `undoClientDecision` | FM-10 | `lib/ui/client-decision-undo-guard.selftest.ts`, `lib/client-background/client-decision-undo.db.selftest.ts` |
| Save a client decision | `saveClientDecision` in `lib/client-background/save-client-decision.ts` | FM-10 | `lib/ui/client-decision-undo-guard.selftest.ts`, `lib/client-background/client-decision-undo.db.selftest.ts` |
| Message for the practitioner | `messageForUser` in `lib/ui/user-message.ts` | DT-4, PV-2 | `lib/ui/user-message-guard.selftest.ts`, `lib/ui/user-message.db.selftest.ts` |
| Messages | `components/shared/messages/`, including `ActionWithMessage`; look in `lib/ui/message-look.ts`; wording in `lib/ui/message-words.ts`. A card corner or a page header draws the message in the place those shared parts provide | MS | `lib/ui/message-guard.selftest.ts` (fails by default), `components/shared/messages/messages.dom.selftest.tsx` |
| Log a failure | `logError` in `lib/log-error.ts` | PV-2 | `lib/log-error-guard.selftest.ts` |
| Delete | `deleteRecord` in `lib/delete/delete-record.ts`, rules in `lib/delete/delete-rules.ts`, button `EntityDeleteSection` | BT-9 | `lib/ui/delete-guard.selftest.ts` (fails by default), `lib/delete/delete-record.db.selftest.ts` |

- **GU-10 Fix the shared part, never the page.** A fault found on one page is fixed in the shared component, so it can't happen anywhere else. Search the whole app for the same fault. Remove whatever let a page differ, and add a guard. A page never sets the look, width or layout of a shared part. An exception needs Ben's yes first, and is written here with its reason. An exception names one element, never a whole file. Guards read code with the shared tools in `lib/ui/guard-tools.ts`. Every guard is tested on the fault it was written for. It includes a broken example, and fails if that example gets through. A guard never writes to a real file, and a guard that's rewritten keeps every plant it had. A test runs the real code, never a copy of it. A shared part people tap has a test that taps it. A shared part is drawn with long wording, at 320 and 375 px, before its round is done. Look at a screenshot of every shared part, not only its measurements.

## 1. Pages (PG)

Every signed-in page uses `AppShell` and the shared `PageHeader`, with content in a single centred column. The page's type sets the header. Pages pass words, never a look.

- **PG-1 Headers.**

| Page | Small grey words | Large title | Grey line |
| --- | --- | --- | --- |
| Overview, practice lists | none | the page's name | none |
| Client lists | the list's name | the client | the count, where shown today |
| Details, `document:read` | what it is | who or what it is | one summary line |
| Edit page | "Edit …" | the name | as today |
| New page, with a name to show (a client) | "New …" | the name | none |
| New page, no name yet | none | "New …" | none |

Small words are 14 px muted grey, written as a title (TX-5). Never all in capitals, never letter-spaced. The status chip sits beside the name of the thing it describes, drawn by `NameWithStatus`, and always uses `StatusBadge` colours. On `details:entity` that is the title. On every other label the title is the client's name, so the chip stays beside the small words. "Finalised" never sits beside a client's name in a header.

Exceptions, with their reasons: the assessment header, the results header and the interview header stay as they are (AT, AT-23, IV). Edit beside a result's title keeps that place (AT-23) and uses the small corner look (PG-7). The calendar on a phone keeps its layout, with a title for screen readers only. Client forms and sign-in are outside this round.

A page's one main action stays in the header and stays the main kind (BT-1). `PageHeader` draws it at 44 px: full width on a phone, natural width from 640 px. It takes one action. A message from that action is a full-width line directly under the header, before the first card (MS-2, MS-5). The action never moves or changes size when the message shows.

- **PG-2 Back.** `BackButton` sits above the header and follows section 13 (NV): it goes one step up the hierarchy and reads "← Back to …". Never a browser back. Its tap area is at least 44 px tall, and it sits close to the title. It takes no look from the page. Where it sits inside a sticky assessment bar, the bar sets the spacing. A client's name in the back label is the screen name (TX-6).
- **PG-3 Width.** Every signed-in page puts its header and content in one `PageBody`. The page passes its route and nothing about look. `PageBody` is the page's one column. The width comes from the page label, in `lib/ui/page-width.ts`:

| Page label | Width |
| --- | --- |
| `overview:home`, `overview:calendar`, `list:practice-find`, `list:practice-reference`, `list:client-find` | as wide as `AppShell` |
| every other label | `max-w-3xl`, centred |

  The page header and back arrow sit in the same column, so they line up with the cards. `PageBody` spaces whatever is drawn in it, even when several parts come from one component. A table wider than the column scrolls sideways inside its own area. The page itself does not. A section card fills that column and does not set its own width (PG-4). A form or a panel inside the page does not set its own width either. Client forms and sign-in are outside this rule.
- **PG-4 Sections.** `PageBody` is the page's one stack: 16 px between everything directly inside it. `PageBody` spaces whatever is drawn in it, even when several parts come from one component. A child that draws nothing takes no space. The space under `PageHeader` stays 24 px. No plain element sits between a card and its stack, apart from a form or a scroll target with no classes that affect space, width or look. Inside a component or form, cards sit in `SectionCards`. Each card has 16 px padding, 16 px between the heading and the body, and a 16 px semibold heading. Every panel has one look, written once in `lib/ui/panel-look.ts`: white, a thin border, 14 px corners and a light shadow. Section cards use it, and so do the question, section and entry cards on assessment and client forms (`FormCard`). When a whole card opens something, `SectionCard` takes `onOpen` and holds no other control. `SectionCard`, `FoldingCard` and `CardGroup` put 16 px between one thing and the next inside them, with a vertical margin so buttons and links keep their natural width. Hidden inputs take no space. Cards are 16 px apart. Home's three small cards stay side by side on a wide screen, with a 16 px gap. The corner may hold the shared corner controls (PG-7, PG-8) or a status badge, and nothing else. A message from a corner control is the first line in the card's body, full width (MS-2, MS-5). `CardGroup` draws that same corner. A group's Remove is `RemoveEntry`, under the entry, not in the corner. A group inside a card is `CardGroup`: an optional 14 px semibold heading, then the content, with a thin line between groups and 16 px above and below that line. No outline, no fill and no rounded corners. Do not put a box inside a section card. These are not boxes: `RecordList`, score tables and other tables, `RecordCard`, field controls, question cards and entry cards on assessment and client forms (AT-7, CP-7, CP-9), the white paper a document is shown on, the PDF viewer, the calendar, and anything inside a side panel or pop-up. Wording always stays inside its card. A title comes first: it wraps only between words, and breaks inside a word only when that one word is longer than the whole row. Something beside a title, including a folding card's summary, gives up its space, shrinks with "…", and disappears when there is no useful room. The arrow, letter, progress words, "Not asked", corner controls and a group's action stay visible. A group never repeats the title of the card it is in. `CardGroup` takes `highlighted` the same way a card does. Subheadings inside a section, on results and on practitioner forms, are `CardGroup` titles. A `CardGroup` is not the only child of a plain element. Inside a folding card that holds more than one tree, each tree is a `CardGroup` with the tree's own title. Edit and Cancel stay in the group's corner, at the right.
- **PG-5 Actions.** One main button per page. Below 640 px it has its own full-width line under the title, 44 px tall. From 640 px it sits at the top right. Sentence case. Actions for one section sit in that section's header or footer, never floating (BT-14). Assessment forms are the exception: their Save, Submit or Complete is at the end of the form (FM-14).
- **PG-6 Long forms** (Practitioner assessments, Client forms and the interview) use foldable sections (PG-9) with progress chips at the top (AT-6); sections are lettered (AT-10), except in the interview (IV). Practitioner assessments have one Submit for the whole form; the interview has one Confirm per section. A form with only one section has no chips and no foldable section (FM-15). **Progress chips** show where you are: the current section is dark; not started is grey; started with work left is amber; done is green. On a form split into pages, the current chip is the page you're on; on a one-page form it's the section you're looking at, and it follows as you scroll.
- **PG-7 Edit in the card corner.** Edit never sits in the page header. An Edit that changes saved details already on the screen is always the small corner Edit: a 28 px outline button, with a 44 px tap area, level with the heading of what it changes. That is so in a card, in a group inside a card, and beside the title of a result (AT-23). `SectionCard` and `CardGroup` draw `CardCorner` themselves. The page passes only the controls: `CardEditLink`, `CardEditButton`, `CardCornerLink`, `CardCornerButton`, `DocumentCorner` (DP-11), or the client menu. Pages do not import `CardCorner`. The visible button is 28 px tall, level with the middle of the heading. The tap area is 44 px tall, from an invisible layer, and does not overlap another tap area. The corner never changes the height of the heading. A long heading wraps beside it. The corner controls never move or change size when a message shows. A corner button's words stay on one line, 20 characters at most, and the heading wraps instead. Only the shared corner sets this look. When a Background section is being edited, the corner Edit is replaced by Cancel, and that Cancel is `CardCornerButton`. The top of the page is kept for what the page is about. An Edit that is the one main action in a side panel's footer stays a main button. Blue "Edit" and "Change" inside a form or an entry line stay as they are (BT-5). Edit on a finalised document starts a draft of its next version (DP-11). On a session note or SAGE-SR report it opens the same page to write.
- **PG-8 The ☰ button in a card.** Only the Client details Summary card has one: `MenuTriggerButton`, 28 px, with a 16 px icon and a 44 px tap area. Its look comes from `lib/ui/button-look.ts`. The accessible name says what it is, such as "Client menu". The child of the menu trigger passes on every property it is given. A document has no menu: its corner holds Edit and Preview PDF, and Send and Download are in the preview (DP-11).
- **PG-9 Folding cards.** A folding card is `FoldingCard`: the same card, with the Background page's arrow. The whole heading is the button, at least 44 px tall. The body stays in the page when closed, and is only hidden, including from the keyboard and screen readers. When closed, it can show a short summary. The title takes the width of its own words, and wraps only between words, only when the row is too narrow for it. The summary takes all the space that is left, on one line, aligned right, ending in "…" when it doesn't fit. With less than about 64 px left, the summary isn't drawn at all, never a stub such as "R…". The number badge, progress chip and arrow never shrink. A single word longer than the whole row can still break. The page's label decides whether cards may fold. A page never chooses.
- **PG-10 Not found, failed, loading.** `components/shared/page-message/` draws all three, with the app's name and menu above them. "Page not found: It may have been deleted, or the link may be wrong", with Go to Home. "This page couldn't load: Try again. If it keeps happening, go to Home", with Go to Home and Try again. Loading is grey bars and "Loading…", and shows only when a page takes longer than a moment; opening a panel or choosing a filter keeps the page on the screen. A client's link page has the same words without the menu or Home, and says to contact the practice. Every folder in `app/` with pages below it has the same one-line `loading.tsx`. The app's grey background reaches the bottom of the screen on every page.
- **PG-11 Notifications.** The first card on Home, and only there when something is new: an intake, an agreement or a background questionnaire a client sent in (`lib/onboarding/notices.ts`). Each line says who, what and when, never an answer. It leaves the list when its answers are opened, from anywhere, by anyone in the practice. An agreement has no answers, so it leaves when its line is tapped; passing through the client's page, as signing in again does (CP-14), clears nothing. Questionnaires before a session aren't in it; they show with the appointment. It is not a risk alert. "See all" in its corner opens everything received (PG-12).
- **PG-12 One communications history.** Everything sent to clients and everything they sent in is one list, newest first: every email, sent or failed, and every form a client completed themselves, by email or on the practice's device. `loadCommunications` in `lib/communications/load.ts` is the only thing that reads it. The same list (LS-7) is All communications in the menu, and a client's own Communications page with only their rows and no search. Both have All, Sent and Received. Notifications (PG-11) are its new ones, so the two can't disagree. A line says who, which form or email, when, and Sent, Failed, New or Received; never an answer. A received line opens the answers. A sent line opens the email in `EmailPanel`, and its words leave the server only then.
- **PG-13 Lines in a card.** When a card holds several things that each need one line, they are `CardLine`s in `CardLines`: a 14 px semibold title, a muted line that says what matters, and a thin line between them, with no box round each. A line either opens a page (arrow to the right) or folds open in place (arrow down), and the arrow says which. The muted line wraps and is never cut.
- **PG-14 Client details.** The front page of a client, and the only place their contact and admin details are changed. In this order, and nothing else: the Onboarding card while something is outstanding (CP-13); **Summary** (age, next appointment, attendance, the ☰ button), with the status beside the name, changed by tapping it; **Contact and admin**, three lines that fold open in place (Contact details; Emergency contact and GP; Funding and agreement); **Treatment**, three lines that open their page (Treatment plan; Progress, first score → latest; Risk, the latest ASQ and the crisis plan); **Background**, one line for each of its three parts, the same words as on Background itself; then Delete. Every line says what is there without being opened. **Nothing clinical goes in Contact and admin**, because a receptionist will see it: no medication, no who prescribes, no diagnosis, no notes. The words come from `lib/clients/client-lines.ts` and `backgroundPartSummaries`. There is no Edit client page.

| Page label | Folding |
| --- | --- |
| `assessment:fill` | allowed |
| `assessment:results` | allowed |
| `details:section` (Background) | allowed |
| `list:client-reference` | only `FundingFoldingCard` |
| every other label | not allowed |

  "Allowed" does not mean every card must fold. The client's Claims, referrals and funding page keeps `FundingFoldingCard`, with its dark outline, shaded heading and indented approvals. Its closed summary sits under the heading, not beside it, and wraps between words; it is never cut to one line.

## 2. Text and spacing (TX)

One font (Geist), five sizes, and muted grey for anything secondary.

- **TX-1 Sizes.**

| Use | Size and weight |
| --- | --- |
| Page title | 24 px, semibold |
| Section heading | 15–16 px, semibold |
| Body, field values, buttons | 14–15 px (16 px in inputs on phones, so iOS doesn't zoom) |
| Field labels (above the control, FD-1) | 14 px, medium |
| Hints, metadata, kickers | 12–13 px, muted grey |

- **TX-2 Muted text** (`text-muted-foreground`) is for hints, summaries and "Not recorded". Never use colour to mean "secondary".
- **TX-3 Empty values** follow DP-2: grey italic "Not recorded" for one detail, or "None recorded" for a list.
- **TX-4 Spacing** is in multiples of 4 px: 16 px between cards (PG-4), 16 px inside them, 6–8 px between a label and its control. The label sits above the control (FD-1).
- **TX-5 Wording and titles.** One rule (Ben, 1 Jan 2027):
    1. **A title has capitals**: "Treatment Plan", "Background and History". A title names a page, panel, card, section, document, table, or page in a menu. Small words (and, of, to, the) stay lower case unless they come first or last.
    2. **Everything else is in sentence case**: buttons, field labels, questions, answers, list columns, messages and links in a sentence. A title that is a question or a full sentence is one too: "Discard changes?"
    3. **The shared parts write the capitals**, with `titleWords` in `lib/ui/title-words.ts`. In the code every title stays in sentence case, so the same words can be a button. A page never writes its own capitals.
    4. **What someone typed stays as typed**: a person's name, an email template, a report type, a letter's headings. It reaches a title through `asTyped`. The client agreement is also shown exactly as it was agreed.
    5. Wording is plain and short, with Australian spelling. Names keep their own capitals anywhere (Medicare, SMART). The guard `lib/ui/heading-case-guard.selftest.ts` checks all of this.
- **TX-6 Client names.** One file, `lib/clients/client-name.ts`, writes every client name. Never surname first, and no commas. The practitioner, on any screen, sees `clientNameOnScreen`: Alexandra (Alex) Sample, or Alexandra Sample. Titles, lists, cards, panels, pickers, the calendar, Home and back arrows use that name. The client, greeted in an email or a form, is `clientNameToGreet`: Alex, or Alexandra, or "there" when there is no first name either. Someone else, or the record, is `clientNameOnRecord`: Alexandra Sample, never the preferred name. Reports, treatment plans, crisis plans, session note documents, every PDF, claims sent to a funder, and emails to anyone other than the client use the record name. A plan's page title is a screen; the document inside it is the record. Clients on a computer keep First name and Last name columns; the preferred name shows in brackets after the first name. On a phone the Clients list shows one name. Clients stay in surname order. Search finds first, last and preferred names, and "first last" without the brackets. A report already saved keeps the name in its snapshot. Professionals, emergency contacts and other people are not written by this rule. PDF file names stay as they are, with the surname then the first initial, because files sort by name. The guard fails by default: any first name and last name put together outside `client-name.ts` fails, unless that file and expression are on the allow list for someone who is not the client.
- **TX-7 Small headings.** Two, both in `components/shared/section-card/headings.tsx`. `GroupHeading`, small grey capitals, goes over a group of cards, a list, or a group of details in a panel. `SubHeading`, 14 px semibold, goes inside a card or a form; `CardGroup` draws it for its title. Nothing else draws its own heading, except cards, panels, documents, score tables and the trees.
- **TX-8 Professionals' names.** `professionalName` in `lib/client-background/professionals.ts` writes every one: "Dr Robin Sample", on every screen, in every list and in every document. Never surname first. Lists stay in surname order.

## 3. Buttons and links (BT)

A button does something; a link goes somewhere.

- **BT-1 One height, four kinds.** Every button is 44 px high. The card corner, a group's corner, and Edit beside a result's title keep the 28 px button with a 44 px tap area (PG-7). Use the shared `Button` in `components/shared/buttons/`. It takes `kind="main" | "secondary" | "delete" | "add"`, with no default. Looks live only in `lib/ui/button-look.ts`. The shared look and a kind never set the same thing: the outline colour belongs to the kind, so secondary and add keep a visible border. From 640 px a button is as wide as its words; on a phone it fills its row (BT-8).

| Kind | Use for | Where |
| --- | --- | --- |
| Main (dark) | The one main action: Save, Confirm section, Send, Next | On the right; header action |
| Secondary (outline) | Cancel, Back, and other actions that are not the main one | To the left of the main button |
| Delete (red) | Remove, Delete | On its own line under the others on a phone; far left from 640 px |
| Add (dashed) | "+ Add …" under a list | Full width, straight below the list |

- **BT-2 One main per area.** Two main buttons in one row, card, header, panel or dialog is a mistake. Every main button sits in a `ButtonRow`, even when it is alone, so it is full width on a phone.
- **BT-3 Order.** The main button is on the right and the other one to its left, at every width. Remove or Delete is never beside Save. In the page's code the main button comes first, so Enter presses it.
- **BT-4 Disabled** buttons say why underneath, in muted text, e.g. "Decide 1 possible match first."
- **BT-5 Links** are blue, underlined on hover, and only for going somewhere, or opening something to look at or edit. Blue words never add, save or remove: adding is always BT-7, and the guard fails a link that starts with +, Add, Create or New. Blue is never a status colour. A saved value that goes to another page is `ValueLink` (DP-3).
- **BT-6 A value as a link.** A saved value that opens its editor is `ValueButton` (DP-3). There are no separate "Edit" links next to values.
- **BT-7 Add buttons:** ⊕ in a circle on tree lines; `AddButton`, a dashed "+ Add …", full width at every size, straight below a list. Where more than one kind of thing can be added, `AddMenu` is the same dashed button, "+ Add", and asks which. What can be added to a client's funding is listed once, in `lib/funding/add-funding.ts`. An `AddButton` is never beside something else in a row. A bare add button in a page or form is an `AddButton`. Taking an entry off a list is `RemoveEntry` in `components/shared/buttons/`: the red Remove at its natural width, at the right of the entry. Its accessible name says what, e.g. "Remove fee row". On a one-line entry it sits beside the box. On an entry with several fields it sits under them, at the right. An × is only for closing something. `ButtonRow`'s own Remove, in a panel or form footer, does not change. Looks for fields live in `lib/ui/field-look.ts`.
- **BT-8 Button layout by screen width.** `ButtonRow` is the only way to lay out buttons. The same layout as `ConfirmDialog` (PN-5), changing at 640 px.
  - **Under 640 px wide** (phones): two buttons share the line equally, the main one on the right. When the words of one don't fit in its half, each takes its own line, the main one on top. One button alone, such as an action in a card, is full width. Remove has its own line underneath, with a clear gap above it.
  - **640 px and wider:** remove at the far left, then secondary, then main at the far right, each as wide as its words.
  - **Two at most**, plus Remove. A third choice belongs somewhere else. The guard fails a row with more.
  - Long words wrap inside the button. Ordinary words do not break in the middle. Nothing scrolls sideways. No page sets a button's width. Remove beside a list entry stays at its natural width, and the text box keeps the room.
  - Only the row that moves to the footer as the form's own is given `type="submit"` and `form`. A button marked `type="button"` is never changed.
- **BT-12 The full-size view keeps the height for its content.** `FullSizeView` (PN-1) uses the ordinary row (BT-8). On a phone the title is one line with ×, there is no sentence under it, and the content goes nearly to the edges. The content fills the height between the title and the row. Cancel and × do the same thing.
- **BT-13 Which buttons go together.**

| Where | Buttons |
| --- | --- |
| Form, or a panel's form | Cancel, Save. Remove underneath, on something already saved |
| Document being written | A draft: Close, Preview PDF. Before there is a draft: Close or Cancel, Save draft (DP-14). Delete draft underneath |
| Preview of a draft | Cancel, Finalise |
| Preview of a finalised document | Download, Send |
| Question in a pop-up | Cancel, then the action in the title's own words |
| Action in a card | One button, full width on a phone |
| Something saved already | Edit in the card's corner (PG-7) |
| List that can grow | "+ Add …" straight below it (BT-7) |

- **BT-14 No floating buttons on a page.** A page's buttons come at the end of what they act on, and scroll with it. Nothing is fixed to the bottom of a page, on any screen size. Something open over the page (a side panel or the full-size view) keeps its buttons in its own strip at the bottom, always in view. Its content stops above the strip and never goes behind it. The back arrow and progress chips may stick to the top, and the "done" banner sits there for 6 seconds (MS-7). The guard `lib/ui/floating-guard.selftest.ts` fails the rest, with no page exceptions. When a form moves from a page into a side panel, its buttons move to the strip by themselves (PN-2).
- **BT-9 One shared Delete.** Every record a person can delete goes through `deleteRecord`. The rules in `lib/delete/delete-rules.ts` say what the record is called, how it is found, what blocks it, how it is removed, and its audit event. Each "used by" entry carries its own count. A kind with nothing to block it says so, with the reason. `whyBlocked` and `deleteRecord` only walk the rule. When a client id is given, a record belonging to someone else is not found, and nothing is touched. After a record is removed, the delete returns success or throws, so the transaction is undone. `EntityDeleteSection` greys out Delete and shows the reason. If the check cannot run, it shows "Cannot delete: the check could not be completed. Try again." A check that fails blocks the delete. Deleting a draft session note that replaced a finalised note brings that finalised note back, with its assessments. A professional is counted only against clients who are not deleted. A finalised document is never deleted (DP-11): only a draft can be, and it is hidden, not erased. An appointment with a session note, draft or finalised, can't be deleted; its status can be changed to Cancelled. A client with a finalised plan or a report is asked about again first, and they are kept. A count of 1 reads in the singular. When Delete asks again, the dialog warning comes from the rule. The refusal when that confirmation is missing has its own wording in the shared wording file.
- **BT-10 Button words.** One file, `lib/ui/button-words.ts`, holds the shared words. Sentence case (TX-5). Save is **Save** (while saving: Saving…). Save Draft is **Save draft**. The document preview opens with **Preview PDF**. An add is **+ Add** and the thing's name. Remove is **Remove**; the accessible name says what. Delete on a record is **Delete** and the thing's name in lower case ("Delete claim type"); on a draft it is **Delete draft** (DP-11). Finalise, Submit, Send, Complete, Confirm section, Create report, Import, Export, Download and Sign in stay, because they say what is about to happen. A thing has one name everywhere.
- **BT-11 What is not a button in this sense.** These keep their own look, named beside `button-look.ts`: the purple client answer buttons; ⊕ and the choices on the trees; Yes and No and every answer row; the calendar's controls and the appointments drawn on it (placed by DT-9); tappable rows and cards; progress chips; the app menu, dropdown menus and the back button; list filters (LS-7), the letter editor toolbar, and email-template variable chips.


## 4. Fields and forms (FM)

There are two kinds of form, each with one shared look: assessment forms (the shared form engine) and record forms (the side panel). How each control looks is FD.

### 4A. Assessment forms (client and practitioner)

- **FM-1 Elements.** Only the form engine's elements are used. No one-off fields. How each element looks is FD (and AGENTS.md, "Assessment form elements: one look").

| Element | Look |
| --- | --- |
| `yes_no`, `radio` | Single choice rows (FD-4); full-width rows via `SingleChoiceField` |
| `checkbox`, `tick` | Multiple choice / tick rows (FD-6) |
| `short_text`, `long_text` | `TextField` / `LongTextField` (FD-2, FD-3) |
| `date` | Shared date tools (DT-8) |
| `month_year` | Month then Year, from the shared Month and Year field |
| `text_list` | Growing boxes; an empty one always trails |
| `note` | Grey text, no answer; an intro or instruction above questions. Not shown on the results page |
| `person_list`, `history_list` | Saved entries collapse to one line with Edit; the open entry shows its fields one per line, with Remove and Done; a dashed "+ Add …" below; field wording set by the form; on client forms each entry is its own card (CP-7). A list may set `maxItems`: at the limit the add button is hidden and the server refuses more. A limit of one opens with its one card, has no number in the heading, and can be cleared. An older answer already over the limit is kept and shown |
| In-person option | "I'd rather talk about it in person", always the last row, when switched on |

- **FM-2 Follow-up questions** sit under their answer, indented, with a 2 px grey line.
- **FM-3 Pre-filled** answers carry the amber "Pre-filled" tag until confirmed.
- **FM-4 Errors:** a red outline on the question and one red line under it, drawn by `FieldError` (MS-1), e.g. "Please answer this question."

### 4B. Record forms (people, events, contacts, claims) open in the side panel

- **FM-5 One field per line.** Layout follows FD-10. Passed away is its own line under the age field.
- **FM-6 Choices:** see FD-4 and FD-5.
- **FM-7 Dates** use the shared date tools (DT-8). A flexible date uses a 2 × 2 Year | Age, Month | Day grid (DT-7).
- **FM-8 Manual save.** Nothing saves until Save is pressed. No autosave, no background updates. Long forms (the interview) save through two buttons only: a form's Save, or the section's Confirm. Choices on client lines are held until Confirm; nothing saves in the background. Every form with fields uses `SaveForm`. A failed save keeps every answer: text, long text, dropdowns, radios, tick boxes, dates, times, lists and chosen files. The form does not reset when the save ends. A form that should be empty after saving is empty because its panel closes, or because it says so. A form with only a button, such as Download, can stay a plain form; so can a form whose action is a plain address. Every other form with a field is `SaveForm`, whichever way it submits. A button that runs a different action uses `name="intent"` and a value, and the form lists that action in `actions`; never a button `formAction`. Whatever an action throws, including a redirect, reaches the page's error boundary, as with a normal form action. No code reads React's private data. Leaving with something unsaved asks first (FM-17).

### 4C. Confirming a client's answers

- **FM-9 The Yes / No line.** Wherever a practitioner confirms a Yes / No answer, it is one line: the client's answer, then Yes / No buttons. There is no "Not applicable". Colour follows IV-3. **Two rules.** (a) Colour compares with the client only:
  - none when the client wasn't asked or there's no self-report;
  - yellow when the client skipped or chose in person, until Yes or No is recorded, then green; the words sit on the line, never in a box of their own;
  - purple when the client answered and nothing is recorded (one tap uses it);
  - green when it matches, or was chosen in session;
  - yellow when it differs ('Client: … · File: …').

  (b) Whether an item is recorded is the row's own text: the value, or grey italic 'Not recorded'. A section counts both: 'N to answer · N to check'.

  A question with entries recorded under it reads Yes (No is disabled until they're removed).

  Yellow lines are warnings (FM-11). Purple lines can be accepted all at once ("Accept N client changes and confirm"); yellow lines can't. No "Nothing to record" button where Yes / No lines are used.
- **FM-10 Client entries.** Conditions a client wrote get ✓ (add it now, name only) and ✗ (don't add). Client forms don't collect people; people are created in the interview. Professionals and organisations a client typed on the intake (GP, prescribers, other professionals, insurer, health fund, plan manager) appear in interview sections 2 and 4 with Link and ✗. Undo puts things back exactly as they were. It never overwrites a later change, and it's in the audit trail. A claim changed since Link is kept. A choice saves everything or nothing. A choice that can't be put back has no Undo button. A typed professional or organisation that already matches shows as "Already recorded". Link opens a side panel with the closest matches first (never linked automatically) and Add new, pre-filled; linking creates the treating professional or claim. Linking the intake's GP sets that contact as Main; nothing else does. '+ Add new' follows PN-2: the shared professional or organisation form, pre-filled from the client's answer; saving links it.
- **FM-11 Confirm with warnings.** Confirm is never blocked by open items. Unanswered questions and yellow lines are warnings: Confirm asks "Confirm with N warning(s)?", listing them, with Confirm anyway or Go back. Confirming leaves yellow items yellow, and the section shows "Confirmed · N warnings". One confirmation process throughout. This is the one exception to FM-16.

### 4D. Section forms

- **FM-12 One form per section, used everywhere.** Each section of client information has one form that edits the whole group at once (e.g. Contact details, or Ethnicity and religion). Contact details never share a form with anything clinical or personal, so a receptionist can be given one without the other. Lists (emergency contacts, professionals, people, history items) have one form per entry, with ⊕ to add. The same form opens from the client page, the Background page, the interview and anywhere else that edits that information.
- **FM-13 Section form panel.** Section forms open in the shared `SidePanel`. Layout and steps as PN-2. Save and Cancel sit in the footer at every size. Save returns to the same place on the page, and the changed section briefly highlights. Leaving with changes asks "Discard changes?" (PN-5). A card never swaps its details for a form.
- **FM-14 Form buttons at the end.** Assessment forms (practitioner, client and the background interview) put their main buttons (Cancel and Save, Submit, Complete) at the end of the form (BT-14). The sticky header and leave warnings stay.
- **FM-15 One-section forms** show no progress bar and no section card. The questions sit directly under the header.
- **FM-16 Required questions: one main rule.** An unanswered required question stops Save, Submit and Next (AT-24). This applies to every form unless a rule names an exception. **Exception:** the Background interview (FM-11).
- **FM-17 Leaving with something unsaved.** One part asks, everywhere: "Discard changes?", with Discard and Keep editing. `SaveForm`, the assessment forms, the interview and a document being written tell it when something isn't saved (`useUnsaved` in `components/shared/leaving/`). It asks before any link, Cancel, the back arrow, the app menu and the phone's own Back. Closing or reloading the tab shows the browser's own question, because browsers allow no other. Nothing is asked when nothing changed, or after a save. On a page with nothing before it, Discard after Back leads where the back arrow does. Cancel on a page is a link, so it is asked like any other. A panel asks for itself, with the same words (PN-2). No page watches for leaving. Code that opens a page uses `usePageMove`: `ask` for a tap, `saved` after a save, `instead` when Back shouldn't return, `samePage` to tidy the address. The router itself is only for `refresh`. The guard `lib/ui/leaving-guard.selftest.ts` fails the rest. A new place to type outside `SaveForm`, `SidePanel` and the document parts must call `useUnsaved`; the guard can't see that one.

## 5. Panels, dialogs and confirmations (PN)

Use the side panel to look at or edit one item, and a dialog only to ask a short question.

- **PN-1 Which to use.**

| Need | Use |
| --- | --- |
| Add an assessment | The Add assessment panel (AS-7) |
| Add or edit any record (contacts, emergency contacts, client details, appointments, claims, approvals, memberships, settings items, practice and practitioner details) | The record panel, over the page you're on (PN-2). No record has a New or Edit page of its own. A client's details are edited where they are shown, on Client details and Background (PG-14, IV-10) |
| The assessment family (assessments, background interview, treatment plans, crisis plans), reports, email templates | Its own page (AT templates govern the assessment family) |
| Confirm something risky (delete, discard changes, send) | Shared `ConfirmDialog` (`components/ui/confirm-dialog.tsx`, PN-5) |
| Send an email or communication | Shared send panel (PN-7) |
| Choose or pick from a short menu | Dropdown menu. The app menu uses the sheet. |
| Something that needs the whole screen (a PDF preview, practitioner notes) | Shared full-size view (`components/shared/full-size/`) |

  Each record keeps its own page, where one exists. An old link or bookmark to a form that had a page opens the panel instead (`lib/navigation/moved-forms.ts`).

- **PN-2 The side panel: one process.** Built once in `components/shared/record-panel/`; every add, edit, view and choose uses it, so a change here changes the whole app. A guard stops screens building their own.
    1. It opens over the page you're on. On a phone it fills the screen; from 640 px up it is 560 px wide. Every panel is the same. The title sits at the left and wraps when it is long. The first line of the title is level with the middle of × or Back. A panel with no summary has no extra space under the title. The first panel has × at the right. A second panel on top of the first has a back arrow at the left, named Back. `SidePanel` knows which one it is before its first draw. The summary line, avatar or tag, and grey context strip stay. One stack holds panels, pop-ups, full-size views and menus. Only the top one acts on Escape, Tab and a tap outside. Everything under it is inert. When a layer closes, focus returns to what had it when the layer opened, or to the layer now on top. A layer that took focus while it was being drawn returns it to what had focus immediately before. If nothing had focus when the layer opened, closing it never moves focus to something the person had already left, such as a text box. A layer that names where focus goes (the date picker names its box) always uses that.
    2. Add opens the form over the list. On a record's page, Edit opens the form over the record. In the calendar, tapping an appointment opens its details, with Edit. A record that isn't there says so. An address can open a panel over any page (`?panel=edit-claim&id=…`); only record ids, a day, a time and which kind go in it, and only `panelHref` writes it. Closing the panel tidies the address at once, and Back never finds it again. After a delete over the record's own page, its list opens; anywhere else you stay where you were. Pages and forms never draw a record form themselves.
    3. Choosing a client, a professional or an organisation shows a search, the list, and "+ Add …" at the end. The list is in alphabetical order, professionals by surname. Each row has the name, with what tells two of the same name apart under it (a client's date of birth; a professional's role and clinics; an organisation's type and address). A tick marks the one already chosen. Some places put a few first, such as this client's own treating professionals. At most 30 rows show; searching finds the rest. "+ Add …" opens the form in place of the list, starting with the name searched for. Saving it chooses it straight away, with no details in between. Opened from a form in a panel, the choosing step is the second panel. If its form needs an organisation, that step covers the second panel exactly, with Back, so there are never three on screen.
    4. Save on an edit closes the panel, and the page underneath shows the change. Save on a new record shows its saved details, with Edit; closing them returns you to where you started. An edit opened from the details goes back to them, whether it is saved or not. If saving leads to a question (send a pre-session questionnaire, or a welcome email), the details open and ask it. While choosing, Save chooses (point 3). A claim added while a funding approval is being filled in opens on top; saving it chooses it, and what was typed is kept. A section form's details are the page itself, so its Save returns to the page with the section highlighted (FM-13).
    5. ×, Back, Cancel, tapping outside or Escape all leave the same way: **one step back, to where you came from.** From a form opened from a record's details, that is the details; from adding someone while choosing, the list; from a form or details a page opened, the page. Where there is a step behind, the button at the top is Back, not ×. Only the record panel works this out (`stepBehind`). With changes, "Discard changes?" comes first (PN-5). `SidePanel` owns this for every panel, through one `dirty`. In the record panel no form works out its own changes: `SaveForm` tells the panel. The safe button says Keep editing. Leaving a second panel returns to the first with nothing chosen. Once a row is tapped, leaving waits until that choice is done. From adding someone while choosing, Back returns to the list. The panel body is the only part that scrolls. The row whose main button submits the form is drawn in the footer, at any depth, while the form is inside a panel, and stays where it is on its own page. If a panel has no footer of its own, holds a form, and that form's submit row is not in the footer, the panel throws in development and tests, naming the panel. Save is `type="submit"` and belongs to the form, so Enter in a one-line field saves. Cancel in the footer leaves the same way as ×. Delete stays at the end of the form. Remove on a background entry stays in the footer. Details have Edit. A list that saves as it goes has Done. The error sits directly above the buttons, in the footer (MS-2). A panel's fields exist only while it is open, so reopening starts empty. A button row belongs to the nearest layer around it. The footer holds one row, the form's own. A row that is part of the content stays in the content. A footer filled by a form's row has the same space above Save as one filled by `SidePanelFooter`. While closed, a layer adds nothing to the page.
    6. Nothing saves until Save (FM-8).
    7. **The page under a panel never moves.** Opening or closing one leaves the page where it was. Every link in the app is `Link` in `components/shared/page-link.tsx`, which knows when it opens a panel, and `usePageMove` does the same for code. A guard fails `next/link` anywhere else, and a page that sets its own scrolling.
    8. **What is saved shows straight away, in the panel it was saved in and on the page under it.** `refresh` from `usePageMove` does both; a panel that asks for its own details wraps them in `ShownAgain`. Nothing else has the router.
- **PN-3** Retired 19 Dec 2026, now part of PN-2.
- **PN-4 No browser pop-ups.** Never `window.confirm` or `window.alert`. They can't be styled, and they break on phones.
- **PN-5 One confirm dialog.** Every "are you sure" in the app uses the shared `ConfirmDialog`.
    - **Ask only when something would be lost:** typed information, a saved record, or something sent. Never for an empty item, and never for something easily undone.
    - **Title:** the action as a question ("Remove Mia?", "Delete this appointment?", "Discard changes?").
    - **One sentence:** what happens; add "This can't be undone." only when true. First name or initials only (PV-2).
    - **Buttons:** Cancel and the action, labelled with the title's verb, in the delete kind. Layout follows BT-8 and changes at 640 px, not 768. If the action fails, the line above the buttons uses that same verb: "Couldn't delete. Try again." Discard changes uses Keep editing as the safe button.
    - **One button** when there is nothing to confirm.
    - **Worth checking** links are drawn by the shared `Notice`. Tapping a link closes the pop-up and goes to the question.
    - **Highest-risk deletes** (e.g. a client) also ask the user to type DELETE. That is the only field a confirm dialog holds.
    - `ConfirmDialog` is the only pop-up. It asks one short question. It never holds a form. On a phone it leaves 16 px at each side. Escape closes only the pop-up when it is on top of a panel. A button row belongs to the nearest layer around it. The pop-up's buttons stay in the pop-up, and Cancel closes the pop-up. `ui/dialog.tsx` is private to `ConfirmDialog`. `ui/sheet.tsx` is private to the app menu.
- **PN-6** Retired 19 Dec 2026, now part of PN-2.
- **PN-9 What a panel shows.** A panel shows a record's details, with one Edit at the bottom and × to close. Anything that takes you somewhere else belongs to the record's own page, never the panel: the page heading, the back arrow, the page's main button, and the lists of other records it is linked to (`useOnItsOwnPage`). `SidePanel` works out the page underneath from its type, so no record and no page sets it (`components/shared/panel-place.tsx`).
    1. **Over a document you're working on** (a session note, report, plan or an assessment being filled in), nothing leads away from it. A name that is a link elsewhere is plain text, a list's rows are only read, and a button or line that goes somewhere isn't there (`LeadsAway`).
    2. **Over anything else** (the calendar, a list, a client's pages), links to other records stay. An appointment has its session note as a line in Details, or "+ Add session note" when there isn't one.
    3. **One way to open.** A panel that shows a record, or another page's content, opens from its address in `PanelHost`: `panelHref`, `addAssessmentHref`, `backgroundPanelHref`.
    4. The guard `lib/ui/record-panel-guard.selftest.ts` fails a page heading outside `app/`, a setting on one record's panel, and a panel opened another way. There are no page exceptions.
- **PN-7 One send panel.** Every email or communication is sent from the shared send panel (`components/shared/send-email-panel/`), a side panel over the page you're on. Each kind of email (communication, treatment plan, report, crisis plan, pre-session questionnaire) is one entry in its registry. Send closes it, returns you to the page and shows the banner (MS-7). If it doesn't send, the panel stays open with the error. Leaving follows PN-2: `SidePanel` asks "Discard changes?" when there are changes (PN-5). Opened from inside a record panel, it is the second panel. A button row belongs to the nearest layer around it. A guard stops screens building their own.
  - **Welcome email.** After a client's first appointment is saved, the details offer "Send welcome email?"; never sent automatically. Template "Welcome" (protected) with the Intake → Agreement link. On a same-day first appointment it replaces the automatic pre-session prompt.
- **PN-8 One way to send.** `sendClientEmail` in `lib/email/send-email.ts` is the only thing that sends an email, whether someone presses Send or the app does it. A document sent as a PDF goes through `sendDocumentEmail`, which uses it. There is one request for every kind of document. Each kind says in `lib/documents/rules.ts` only who it goes to and the words its email is filled with, and the server works both out. A plan goes only to the client's own address on file; the server refuses any other. A report's address can be changed before sending.
  - **Every email is kept** on the client's Communications page: its type, who it went to, the subject, the words and whether it was sent or failed. That includes reminders, questionnaires before and after a session, and documents sent to someone else about the client. The copy and the audit entry are saved together (PV-12).
  - **A client's link is never kept** (PV-11). The copy says "[link]" where the link or its button was.
  - **What counts.** An email is kept once the app tries to send it. If it stops earlier, because its PDF or link couldn't be made or a template is missing, there is no email to list; an automatic one says why in the audit log.
  - **An email that went is never reported as failed**, even if its copy couldn't be saved, because sending again would send it twice.
  - **Types** and their names are one list, in `lib/email/email-types.ts`. A new kind of email is added there first.

## 6. Lists, tables, trees and empty states (LS)

Pick the shape by what the reader does with it. Record lists use `RecordList`. The page's label sets the design. A page never chooses, and the number of items never matters.

- **LS-1 Shapes.** A record list is `RecordList`. The page passes plain values. A status cell is the status and its map from `lib/status`; `RecordList` draws the badge. With no status, the cell is empty. A fact, a name and a hidden column are not a status, except a hidden column on a Find list, which only the table shows. Each extra status is `second-status`. An action is a column, `part: "action"`: the table shows that column, and a card shows it as the card's own button. Tapping it does not open the row. A Find list leaves the action out on a phone.

| Shape | When | Look |
| --- | --- | --- |
| Lined rows | A record's saved details (interview sections, info pages, details pages) | The shared detail line (DP-1) |
| Record list | A list of records | `RecordList`. The page label sets the design (table below) |
| Score table | Scores inside a document or its PDF: session notes and reports | `ScoreTable` and `drawScoreTable` (DP-8). Not a record list |
| Tree | Relationships and history | Shared tree levels: left bars, 4 px dark at level 2, 2 px lighter at levels 3–4, square corners; ⊕ on lines that can hold something |
| Card list | A handful of mixed items on a hub page | Section cards |

| Label | On a phone (below 640 px) | From 640 px |
| --- | --- | --- |
| `list:practice-find`, `list:client-find` | Slim rows | Table |
| `list:practice-reference` | Larger cards | Table |
| `list:client-reference` | Its folding cards | Its folding cards |
| A list inside an Overview, Details or Document page | Larger cards | Table |

Home's Today's appointments are cards at every width, because that list was never a table. The client's claims page is the approved exception: approvals sit inside their claim, so the folding cards stay at every width.

- **LS-2 Empty states** say what's missing and offer the next step. The line is `EmptyLine`, with wording from `emptyList` (MS-6), e.g. "No claims yet." with the add action. Empty fields use grey italic "Not recorded".
- **LS-3 Info pages** show every field, empty or not, in groups divided by a thin line, with Connected links last. Each field is a detail line (DP-1). Connected people are record cards (DP-6).
- **LS-4 Results tables** show the question on the left and the answer on the right, in form order, using the shared detail line (DP-1, DP-7).
- **LS-5 Find and Reference lists.** A list label answers two questions. What do you do with an item? On a Find list you look for one and tap it. On a Reference list you read or change it right there. Whose items are they? The practice's, or one client's. Find lists are slim rows on a phone and a table from 640 px. Practice Reference lists are larger cards on a phone and a table from 640 px. The client's claims page keeps its folding cards.
- **LS-6 Phone parts.** A slim row shows the name in bold, with the item's own status beside the name, level with the first line of the name, then the facts on one grey line joined with " · ". The chip is drawn by `NameWithStatus`. It never shrinks, wraps or moves. A long name wraps beside it. A chip never sits in the grey line. With no status, there is no chip and no gap. A status is never part of the facts line. Each extra status has its own line, with its label in front, drawn by `RecordStatusLine`. The label and its status stay together on one line. Only a label too long for the whole card may wrap. On a slim row the arrow stays centred on the row. A hidden detail is left out on a phone and must show on the page or panel the item opens. A card shows everything. An empty value, including no status, is left out on a phone and stays "—" in the table. An empty extra status leaves no line. Tables on a computer do not change. When a name part is a time and the part before it is a date, `RecordList` joins them with ", ", so a client's appointments read "28 Nov 2026, 2:30 pm". Every other name part joins with a space.
  - On a slim row or a card, a fact has its label in front when it is Yes or No, a number, an amount of money, or a progress count. A name that is only a number has its label in front. `labelled` is only for text and a date that is not the item's own date. The page passes the plain value. The list adds the label once.
- **LS-7 Long lists.** A practice list people look things up in is `FindList`, and its entry in `lib/lists/find-lists.ts` holds its page, columns, filters, what its search looks through, and how its rows load. All of them have the same search, one row of filter buttons (`FilterRow`, 44 px) and 50 rows at a time with "Showing 50 of 212" and Show more. The search looks through the whole practice's list, not only the rows on the screen, in any word order, ignoring capitals and accents. The words typed never go in an address. Any other list longer than 50 gets Show more from `RecordList` itself. Settings lists stay plain. A fixed set of filters, such as All, Upcoming and Past, is the row of buttons. A filter whose choices come from the records grows with them, so it is a dropdown (FD-5): a client's Assessments list offers only the assessments that client has. `FilterRow` chooses between the two; a page can't.
- **LS-8 One menu.** `Menu` in `components/shared/menu/` is every menu that drops from a button. Each row is 44 px high, with an optional grey line under its name. An entry that is a page (`page`) is written as a title; something to do (`href` or `onSelect`) is not (TX-5). Nothing else imports `components/ui/dropdown-menu`.
- **LS-9 Several scores, on one line.** A result with no single total shows its scores in a list by name, up to three: "Depression 14 · Anxiety 14 · Stress 14". More than three show how many: "13 scores". A BTP's targets are whole sentences, so it gives how many and their ratings: "3 targets: 4, 3, 1". The row is always the same size as every other assessment's. This is the short version of LS-11.
- **LS-10 A table needs room.** A list draws its table only when it has 512 px of its own. In a narrower column it keeps the phone's rows. The list measures itself; a page never chooses.
- **LS-11 One item with several parts.** One item made of several parts is one card: its name and date, a dividing line, then a detail line (DP-1) for each part. The top opens the result; the parts are only read. In a table the parts are indented rows under their own. It is `parts` on a `RecordList` item, so a page never draws it. More than ten parts, and the one line of LS-9 is used. Never in a list people search or look things up in. A result's two versions come from `lib/assessments/several-scores.ts`; an appointment's fee and funding from `lib/appointments/fee-and-funding.ts`. Used on the session note for the BTP, any other result with several scores, and this appointment's fee and funding (Ben, 31 Dec and 1 Jan).

## 7. Colours and status (CL)

Every colour has one meaning and comes from `lib/ui/status-colours.ts`.

- **CL-1 One file.** No colour classes or hex values anywhere else. Greys, black and white come from the colour file too. The guard test `lib/ui/status-colours-guard.selftest.ts` enforces it. PDF and email generators keep their own colours, because they can't use classes.
- **CL-2 Meanings.**

| Colour | Meaning | Used for |
| --- | --- | --- |
| Grey (neutral) | Not started; nothing to flag; locked field fill (FD-9) | Untouched sections, empty states; grey fill on a locked control only |
| Amber (attention) | Needs your attention | In progress, Pre-filled, warnings, "to discuss" highlights, funding running low |
| Green (done) | Done or active | Confirmed sections, active claims |
| Red (problem) | Problem or risk | Errors, failed saves, urgent risk |
| Purple (client) | The client's own words that haven't been settled yet, or are shown for information only | "Client:" lines and the Use client's button, in the interview only. Green includes a client answer that matches or is settled |
| Blue | Links only | Navigation |

- **CL-3 Pills, chips and badges** take their colour from the same file (`pill`, `chip`, `badge`).
- **CL-4 Tree lines** use `treeBarColours`. These are hierarchy shades, not statuses.
- **CL-5 A new meaning** is added to the colour file first, with Ben's agreement, then used.
- **CL-6 Mockups** copy their colour values from the colour file.
- **CL-7 Status words.** Status words and their colours come from `lib/status/index.ts`. Active is green and Inactive is grey in `ACTIVE_STATUS_CONFIG`. Sent is green and Failed is red in `COMMUNICATION_STATUS_CONFIG`. `CLIENT_STATUS_CONFIG` is unchanged. A page or component does not write its own status map, and does not show Active or Inactive as its own badge. A status chip sits beside the name of the thing it describes (`NameWithStatus`). The item's own status has no label. The status of something attached to it has its own row, with that thing's name in front.

## 8. Dates, numbers and wording (DT)

All dates show in the practice's time zone, in one format, from one shared helper.

- **DT-1 Formats.**

| What | Format | Example |
| --- | --- | --- |
| A date | Day, short month, year | 28 Nov 2026 |
| A date with its weekday (appointments, session notes, the calendar, the date box of a date field) | Short weekday, then the date | Mon, 15 Feb 2027 |
| Date and time | Date, comma, then 12-hour time, never "at". An appointment or session has its weekday. Written only by `formatDateTime` and `formatDateTimeWithWeekday` | 28 Nov 2026, 2:30 pm · Mon, 15 Feb 2027, 10:30 am |
| A month | Short month, year | Nov 2026 |
| A partial date (history) | Whatever is known | 2019 · Mar 2019 · ~25 |
| Age | A number; "aged … years" in sentences | 51 · aged 51 years |
| Range | Start – end; a blank end is ongoing; same day is one date | 3 Feb – 30 Jun 2026 · 1 Jul 2026 – ongoing |
| Accepted time on an agreement | Date and time, then the Sydney zone | 18 Dec 2026, 8:21 am AEDT |
| Money | $ with cents | $1,234.50 |

  The short month is used everywhere: screens, reports, letters, treatment and crisis plans, session notes, every PDF and every email. No full month name is written. The weekday shows only where the table says. A plain date (`2027-02-15`) is a calendar day and never moves. A stored time (a timestamp) shows its day and time in Sydney time, the same on the server and in any browser. An empty or unreadable value gives one answer, and the page shows its own "—" or "Not recorded". One helper, `lib/dates/format.ts`, writes every date and time. `lib/dates/practice-time.ts` works out today and which day a stored time is in Sydney. Text already saved in a report or snapshot is not rewritten. The guard `lib/dates/format-guard.selftest.ts` fails anything else in `app/`, `components/` or `lib/` that writes a date: `toLocaleDateString`, `toLocaleTimeString`, `toLocaleString` or `Intl.DateTimeFormat` on a date, `toDateString`, `toTimeString`, `toUTCString` or `toGMTString`, `format` from date-fns, `toISOString()` or `toJSON()` cut to a day, a list of month names, or date words built from their parts in a template or with `+`.

- **DT-2 Phone numbers** are shown in groups: 0412 345 678.
- **DT-3 Labels** are questions or short nouns: "Date of birth", "Do they live with you?".
- **DT-4 Messages** are one short sentence from `lib/ui/message-words.ts`: "Saved.", "Couldn't save. Try again." An error on screen is always wording we wrote, through `messageForUser`. The fallback comes from that file. Wording for the practitioner or client is thrown as `UserMessage`. A failure only a developer should see is thrown as `InternalError`, and its message is never shown. A failure is logged with `logError`. How each message looks is section 18 (MS).
- **DT-5 Voice.** Client-facing wording talks to the client ("you"); practitioner wording talks about the client ("client"). Exception: an assessment shared by client and practitioner uses the client's wording (AS-9).
- **DT-6 Medical professionals.** A client has one prescribing doctor. They can have any number of other professionals. `TreatingProfessionals` in `components/medical-contacts/treating-professionals.tsx` decides who is shown, in what order, and with which role. One card per person, the same on every page: the role, the name, then the clinic, the phone and the note. Tapping it opens that person's own form, **Edit treating professional**, in the record panel; a role nobody holds opens the form that sets it (Medical supervision for the prescribing doctor). The interview and Client details both use `TreatingProfessionalsSection`, and `EmergencyContactsSection` works the same way for emergency contacts. They are called treating professionals everywhere on screen. The first card is Main GP, or Main GP · Prescribing doctor when that person is both. Then the prescribing doctor. Then everyone else, as Other professional. With no main GP, the first card is the role with Not recorded. With no prescribing doctor, that card is the role with Not recorded, or No medication when the client takes none. With nobody else, nothing more is shown. Client details shows everyone, as Main GP or Other professional, and never says who prescribes or whether there is medication (PG-14); that is in Background and the interview. Linking the intake's prescriber sets the prescribing doctor; if a different one is already recorded, the shared ConfirmDialog asks first, and Cancel changes nothing. Main is only ever set on purpose (by the practitioner, or by linking the intake's GP); a client's only professional is not Main by default.
- **DT-7 Date and time fields.** Which shared field to use is DT-8. A date of birth uses Year, Month and Day selects, in that order, picked from lists — a wheel on iPhone — with days limited to the month and nothing after today. A flexible date is a 2 × 2 grid: Year | Age on the first row, Month | Day on the second. Year and Age are ordinary dropdowns with arrows; picking either fills both from the same year↔age list (rows like `2015 · aged ~30` or `1974 · ~52 now` when open). An empty list shows Year or Age; a picked one shows its value (`1976`, `~50`, `aged ~30`). Each of those lists is the shared `Dropdown`, with its look from `lib/ui/field-look.ts`. Only the date is stored. One help line under the grid says "Pick a year or an age; the other fills in." and adds " Approximate." when the age is approximate; an error replaces that line. With no client date of birth, Year spans the first row, with "Add the client's date of birth to pick by age." Day lists only the days that month has, as plain numbers (5, not 05); if the month changes and the day no longer fits, the day clears. A blank end means ongoing. The end can't be before the start; the same day is allowed. Times follow the practitioner's calendar interval, with no times between the steps; a saved time already off the steps is kept and labelled "as booked". Labels sit above the control (14 px medium); nothing says "(optional)". On iPhone every list is 44 px tall with 16 px text, every wrapper has `min-w-0`, and each part of one value is at least 100 px wide at 375 px. No grey fill on an editable control. `MonthYearField` is Month then Year, the order printed on a Medicare card. Years run from this year forward 12 years, and a saved year outside that range stays in the list. An expiry before this month is allowed, with the hint "This card has expired." The Intake uses the `month_year` element for card expiry, stored as year and month. Suicide attempts on the treatment plan, and When on a client history entry, use the flexible date. The guard `lib/ui/date-fields-guard.selftest.ts` stops copies coming back.
- **DT-8 Picking dates: one template for Year, Month and Day**

  1. **Never typed.** A year, month or day is always picked from a list (a rotating wheel on iPhone). No text or number boxes for any part of a date, on practitioner or client forms.
  2. **One template.** Every Year, Month and Day list comes from the shared date tools in `components/shared/date-fields/`. A new screen picks one of those tools and never builds its own.
  3. **Choose the tool by what's being recorded:**
     - A full date near today (appointment, plan, report): **Date** (`DateField`, the app's own picker, point 11).
     - A start and an end: **Date range** (`DateRangeField`).
     - A date of birth: **Date of birth** (`DateOfBirthField`): Year, Month and Day wheels, nothing after today.
     - A date that may be only partly known, or known as an age: **Flexible date** (`FlexibleDateField`): Year | Age, Month | Day in a 2 × 2 grid; Month and Day optional.
     - A partly known start and end: **Flexible range** (`FlexibleRangeField`).
     - A month and year only (card expiry): **Month and year** (`MonthYearField`): Month first, years forward.
     - A time: **Time** (`TimeField`): a list in steps of the practitioner's interval. A date and a time together: `DateTimeField`.
     - On client forms, the form engine elements that draw these same tools (`date`, `month_year`, date of birth).
  4. **Order:** Year, then Month, then Day. The exception is Month and year: Month first, as printed on cards.
  5. **Only possible values.** Day lists only the days that month has. Past events can't be in the future. A client's history can't be before their birth.
  6. **Months by name** (Jan … Dec), never numbers.
  7. **Ranges:** a blank end means ongoing, and the end can't be before the start (the same day is fine).
  8. **Ages are never stored.** They're worked out from the date. An approximate age shows as ~52.
  9. **iPhone:** each list is 44 px high with 16 px text, nothing runs past the screen at 375 px, and pairs stack on a phone (DT-7).
  10. **Something new needed?** Show Ben what exists first (GU-8). A new kind is added to the shared folder, never inside a page.

  11. **The date picker.** `DateField` is the app's own picker, the same on every device. `DateRangeField` and `DateTimeField` are built from it, and a page never changes how a date looks or works.
     - **The box** is the same box as every field (`lib/ui/field-look.ts`): 44 px high, 16 px text on a phone, the same border, corners, focus, error and disabled looks, with a small calendar icon at the right. It shows `Mon, 15 Feb 2027`; empty, it shows "Select a date" in the empty dropdown grey. It is picked, never typed. The label, hint, error and required star stay as they were. Its name is the label and the date.
     - **The open picker** opens directly under the box, over the page, the width of the field (at least 288 px, at most 360 px, never past the screen's edge): white, a thin border, the shared popover corners and shadow. Nothing on the page moves. The top row is the month (`Feb 2027` with a small down arrow) at the left, then previous and next arrows, each at least 44 px. Then Mon to Sun and always six weeks, so the picker is the same height for every month: the days of the months either side are grey and can be picked too (`getMonthGridDays` gives the six weeks; the calendar's own Month view keeps the month's own weeks). Each day is 44 px high and an equal share of the width. The chosen day is filled black; today has a thin outline; a day that is both is filled. The bottom row is **Today** at the left and **Clear** at the right, Clear only when the field isn't required. Tapping the month shows the years (10 each side of this year, cut by the limits, always with the saved date's year); a year shows its twelve months; a month returns to its days. The years and the months take the same height as the days, so the top row never moves between months or lists.
     - **Picking** a day, Today or Clear sets the value, closes the picker and returns focus to the box, on a page and in a first or second side panel. A tap outside, or Escape, closes it, changes nothing and returns focus to the box. A tap outside does nothing else for as long as that finger or mouse button stays down, until its own click has passed; if the browser turns it into a scroll, that ends it at once, and the next tap always works. It opens on the chosen month; with nothing chosen, on this month or the nearest month the limits allow; for the end of a range, on the start's month.
     - **Limits.** Days before `min`, after `max`, or before the start of a range are grey, struck through and can't be picked. Today is hidden when it isn't allowed. The arrows stop at the last month with an allowed day. If the start of a range moves after the end, the end stays as it is and the message "The end date can't be before the start date." shows. Nobody's answer is cleared for them. A blank end means ongoing.
     - **Layers and room.** The picker joins the one overlay stack (PN-2): Escape and a tap outside close only the picker, never a side panel under it, and two pickers are never open at once. With no room below it opens above the whole field, 4 px above the label, so the label and the box both stay in view (the room is measured from the top of the label; a field with a hidden label is measured from its box). With room neither above the label nor below the box, the whole field is scrolled into view, label included. It is never cut off by a side panel, its footer, a card or the keyboard.
     - **Forms.** The value goes with the form under the same name, as `yyyy-MM-dd`, in `SaveForm`, plain forms and assessment forms. A failed save keeps it (FM-8). A changed date counts for "Discard changes?"; closing the picker without choosing doesn't. A required empty date refuses Save with the shared `FieldError` (MS-1), the red outline, and focus on the box. An assessment form's `onBlur` runs when the person leaves the field, with the current value.
     - **Keyboard and screen readers.** Enter, Space or Down opens it, with focus on the chosen day or today. Arrows move by day and week, Page Up and Page Down by month, Home and End to the ends of the week, and Enter picks. Tab stays inside while it's open. The box says it opens a listbox and points to the list shown (days, years or months); the picker is named by the field's label. Each day's name is its full date ("Mon, 15 Feb 2027"), with chosen, today and not allowed announced.
     - **One month grid.** `MonthGrid` in `components/shared/date-fields/month-grid.tsx` draws a month of days and knows nothing about forms. Nothing else builds one.

  The guard (`lib/ui/date-fields-guard.selftest.ts`) enforces points 1, 2 and 11: the device's own date, time, month and week boxes fail everywhere, and so does a second month grid. `components/shared/date-fields/date-picker.dom.selftest.tsx` taps the real picker.

- **DT-9 The calendar.** Day, Week and Month keep their look: the seven columns (on a phone too), the hour labels, the colours, the text sizes and the buttons. One shared layout, `layoutCalendarGrid` in `lib/calendar/layout.ts`, decides where every appointment goes in Day and Week, on a phone and a computer.
  1. **Placed by its real time.** An appointment starts at its own start time, and its height is its own length. One hour is one 48 px row on a phone; on a computer a row is the practitioner's interval. A small gap is kept around each block. A very short appointment is at least 24 px tall, unless the next block starts sooner.
  2. **Nothing is left out.** Every appointment loaded for the days on screen is drawn, or counted in a "+N".
  3. **At the same time, in Day view (any screen) and Week view on a computer:** side by side, sharing the column's width. Booked first, then cancelled.
  4. **At the same time, in Week view on a phone:** one is drawn, with "+1" (or "+2") inside it at the right, like "+1 more" in Month view. A booked appointment is always the one drawn, never a cancelled one while a booked one is there. A block with "+N" is one link, the whole block, to that day in Day view, where each appointment opens as usual. The name comes first, cut short; "+N" stays whole. The accessible name says who and how many: "Alexandra Sample and 1 more at this time. Open Mon, 15 Feb 2027". A block with no "+N" opens its appointment.
  5. **At the same time means the times really overlap.** 9:00 to 9:30 and 9:30 to 10:00 don't; nor do 9:00 to 9:50 and 10:00.
  6. **Outside calendar hours.** The grid grows by whole hours to take in the earliest and latest appointment on the days shown, and the last row fits an appointment that runs past closing time. With none outside, the hours are the practitioner's. The grid ends at midnight: no row starts at or after it, and a last row that would run past it is cut short. An appointment near midnight is still drawn at least 24 px tall inside the grid, moved up if there is no room below.
  9. **Solid blocks.** Each block sits on a solid page background with its own rounded corners, under its fill, so hour lines and the shading of unavailable times never show through a block.
  7. **Empty times** open Add appointment with that day and time. Unavailable times stay shaded.
  8. **Headings** come from the shared date helper (DT-1): Day `Mon, 15 Feb 2027`, Week `15 Feb – 21 Feb 2027`, Month `Feb 2027`. The single Day column keeps its own heading. Month view keeps its look, and every appointment it can't show is in its "+N more".

  The test `components/calendar/calendar-layout.dom.selftest.tsx` draws the real grid in Day and Week, at phone and computer layouts.

## 9. Phone and touch (PH)

Every screen is designed for a 390 px phone first, then widened for desktop.

- **PH-1 Touch targets** are at least 44 × 44 px: buttons, radio rows, ⊕, value links and list rows.
- **PH-2 One column** on phones. Side by side only for parts of one value, each at least 100 px wide at 375 px (for example Year | Age and Month | Day on a flexible date, or Year / Month / Day on a date of birth).
- **PH-3 Anything typed in** uses 16 px text on a phone: every field, the text of a report and the letter editor. Under 16 px, an iPhone zooms the whole page in when it's tapped and leaves it zoomed, which pushes the buttons off the screen. The size comes from `lib/ui/field-look.ts`, and `lib/ui/fields-guard.selftest.ts` fails anything smaller.
- **PH-4 Side panels and pop-ups.** Side panels follow PN-2: full screen on a phone, 560 px from 640 px up. A pop-up leaves 16 px at each side of a phone screen.
- **PH-5 Footers** follow BT-14, so buttons never cover a question or ride on top of the keyboard.
- **PH-6 Typing** never closes the keyboard or moves the page. Fields keep focus while typing.
- **PH-7 Pop-ups fit the visible screen.** Dialogs and panels use `dvh`, never `vh`, so Safari's toolbars never hide their bottom; they scroll inside, and every button can be reached. The guard `lib/ui/viewport-units.selftest.ts` checks this.
- Date and time fields follow DT-7's iPhone rules.

## 10. Client-facing pages (CP)

What clients see (assessment links and, later, the pre-session form) is calm, plain and the same for every assessment.

- **CP-1 No app chrome:** no menu and no practitioner data. Just the practice name, the client-facing name (AT-2) and the instructions (AT-5).
- **CP-2 The shared form engine only,** laid out as a Questionnaire (AT-14) or a Client form (AT-16), with a final 'Submit'. No saving before Submit until the client portal exists (PV-4).
- **CP-3 Nothing is required** unless clinically or legally necessary. Every Yes / No question offers "I'd rather talk about it in person". The intake (AT-16) is the exception: its administrative questions may be required (first name, last name, date of birth), and its Yes / No questions offer only Yes and No.
- **CP-4 Wording speaks to the client** ("you"), at a reading age of about 12.
- **CP-5 After sending:** the one shared thank-you page ('Thank you. Your answers have been submitted. You can close this page now.'). It never names the practitioner. The link can't be used again.
- **CP-6 Colours:** only grey, amber and green for progress, and red for errors. Errors use the shared message parts (MS). Purple is never shown to clients.
- **CP-7 People and history entries** No client form collects other people's details; people are recorded in the interview. The intake is the exception: it collects emergency contacts and the client's health professionals (AT-16). History entries on client forms are cards on the page, never a pop-up: one full-width card per entry, titled by what's typed (or "Entry 2" until then), with its fields open and "+ Add another …" under the last card. A "Yes" that opens a list adds the first card. Remove asks first, with the shared confirm dialog, only when the card has something typed in. A list with no opening question, and any list on the intake, starts with only its "+ Add …" button, except a list with `maxItems` 1, which opens with its one card. An empty list like this counts as answered for the section chip (CP-10); a card that has been added still needs its key details. A list's "+ Add …" works only once the last card has its key details (for example name and phone); until then it is greyed out with a short hint. An empty card is ignored on Submit.
- **CP-8 Keep it simple.** Client forms collect the simple case. When an answer shows the situation is complicated (e.g. raised by someone other than their biological parents), the form stops asking and leaves it for the interview, with a short note to the client. Free-text detail is asked in the interview, not the client form.
- **CP-9 Panels.** On client forms, each subgroup is its own card, titled by the subgroup label. Every question can be answered, if only with "No", "None of these", "Not sure" or "I'd rather talk about it in person". Sub-questions are indented, as everywhere (AT-9). A panel whose questions are all hidden (for example, a payment option not ticked) is not shown.
- **CP-10 Progress chips** follow PG-6. On client forms: the current page is dark; not opened is grey; visited with any visible question unanswered is amber, with the count; visited with everything answered is green. "Answered" includes No, None of these, Not sure and I'd rather talk about it in person. On a one-page client form, the chips follow the card in view.
- **CP-11 Helpful pre-fills.** A client form may fill in an answer or add a first card from an earlier answer (e.g. Divorced → "Yes" to past relationships and a "Your former partner" card). It only fills what's unanswered, never overwrites the client, and shows "Filled in from your relationship status. Change it if it's not right." until they change it. (Not used by the Background self-report since v5.) The intake also pre-fills first name, last name, mobile and email from the client's own record, on the same terms. For a client already on file, the intake pre-fills what's held: details, preferences, emergency contacts, GP and professionals, and medication. Medicare and NDIS numbers are shown only as their last three digits, with Change to enter new ones. A detail shown as on file counts as answered for the section chip (CP-10), until the client taps Change. If the client keeps it, the answer is saved as on file and the results show "On file, not changed". A changed date of birth is confirmed with the shared confirm dialog ("Change your date of birth?", with Change date and Don't change date, which puts back the date on file); a date in the future is an error and can't be submitted. Removing a pre-filled emergency contact doesn't delete it; it's flagged to the practitioner.
- **CP-12 The Agreement.** A client form with one question: the full agreement on the page (never a scroll box or a link), its version number, one tick ("I have read this agreement and I accept it.") and Submit. It follows the Intake when the client hasn't accepted the current version, and can be sent on its own. A version's text never changes; a change to the service is a new version. Each acceptance stores the version, the name on file, and the date and time, and makes one PDF, kept in the same store as every other document's (DP-11), with a fingerprint that is checked each time it is opened. It's a record of its own, not an assessment result. No typed name, signature, IP address or device details. A draft version says "Draft, for testing only" on the page, the client page and every PDF page. The agreement, under Funding and agreement on Client details (PG-14), shows "Needed" (amber) or "Accepted" (green), with Send agreement or Preview PDF. Older acceptances are under "Previous agreements" (DP-11).

- **CP-13 Onboarding card.** The first card on a client's page while something is still to come from them: Welcome email, Intake, Agreement and Referral, each with its status. `onboardingOf` in `lib/onboarding/steps.ts` decides every line, and the card goes when nothing is left.
    - **Referral** shows for an active Medicare claim with no approval in use. It is a reminder, and never stops a session.
    - Someone already being seen (they have a session note) gets the card only for an intake they were sent or an agreement they have never accepted. A referral alone doesn't bring it back.
    - The Agreement card is hidden while nothing has been accepted, so the agreement is on the page once.
- **CP-14 The agreement comes before the session note.** Until the client has accepted the current agreement, "+ Add session note" opens the **Agreement needed** panel, wherever it is pressed. The check is on the new note's own page, so no way in misses it.
    - **Send to client** and **Open here** are one part, `SendOrOpenHere`, used by the panel, the Onboarding card and the Agreement card.
    - **Open here** is for the client to use the practitioner's device. It signs the practitioner out of that device first, and if that fails nothing is opened. The app's other tabs close, and Back leads to the sign-in page. The thank-you page asks for the device back, and signing in returns to the appointment or client (`lib/onboarding/hand-back.ts`). Only `/api/assessments/open-here` does this.
    - **Start without the agreement** is for one note only, and is in the audit log. The appointment goes on saying Agreement: Needed.
## 11. Assessments and results (AS)

Every assessment, client or practitioner, is data in the database, filled in on the shared form and shown on the shared results view.

- **AS-1 No assessment-specific pages.** Adding an assessment means adding its definition, elements and options. It never gets its own page, form or results layout.
- **AS-2 The only per-assessment code** allowed is a scoring rule and one entry in the registry in `lib/assessments/result-summaries.ts`. The entry gives the Summary lines as data: lines, named groups of lines, status chips, a comparison over time and one closing note. An imported report also gives its extra sections as data. The results page and its loader never test an assessment's code or template.
- **AS-3 Results page:** one page for every result: the details, a Summary card with the result at a glance, the Instructions card on a questionnaire (AT-28), then every answer, question left and answer right, in form order (AT-23). With nothing to summarise there is no Summary card.
- **AS-4 Practitioner forms** follow their template: a Questionnaire (AT-14) or a Practitioner assessment (AT-15).
- **AS-5 Assessment lists** for a client show the nickname (AT-2), date, status pill and result summary, newest first.
- **AS-6 Element keys are unique across all assessments.** New keys start with the assessment's short code (e.g. `bsr_sex`), so a later assessment can never take over an existing question.
- **AS-7 One way to add an assessment.** Every assessment, the Background interview included, is added in one side panel, **Add assessment** (`components/assessments/add-assessment-panel.tsx`), over the page you're on. What comes first, then how.
    - **What:** a search, then tick rows in up to three groups: Used before with this client (the five most recent, each with when it was last done and its score), Practitioner assessments, and Client questionnaires. Each assessment is in one group. One that can't be used says why.
    - **How:** one ticked offers Start now, Send to client, or both, as that assessment allows. When it can only be started, the button names it: "Start MSE". A BTP is like any other questionnaire: its questions are the SMART goals in the client's treatment plan, whether it is sent or started (`loadNewForm`), and are stored only when it is submitted. With no goals it says what it needs. If the goals change while it is open, it isn't saved and says so. Several ticked can only be sent, together in one email. One you complete yourself, ticked with others, gets a line saying what to untick. Send to client opens the shared send panel (PN-7) with those already ticked; nothing goes until Send is pressed there. Once sent, both panels close (MS-7).
    - **Opens from** '+ Add assessment' on the Assessments page, 'Add assessment' in the client page's Actions menu, and any button for one assessment, which opens it with that one ticked. Only `addAssessmentHref` writes its address. A guard stops a second way of starting or choosing.
    - **From a session note,** what is started or sent goes with that note's session, so its results show there. One line says when the pre-session questionnaires came in, or which didn't; it opens this panel with only the missing ones ticked. Each assessment on the note opens its result, or this panel with it ticked. After a positive ASQ with no LRAMP, a yellow line says to consider one. It never starts one.
    - A SAGE-SR or NetSCID-5 report is imported from the link at the bottom.
- **AS-8 Repeated, unscored assessments** (e.g. Stressors) are dated results like any other. Their summary box lists what's current and shows 'Compared over time': each category against up to six results, newest first (client-completed columns marked ' · client') (Yes / No / —), with changes in bold.
- **AS-9 One assessment for everyone.** When the client and the practitioner both answer the same thing (e.g. Stressors), it is one assessment with one set of questions, written to the client ("you"), so results compare over time. Each result records who completed it (client by link, or practitioner); the interview prefills from the practitioner's latest result and colours lines from the client's latest (FM-9).
- **AS-10 Whose questions.** Most questions are shared by everyone. A few are written for one assessment, such as each client's behavioural targets. A query that finds questions by their definition says which it wants, with `sharedElementsOnly` or `sharedAndInstanceElements` from `lib/assessments/element-scope.ts`. Nobody ever sees another client's own questions.
- **AS-11 Scores.** A score and its maximum are written `14 / 27`, with spaces, by `formatScore`. The maximum is the most the scoring rule can give. "Total score" shows only when a total is stored. A stored part with no value says "Not scored". Severity words show exactly as stored. No page adds a band, cut-off or colour that scoring didn't store. Sentences in reports keep their own wording.

## 12. Background interview and trees (IV)

The interview fills in the client's record, one numbered section at a time, and every section ends with one Confirm.

- **IV-1 Rows.** Information sections (Contact details to Living situation) are read-only detail lines (DP-1). Tapping a row or the section opens the section's form (FM-12, FM-13). The client's answer line sits underneath (IV-3). Not-recorded items with no client answer gather in one 'Still to ask: …' line at the end of the section; empty lists show one line with ⊕ Add. Yes / No lines keep their own layout (FM-9).
- **IV-2 Intimate relationships and children, Primary caregivers and siblings, Client history and Significant other history** show the shared trees inline, with no Yes / No boxes on headings. ⊕ adds an item. Empty headings show "None recorded". The interview's trees are the Client Background page's trees: the same component (`RelationshipTreeSection`, the history tree), with the interview's checks added as slots. Never a separate copy.
- **IV-3 Client answers** use one shared line, `ClientAnswerLine`. The coloured box takes a state, never a colour. One rule chooses the colour from that state. The section rows list owns the lines and the gaps:

| State | Colour |
| --- | --- |
| New from the client, nothing recorded or decided yet | Purple |
| Matches what's recorded | Green |
| Linked, added, or not added (the practitioner has decided) | Green |
| Different from what's recorded | Yellow |
| Skipped or in person | Yellow on a Yes / No line until recorded, then green (FM-9); grey on other lines |
| The client's words shown for information only, with nothing to compare | Purple |

  - file empty: the purple line with Use;
  - different: "Client: … · File: …", then Use client's and Keep;
  - Yes / No questions use FM-9; client entries use FM-10.
  - Relationship status is a status line (FM-9 colours, tap to choose); the status says whether a partner is expected, and a missing partner is yellow. With no client answer, it is green when the recorded status agrees with the tree (e.g. De facto with a current de facto partner); otherwise yellow, with "tap to confirm or change".
  - Section 5 has no Yes / No questions. The self-report's three relationship questions (status, past relationships, children) each show as one coloured line comparing the client's answer with the tree: green when they agree, yellow when not. Nothing in section 5 blocks Confirm: every yellow item is a warning, and Confirm asks "Confirm with N warning(s)?".
  - Primary caregivers and siblings has no client lines. 'Who raised you' is a neutral line that opens a multi-choice list (biological parents, adoptive parents, grandparents, other relatives, foster care, residential care, other); each non-biological choice is a caregiver arrangement with rough years. The parents' relationship is a status line that includes Unknown. Siblings are added with ⊕ on the parents' relationship.
- **IV-4 Use client's on a person or item** opens the full Add form, pre-filled. Save shows the info page.
- **IV-5 Blank or "in person".** Blank or "in person" answers are yellow lines (FM-9), warnings under FM-11.
- **IV-6 Confirm** reads "Accept N client changes and confirm" while client answers are waiting. It creates the remaining entries from the client's details. Confirm follows FM-11.
- **IV-7 Server values.** The server always reads values from the stored self-report and the stored file, never from the page.
- **IV-8 A confirmed section** turns green and folds away.
- **IV-9 Sections and parts.** Fifteen sections in three parts: From the intake (Contact details, Funding, Emergency contacts, Treating professionals and medical supervision); Background (Gender and sexuality, Ethnicity and religion, Disability, Education, Occupation and finance, Living situation, Intimate relationships and children, Primary caregivers and siblings); Stressors and history (Current stressors, Client history, Significant other history). Current stressors prefill from the latest practitioner Stressors result, with client colours from the client's latest Stressors result (AS-9); saving creates a new dated Stressors result for the interview, and saving again in the same interview updates only that result. The back arrow is always in the sticky bar. With no self-report, one line says so and no client lines show.
- **IV-10 Background page.** Who the client is and where they come from, in three parts that fold (PG-9), each one line when closed: **Health and history** (mental health, substance use, self-harm, physical health, traumatic events, other significant events; treatment sits under the problem it was for; then medication), **Family and relationships** (partners and children, family of origin, then other relatives) and **Life now** (work and money, education, home, gender and sexuality, ethnicity and religion, disability). `ClientBackgroundPage` draws it for the page and for the side panel over a session note. Its rules:
  - **Two kinds of empty.** What was answered "no" is one line, "None: …". What nobody has asked is another, "Still to ask: …". A gap never looks like a no. A "yes" with no details keeps its heading and says so.
  - **A relative's history sits under that person** in the trees, and ⊕ beside them adds to it. Anyone who has no line in a tree is under History of other relatives, so nothing can go missing (`historyByPerson`).
  - **Not here:** contact details, emergency contacts, treating professionals and funding are on Client details (PG-14); stressors are an assessment.
  - The forms, trees and rows are the interview's own (`BackgroundEditors`, `HistoryTreeSection`, `InterviewSectionRowsList`), without client lines or Confirm. The interview keeps its 15 sections and its order.
  - The page's one action is 'Start background interview', which opens Add assessment with the interview ticked (AS-7). An interview in progress shows as one line under the header with its counts and Resume.
  - A `#check-…` link opens the right part first (`backgroundPartOfAnchor`). Funding and stressors links go to their own pages (`backgroundCheckHref`).

## 13. Navigation and the back arrow (NV)

Every page has a type, and its type decides which pages its back arrow may return to: Back always goes one step up the hierarchy, to the parent that opened the page, or to the page's default parent.

- **NV-1 Every page has a type.** A page that fits none of these is not built until Ben agrees a type (GU-5).

| Type | Label | What it is | Examples | Back arrow |
| --- | --- | --- | --- | --- |
| Overview | `overview:home` | The dashboard | Home | None |
| Overview | `overview:calendar` | The calendar | Calendar | None |
| List | `list:practice-find` | A practice list you look through and tap | Clients, All appointments | None |
| List | `list:practice-reference` | A practice list you read or change right there | Email variables, Professions, Claim types | None |
| List | `list:client-find` | One client's list you look through and tap | The client's Appointments, Reports | Yes |
| List | `list:client-reference` | One client's list you read or change right there | Claims, referrals and funding | Yes |
| Details | `details:entity` | A person or organisation other records hang from | Client, Professional, Organisation | Yes |
| Details | `details:section` | One part of an entity, too big for its details page | Background, Feedback over time | Yes |
| Details | `details:record` | One record | Appointment, Claim, Appointment type | Yes |
| Document | `document:read` | One document | Session note, Report, Treatment plan, Crisis plan | Yes |
| Document | `document:write` | New or Edit for a document | New report, Edit crisis plan | Yes |
| Assessment | `assessment:fill` | A guided assessment form | A new assessment, Background interview | Yes |
| Assessment | `assessment:results` | Assessment results | Result | Yes |

A list label answers two questions. What do you do with an item? On a Find list you look for one and tap it. On a Reference list you read or change it right there. Whose items are they? The whole practice's, or one client's. The second sets the header and back arrow. The first sets the list's design (LS-1, LS-5).

Practice details and Practitioner profile are entity pages opened straight from the menu, so like Overview and practice lists they have no back arrow. Login, client pages (CP) and redirect-only pages have no type and no back arrow. Client forms (`/q/…`) are the seventh type and stay outside the registry, because they have no back arrow.

- **NV-2 Default and allowed parents.** Each type has one default parent, which always exists, plus the other types it may go back to. "Same client" means the parent belongs to the same client (or the same record family, for settings and contacts).

| Type | Default parent | Also allowed |
| --- | --- | --- |
| Overview, practice lists | — | — |
| `details:entity` | Its practice list | Overview, any record or document that links to it, any `details:entity` that links to it (e.g. a professional's organisation, the professional who referred a client) |
| Client lists | Its `details:entity` | — |
| `details:section` | The `details:entity` or client list it belongs to | Record and document pages for the same client |
| `details:record`, `document:read`, `assessment:results` | Its client list | `details:entity`, `details:section` and record or document pages for the same client; the matching practice list; Calendar; Home |
| `document:write` (Edit) | The record it edits | — |
| `document:write` (New) | The list it adds to | Any page allowed as a parent of the record it creates |
| `assessment:fill` | Its `details:section` or client list | Record and document pages for the same client |

`document:write` and `assessment:fill` are never a parent. A form in the side panel isn't a page, so it has no type, no back arrow and no place in the memory (NV-3). Section 13B lists every page with its type and default parent.

- **NV-3 Each page remembers one parent.**
  1. When page A opens page B, B remembers A only if A's type is allowed for B (NV-2) and A belongs to the same client.
  2. A page that isn't allowed is ignored. B then keeps the parent it already remembers; if it has none, it takes the ignored page's remembered parent when that is allowed for B; otherwise it uses its default parent.
  3. The newest allowed opener replaces the old one.
  4. Returning is not opening. If A's own remembered parent is B, nothing changes. This stops loops (session note → result → back to session note).
  5. Back goes to the remembered parent. If there is none, or it no longer exists, Back goes to the default parent.
  6. The memory lives in the browser tab. A new tab, a bookmark or a pasted link starts with the default parent.
  7. Never use browser history (`router.back`, `history.back`) for the back arrow.
- **NV-4 Forms on their own pages** (`document:write`). The back arrow does the same as Cancel: it goes to the form's parent, and if the form has changes it asks "Discard changes?" first (PN-2, PN-4). Save never returns to the form: Edit → Save shows the record; New → Save shows the new record. Every other form is in the side panel and follows PN-2.
- **NV-5 The label** always says where Back goes, worked out from the same parent as the address. It is never typed separately on a page.

| Destination type | Label | Example |
| --- | --- | --- |
| Overview | Back to home | ← Back to home |
| Practice list or calendar | Its menu name, lower case | ← Back to all appointments · ← Back to clients · ← Back to calendar |
| `details:entity` | The entity's name | ← Back to Sasha Tumasovs · ← Back to Woollahra Medical |
| Client list | Its list name | ← Back to appointments · ← Back to session notes |
| `details:section` | Its page name | ← Back to background |
| Record or document (dated) | The record kind, then its date (DT-1) | ← Back to session note, 12 Nov 2026 |
| Record or document (undated) | The record kind, or the item's own name for settings | ← Back to treatment plan · ← Back to Standard session |
| `document:write` | The form name | ← Back to edit report |

- **NV-5 continued.**
  - Never a bare "← Back". A practice list says "all …" where the menu does, so it can't be confused with the client's own list.
  - Sentence case, Australian spelling (TX-5). Names longer than 32 characters are cut with "…".
  - While the page loads, show the default parent's label, never a blank or disabled button.
- **NV-6 Look and place.** The back arrow is the shared `BackButton`, a ghost button above the header, on the left (PG-2, BT-1). The first side panel has × instead. A second side panel has Back (PN-2).
- **NV-7 Links between pages.** A page may link to another page only if the destination allows the linking page's type as a parent (NV-2). A link that breaks this is a gap: raise it with Ben to add the type to NV-2, or remove the link. Links into a page with no back arrow (Overview, practice lists, Practice details, Practitioner profile) are always allowed.
- **NV-8 Every page is registered.** Every `app/**/page.tsx` has one entry in the page registry, `lib/navigation/page-registry.ts`, giving its route, type, how to find its default parent from its data, and its label. The guard test `lib/navigation/page-registry-guard.selftest.ts` fails when a page has no entry, or when an entry's default parent breaks NV-2. Pages never pass their own back address or label.
- **NV-9 Building or changing a page.** Cursor follows these steps every time:
  1. Pick the page's label from NV-1. If none fits, stop and ask Ben. A list page answers both list questions: Find or Reference, and practice or client.
  2. Add or update its registry entry (NV-8): type, default parent, label.
  3. Put the shared `BackButton` above the header (unless the type has none), with no address or label passed in.
  4. Check every link into and out of the page against NV-2 and NV-7, and flag any that breaks them.
  5. For forms, make Back and Cancel go to the form's parent, and make Save show the record (NV-4).
  6. Run the registry guard test.
  7. In the final message, state the page's type, default parent and allowed parents.
- **NV-10** Retired 19 Dec 2026, now part of PN-2.

### 13B. Page map

Every page, with its type and default parent. Pages marked † are known gaps (Appendix A).

| Page | Route | Type | Default parent |
| --- | --- | --- | --- |
| Home | `/dashboard` | `overview:home` | — |
| Calendar | `/calendar` | `overview:calendar` | — |
| Clients | `/clients` | `list:practice-find` | — |
| All appointments | `/appointments` | `list:practice-find` | — |
| All session notes | `/session-notes` | `list:practice-find` | — |
| All reports | `/reports` | `list:practice-find` | — |
| All claims | `/funding/claims` | `list:practice-find` | — |
| All funding approvals | `/funding/approvals` | `list:practice-find` | — |
| Professionals | `/contacts/professionals` | `list:practice-find` | — |
| Organisations | `/contacts/organisations` | `list:practice-find` | — |
| Professions | `/settings/professions` | `list:practice-reference` | — |
| Appointment types | `/settings/appointment-types` | `list:practice-find` | — |
| Email templates | `/settings/email-templates` | `list:practice-find` | — |
| Email variables | `/settings/email-variables` | `list:practice-reference` | — |
| Report types | `/settings/report-types` | `list:practice-find` | — |
| Assessments (settings) | `/settings/assessments` | `list:practice-find` | — |
| Claim types | `/funding/claim-types` | `list:practice-reference` | — |
| Funding approval types | `/funding/approval-types` | `list:practice-find` | — |
| Practice details | `/practice` | `details:entity` (menu) | — |
| Practitioner profile | `/practitioner` | `details:entity` (menu) | — |
| Client | `/clients/[client_id]` | `details:entity` | Clients |
| Professional | `/contacts/professionals/[professional_id]` | `details:entity` | Professionals |
| Organisation | `/contacts/organisations/[organisation_id]` | `details:entity` | Organisations |
| Appointments (client) | `/clients/[client_id]/appointments` | `list:client-find` | Client |
| Session notes (client) | `/clients/[client_id]/session-notes` | `list:client-find` | Client |
| Assessments (client) | `/clients/[client_id]/assessments` | `list:client-find` | Client |
| Reports (client) | `/clients/[client_id]/reports` | `list:client-find` | Client |
| Claims (client) | `/clients/[client_id]/claims` | `list:client-reference` | Client |
| Communications | `/clients/[client_id]/communications` | `list:client-find` | Client |
| Background | `/clients/[client_id]/background` | `details:section` | Client |
| Feedback over time | `/clients/[client_id]/assessments/feedback` | `details:section` | Assessments (client) |
| Background interview | `/clients/[client_id]/background/interview` | `assessment:fill` | Background |
| New assessment | `/clients/[client_id]/assessments/new/[assessment_code]` | `assessment:fill` | Assessments (client) |
| Edit assessment | `/clients/[client_id]/assessments/edit/[instance_id]` | `assessment:fill` | Assessments (client) |
| Appointment | `/appointments/[appointment_id]` | `details:record` | Appointments (client) |
| New session note | `/clients/[client_id]/session-notes/new` | `document:write` | Session notes (client) |
| Session note | `/session-notes/[session_note_id]` | `document:read` | Session notes (client) |
| Result | `/clients/[client_id]/results/[result_id]` | `assessment:results` | Assessments (client) |
| Report | `/clients/[client_id]/reports/[report_id]` | `document:read` | Reports (client) |
| SAGE-SR report | `/clients/[client_id]/reports/sage-sr/[report_id]` | `document:read` | Reports (client) |
| Treatment plan † | `/clients/[client_id]/treatment-plan/[plan_id]` | `document:read` | Client |
| Crisis plan † | `/clients/[client_id]/crisis-plan/[plan_id]` | `document:read` | Client |
| Claim | `/funding/claims/[claim_id]` | `details:record` | Claims (client) |
| Funding approval † | `/funding/approvals/[approval_id]` | `details:record` | Claim |
| Appointment type | `/settings/appointment-types/[type_id]` | `details:record` | Appointment types |
| Report type | `/settings/report-types/[type_id]` | `details:record` | Report types |
| Assessment (settings) | `/settings/assessments/[assessment_code]` | `details:record` | Assessments (settings) |
| Funding approval type | `/funding/approval-types/[type_id]` | `details:record` | Funding approval types |
| New report | `/clients/[client_id]/reports/new` | `document:write` | Reports (client) |
| Edit report | `/clients/[client_id]/reports/[report_id]/edit` | `document:write` | Report |
| New treatment plan † | `/clients/[client_id]/treatment-plan/new` | `document:write` | Client |
| Edit treatment plan | `/clients/[client_id]/treatment-plan/[plan_id]/edit` | `document:write` | Treatment plan |
| New crisis plan † | `/clients/[client_id]/crisis-plan/new` | `document:write` | Client |
| Edit crisis plan | `/clients/[client_id]/crisis-plan/[plan_id]/edit` | `document:write` | Crisis plan |
| New email template | `/settings/email-templates/new` | `document:write` | Email templates |
| Edit email template | `/settings/email-templates/[template_id]/edit` | `document:write` | Email templates |

Outside the map: `/` and `/clients/[client_id]/intake-interview` (redirects; the second is to be retired), `/login`, `/q/[token]` (opens a client link (PV-11)), `/q` (client page, CP).

## 14. Privacy and security (PV)

The app holds health information, the most sensitive kind of personal information. Every change follows Australian law (the Privacy Act 1988 and the Australian Privacy Principles, and the NSW Health Records and Information Privacy Act 2002) and industry best practice, using HIPAA's safeguards as the benchmark. When a rule here and a design rule disagree, this section wins. When in doubt, stop and ask Ben.

**The first rule is to collect less.** Information we never hold can't be lost, leaked or misused. So the question for every field is not "could this be useful?" but "what will we actually do with it?"

- **PV-1 Don't collect what we don't need.** Before adding any question, field, column or log entry, name the decision, report or clinical task that will use it. No answer means it isn't added.
    - **As precise as the need, no more:** a year where that's enough; the day and month for a relapse or an injury; an age, not another person's date of birth; a range, not an exact figure, where that's enough.
    - **Other people's details stay minimal:** a name field labelled "First name or initials" (initials are fine); no surnames, contact details or addresses. Full names only where they're needed: the client, emergency contacts and professionals.
    - **Ask in person** what doesn't need to be written down, and write down only the summary.
    - **Remove what isn't used:** a field nothing reads becomes a clean-up item, and is then removed.
    - **Prompts and reviews** name any new field and its use (PV-10).
- **PV-2 Client details stay in the database.** Never put names, dates of birth, answers, notes or contact details in:
  - URLs or query strings (use record ids);
  - logs, error messages or analytics (logs go through `logError` in `lib/log-error.ts`);
  - email subjects or bodies, beyond the client's first name and a link;
  - commit messages, code comments, test fixtures or screenshots (use the known test clients only).
- **PV-3 Deny by default.** Row-level security is on for every table, with no anonymous access. Practitioner pages and routes require a signed-in user. Client pages (CP) reach data only through a client link session (PV-11).
- **PV-4 Encrypted, and not left on devices.** All traffic uses HTTPS. Data at rest stays encrypted (Supabase). Client answers are never kept in browser storage; only non-sensitive interface state is.
- **PV-5 Keep only as long as needed.** Drafts are deleted on Submit and when their link expires. Links expire. That is about unfinished answers on a client's link. The app never deletes a document (DP-11), and no job does it when a retention period ends: only Ben, on purpose. Records use soft-delete, never silent removal.
- **PV-6 Audit trail.** Viewing, changing, sending, downloading and deleting client records is recorded in the audit log (who, what, when), never with the clinical content itself. So are changes to settings and shared contacts. PV-12 says how.
- **PV-7 Data stays in Australia.** Client data is stored in the Sydney region. No new service may receive client data without Ben's approval, a check of where it stores and processes data (APP 8), and a data processing agreement.
- **PV-8 No secrets in the repo.** The repo is public. Keys, tokens and passwords live only in environment variables, never in code, prompts, SQL or commit messages.
- **PV-9 Tell clients plainly.** Every client form says what is collected, why, and who will see it, and that nothing is shared until they press Submit.
- **PV-10 Every round checks privacy.** Each prompt states its privacy impact, or "none". Each review checks the change against PV-1 to PV-9. The monthly health audit checks them too. A change that touches client data and doesn't meet a PV rule doesn't merge.
- **PV-11 Client links.** One rule for every link a client opens: single questionnaires, batteries, client forms and the intake.
  - **Secret and unguessable.** Each link holds 32 random bytes from a secure generator. Only its SHA-256 hash is stored. A raw token is never written to the database, logs, browser storage, audit events or a second link; only the first step's token leaves the server, in the email.
  - **Out of the address bar at once.** Opening `/q/[token]` swaps the token for a session and redirects to `/q`. The session cookie is `__Host-`, HttpOnly, Secure and SameSite=Lax; only its hash is stored. Each open starts a new session and ends older ones for that link. A session lasts 24 hours, never longer than the link.
  - **One submission per step.** A submitted step can't be opened or submitted again; if something needs changing, the practitioner sends a new copy. A battery is one session that moves to the next unsubmitted step; there's no Back to a submitted step.
  - **Expiry.** Links expire 7 days after they're sent.
  - **Same answer for every failure.** Unknown, expired and used links, and missing sessions, all show the one invalid-link page. Expired and used links are recorded as `assessment_link.invalid` with the reason, never the token, cookie or IP address. The firewall's logs cover the rest.
  - **Protected requests.** Client pages are sent with `Cache-Control: no-store`, `Referrer-Policy: no-referrer` and `noindex`. Submits identify the step from the session cookie, must name the step the page showed (a mismatch reloads the page, and nothing is saved), and must come from the app's own origin.
  - **Rate limited.** The Vercel firewall limits all requests to `/q` and the client submit routes to 30 a minute per IP address, then blocks that address for 10 minutes. On Hobby this is one rule; on Pro, pages and submits get separate rules. Throttling, never lockout, following NIST SP 800-63B-4.
- **PV-12 One way to record it.** `recordAudit` in `lib/audit/record.ts` is the only thing that writes to the audit log. Every event is in the list in `lib/audit/events.ts`, with the kind of record it may name; a new event is added there first.
  - **Saved together.** `recordAudit` takes only the transaction that makes the change, so an entry can't be saved apart from it. If it can't be recorded, the change isn't kept. `saveTogether` in `lib/save-together.ts` makes several changes one save, and keeps none of them if it ends in an error. Something that changes no record, such as an email sent, uses `recordEvent`. Bookkeeping that changes nothing a person entered (where a PDF is stored, how far a battery has got) isn't recorded; each such function is listed in the guard with its reason.
  - **Opening a record.** Opening Background, the interview, a result, a session note, a report, a treatment plan, a crisis plan or a signed agreement is recorded, to read or to edit. The same person opening the same record within 30 minutes counts once. Lists, the calendar, Home, the client page, bookings, funding and settings aren't recorded. `lib/audit/page-views.ts` lists every page, so a new page can't be built until it says which it is.
  - **PDFs.** A client's PDF leaves the server only through `lib/pdf/send-pdf.ts`, which records the download first. One that can't be recorded isn't sent. No link points at the stored file. The preview drawn on the page isn't a download: opening the document's page is what's recorded. An agreement has no page, so opening its preview is recorded as a view.
  - **Links to a route.** The shared `Button` opens any `/api/` address as a plain link. A Next link loads its address early, which would run the route, and record it, without a tap.
  - **Extra facts** are only those named in `AuditDetails`: ids, dates and a reason. An email address in a mail error is taken out. One exception: when a client's intake replaces something on their record, the entry keeps the old value (AT-16). That can be a name, date of birth, contact detail, Medicare or NDIS number, emergency contact, reminder choice, plan management, or whether they take medication (Known gaps).
- **PV-13 Check what a form names.** Before anything is saved, every record id that came from a form is checked with `missingFromPractice` in `lib/practice/in-practice.ts`: it must be this practice's, and when it belongs to a client, that client's. The browser hides nothing: an id can be changed there. This is the only such check.

## 15. Assessment templates (AT)

Assessment questions use the form engine's elements, including `month_year` for a month and year (FM-1). Every assessment uses one of four templates. A template is a fixed order of page parts, and each part has one look and one behaviour.

### 15A. The templates and names

- **AT-1 Four templates.** Every assessment is labelled with one template and follows it exactly. The template follows the layout, not who completes it. A new assessment is given a template before it is built.

| Template | Use for | Not for | Assessments |
| --- | --- | --- | --- |
| Questionnaire (AT-14) | Short standard measures with no sections, completed by the client through a link or by the practitioner in session | Anything with sections or sub-questions | GAD-7, PHQ-9, DASS-21, PCL-5, PC-PTSD-5, ASSIST, ASQ, ASRM, ASRS Part A, ASRS Part B, DES-B, Level 1 Cross-Cutting, PHQ-15, the five DSM-5-TR severity measures, SCI, Substance Use L2, Specific Disorder Selector, BTP, PID-5-FBF, Stressors. PSF uses this template too, but only the client completes it, through their link: they may soften feedback on a session if they give it to the practitioner (Ben, 1 Jan) |
| Practitioner assessment (AT-15) | Long clinical assessments in sections, completed only by the practitioner | Anything sent to clients | LRAMP, MSE |
| Client form (AT-16) | Long forms in sections, sent to clients | Anything the practitioner completes | Background self-report; the intake when built |
| Imported (AT-17) | Results completed elsewhere and uploaded | Anything completed in the app | SAGE-SR Background, SAGE-SR Core, SAGE-SR Personality, NetSCID-5, NetSCID-5 PD |

  **The one exception** is the Background interview. It belongs to no template and keeps its own rules (section 12, IV), including one Confirm per section and never blocking Confirm (FM-11, AT-21).

- **AT-2 Three names.** Every assessment has three names, and each place uses exactly one:

| Name | Example | Shown |
| --- | --- | --- |
| Formal name | Generalised Anxiety Disorder 7-item | Reports and other formal documents; under the title on the results page |
| Nickname | GAD-7 | Everywhere else in the app: form titles, lists, Add assessment, results pages, emails to the practitioner |
| Client-facing name | Anxiety | Everything the client sees: the client's form, the email or text with their link. Only Questionnaires and Client forms have one |

### 15B. Page parts

Each part is built once as a shared component and used by every template that lists it.

- **AT-3 Header.**
  - **Client version:** the practice name in small grey text, then the client-facing name as the page title. No menu, back arrow or practitioner details (CP-1).
  - **Practitioner version:** the app bar, the back arrow (PG-2, "← Back to assessments"), then the nickname as the page title.
- **AT-4 Details card.** Practitioner version only.
  - A section card (PG-4) under the header, with the same space, corners, background and shadow as every other panel. It shows the client's name and the assessment date as written text, never as fields.
  - Tapping anywhere on the card opens the Assessment details form in the section-form panel (FM-13).
  - That form changes only the date: it defaults to today and can't be in the future. The client can never be changed. Save returns to the form with the card updated; Back with a change asks "Discard changes?" (PN-5).
  - The practitioner isn't shown. The result records the signed-in practitioner.
- **AT-5 Instructions.** Every questionnaire has instructions; other templates may. Plain text under the header (or under the details card), in the same words for client and practitioner, e.g. "Over the last 2 weeks, how often have you been bothered by any of the following problems?". Left out when the assessment has none. Never inside a question panel. AT-28 says when a result shows them.
- **AT-6 Progress chips.** One chip per section, in a bar at the top that stays visible while scrolling. Tapping a chip opens and scrolls to its section. The current chip follows the section in view (or the page, on a form split into pages). Colours: PG-6 on practitioner forms, CP-10 on client forms. No chips when there is only one section (FM-15). Chips track sections, never questions. Chips are evenly spaced; parts (IV-9) are not marked in the chip row.
- **AT-7 Question panel** (standard layout). One card per question, holding, in order: the question number (AT-11) in grey, the question text in bold, the required mark (AT-12), then the answers as full-width rows, one per line (FM-1). Used only by Questionnaires.
- **AT-8 Section panel** (section layout). One section card per section (PG-4), with the section letter and heading at the top (AT-10). Questions sit inside it one after another, each as: number, question text, required mark, answer rows. Questions are never cards inside the section card. A subheading inside a section is a small heading within the card; on Client forms, each subheading is its own card instead (CP-9). Sections can be folded on Practitioner assessments (PG-9).
- **AT-9 Sub-questions.** A sub-question (follow-up) appears only when the answer that opens it is chosen. It sits directly under that answer, indented with a 2 px grey line (FM-2), on every template that has them. If the opening answer changes, the sub-question disappears and its answer is not saved (Now). Questionnaires have no sub-questions.
- **AT-10 Section labels.** Sections are lettered A, B, C… on every template that has sections, whatever the published instrument uses, so a section and a question never look alike. Subheadings get no letter. (The Background interview keeps its own numbering, IV.)
- **AT-11 Question numbers.** Every question is numbered.
  - **Questionnaires:** 1, 2, 3, as in the published instrument.
  - **In sections:** numbering restarts at 1 in each section; subheadings don't restart it.
  - **Sub-questions** add a dot and a number at each level: 3, then 3.1 and 3.2, then 3.1.1.
  - **Not numbered:** instructions, notes and headings.
  - **On the form** only the number shows ("3.", "3.1"), because the section heading shows the letter. **On results pages and in reports** the full reference shows ("C3.1").
  - **Display only.** Numbers are worked out from question order and never stored. Answers stay linked by question key, so reordering or adding questions never changes saved answers.
- **AT-12 Required mark.** A required question shows a red * after its text. Optional questions have no mark. A sub-question is required only while it is shown. Which questions are required is set per assessment; on client forms, only what is clinically necessary (CP-3). On a single tick box, the * sits at the end of its label.
- **AT-13 Buttons.** At the end of the form, never floating (FM-14), in a `ButtonRow` (BT-8). One main button per form (BT-2). Labels: Submit (send the form), Cancel (practitioner: leave without saving), Back and Next (between pages of a split Client form).

### 15C. The templates, part by part

- **AT-14 Questionnaire.** The original client GAD-7 is the reference design. One page, no sections, chips or sub-questions.

| # | Part | Client | Practitioner |
| --- | --- | --- | --- |
| 1 | Header (AT-3) | Practice name, client-facing name | Back arrow, nickname |
| 2 | Details card (AT-4) | — | Client name, date |
| 3 | Instructions (AT-5) | Yes | Yes, same words |
| 4 | Questions (AT-7) | One panel per question | One panel per question |
| 5 | Buttons (AT-13) | Submit | Submit, Cancel |
| 6 | After Submit (AT-22) | Thank-you page | Results page |

- **AT-15 Practitioner assessment.** Practitioner only; never sent to clients.

| # | Part | |
| --- | --- | --- |
| 1 | Header (AT-3) | Back arrow, nickname |
| 2 | Details card (AT-4) | Client name, date |
| 3 | Progress chips (AT-6) | One per section |
| 4 | Instructions (AT-5) | If any |
| 5 | Sections and questions (AT-8, AT-9) | One foldable panel per section |
| 6 | Buttons (AT-13) | Submit, Cancel |
| 7 | After Submit (AT-22) | Results page |

- **AT-16 Client form.** Client only; client rules CP-1 to CP-11 apply.

| # | Part | |
| --- | --- | --- |
| 1 | Header (AT-3) | Practice name, client-facing name |
| 2 | Progress chips (AT-6) | One per section |
| 3 | Instructions (AT-5) | If any |
| 4 | Sections and questions (AT-8, AT-9) | One panel per subheading (CP-9); history entries as their own cards (CP-7) |
| 5 | Buttons (AT-13) | Submit; Back and Next between pages when split |
| 6 | After Submit (AT-22) | Thank-you page |

  **One page by default,** to keep it simple. A long form may be split into pages, one section per page, decided form by form and recorded in its definition. When another step follows in the same link, the last button reads 'Next Page →'.

  **Intake.** Sent before the first appointment. One page, sections A About you, B Funding, C Emergency contacts, D Your doctors and health professionals; the Agreement follows as its own step when it's needed (CP-12). Its answers are kept as given and also update the client record, active Medicare and NDIS claims, emergency contacts and the medication record, with each replaced value kept in the audit trail. Anything that must link to the practitioner's lists (insurers, plan managers, professionals) stays with the answers until the practitioner links it. Health professionals (GP, prescribers, others) are asked for first name ('If you know it') and last name separately; last name is the key detail for '+ Add another'. The prescriber list has `maxItems` 1. Emergency contacts keep one Name field.

- **AT-17 Imported.** No form. The app reads the PDF and keeps what it says, never the file. A report whose layout can't be read exactly is refused whole and nothing is saved. Every imported result is saved by `lib/assessments/save-imported-result.ts`. Each tool adds only its reader and its entry in `lib/assessments/result-summaries.ts`. Criteria are counted as “6 of 9 met, needs 5”, always through `criteriaCountWords`.

| # | Part | |
| --- | --- | --- |
| 1 | Header (AT-3) | Back arrow, nickname |
| 2 | Details card (AT-4) | Client name, the date completed elsewhere (not the upload date) |
| 3 | Upload | The PDF report; the app reads it in (Now) |
| 4 | Results page (AT-23) | Shared results page |

  Never offered in Add assessment (AS-7) and never sent to clients.

### 15D. Submitting

- **AT-18 Questionnaire, client.**
  - Nothing is saved before Submit, and nothing is kept on the device (PV-4).
  - Submit with a required question unanswered: nothing is sent; the missed questions show their errors (AT-24).
  - Submit with everything required answered: the button reads "Submitting…" and can't be tapped again (Now); the answers are sent once; the link is used up (CP-5); the thank-you page opens.
- **AT-19 Questionnaire and Practitioner assessment, practitioner.**
  - Submit: as AT-18, then the new result's results page opens.
  - Cancel, or any way of leaving (back arrow, menu, browser back) with something answered or the date changed: asks "Discard your answers?" (PN-5). With nothing changed: leaves without asking.
  - A Practitioner assessment has one Submit for the whole form, never one per section.
- **AT-20 Client form.** As AT-18. On a form split into pages, Next checks only that page's required questions and won't move on until they're answered; Back never checks and never loses answers.
- **AT-21 Background interview (the exception).** One Confirm per section. Confirm is never blocked: unanswered questions and differences become warnings, and Confirm asks "Confirm with N warning(s)?" (FM-11). Rules in section 12 (IV).

### 15E. After submitting, editing and errors

- **AT-22 After Submit.** Clients: the one shared thank-you page (CP-5), which never names the practitioner. Practitioners: the new result's results page (AT-23), whose back arrow goes to the client's Assessments.
- **AT-23 Results page.** The shared results view for every template (AS-1, AS-3): header with the nickname and, under it, the formal name, and Edit beside the title in the small corner look (PG-7); the details card (DP-6), which on results pages adds "Completed by client" or "Completed by practitioner" (Imported: the tool decides, a self-report by the client and an interview such as the NetSCID-5 by the practitioner) to the facts line; the session note it is attached to, if any, on one line under that card; the Summary card (PG-4), using the same detail lines (DP-1), left out when there is nothing to summarise; the Instructions card, on a questionnaire (AT-28); then every shown question with its full reference (AT-11) and answer, in form order, as detail lines with the wider question column (DP-7). An optional question left blank shows "Not answered". Assessment results always follow the results template: question on the left, answer on the right, one line for each answer field. Several fields are never joined into one answer. A person or history list with entries is a question line of its own, with its reference and nothing on the right; each entry has a small heading from the form's noun and number (or the preset title), indented one level, and no heading when there is only one entry; under it, one line for each field the form asks for, in the form's order, using the form's own labels, indented like follow-up questions. A blank field says "Not answered". A field the form did not show for that entry is left out. Fields and headings have no reference numbers. A list with no entries keeps "Not answered" on the right. Lists of short answers and ticked choices stay on the right (DP-5). Retired questions with an answer follow the same rule and keep "(no longer asked)". Questions under the same subheading are a `CardGroup` with that title (PG-4). An entry's heading in a list stays a line of its own, in ordinary black medium text. A result with one section is a plain card titled "Answers" that doesn't fold. A result with several has folding cards. Background sections and long imported lists start closed.

| Result | Summary lines |
| --- | --- |
| Scored questionnaires | Total score, Severity; Functional impairment for PHQ-9 and GAD-7 |
| PSF | Positive feedback, Negative feedback, each out of 10 |
| DASS-21 | Depression, Anxiety, Stress, each out of 42 |
| Level 1 Cross-Cutting | One line for each domain, in form order, out of 4 |
| ASRS Part A | Answers in the screening range, out of 6; Screen |
| Specific Disorder Selector | Four areas out of 4; the chosen specific phobia in words |
| Substance Use Level 2 | Substances used in the last 2 weeks, out of 10 |
| PCL-5 | Total score, Severity, and the group "DSM-5 criteria" |
| PID-5-FBF | The groups "Domains" and "Personality composites"; the facets are a folding card |
| SAGE-SR Core | Alerts as chips, High concern, Medium concern, Completion, and a note on the codes |
| SAGE-SR Personality | Meets, and Below, the DSM-5-TR threshold, and a note |
| ASQ, LRAMP, MSE, Stressors | Their own lines (AS-2, AS-8) |
| Behavioural targets, ASRS Part B, intake, Background self-report, SAGE-SR Background | No Summary card |

- **AT-24 Missing required answers.** Each missed question gets a red outline and "Please answer this question." under it, drawn by `FieldError` (FM-4, MS-1). The page scrolls to the first one and moves focus to it. A red line above the Submit button, drawn by `ButtonRow`, also says how many need an answer ("2 questions need an answer."), so the reason is visible where the button was tapped. The errors clear as each question is answered. A question can have its own message for a missing answer (Agreement: 'Tick the box to accept the agreement.'). A form with one question shows no count line.
- **AT-25 Editing an earlier result** (practitioner). Only results the practitioner completed can be edited. A client's answers are kept as the client gave them and are never changed by the practitioner: a client-completed result has no Edit. Editing opens the same form with the saved answers filled in and the details card showing the result's date. Submit updates that result (never a new one) and returns to its results page. Cancel follows AT-19.

### 15F. Edge cases

- **AT-28 Instructions on a result.** The template decides, never the assessment. A questionnaire's result shows its instructions in a card of their own titled "Instructions", after Summary and straight above the answers, in the same words as the form. A practitioner assessment, a client form and an imported result never show the card. `resultInstructionsOf` in `lib/assessments/assessment-names.ts` holds the rule; the page only draws `ResultInstructions`. The time frame belongs in the instructions, not repeated in each question. The SCI keeps its own wording.
- **AT-26 Edge cases.** What happens in situations the templates don't show:

| Situation | What happens | Status |
| --- | --- | --- |
| No instructions | The instructions part is left out, on the form and on the result. Only ASQ, until its wording is settled (Known gaps) | Agreed |
| Only one section | No chips and no section card (FM-15) | Now |
| An answer that opened sub-questions is changed | The sub-questions disappear and their answers aren't saved | Now |
| Submit tapped twice | The button reads "Submitting…" and is disabled; one result only | Now (client); agreed (practitioner) |
| Sending fails (no connection, server error) | Nothing is lost while the page is open. A red line above Submit: "Your answers weren't sent. Check your connection and try again." | Agreed |
| Client closes or reloads the page before Submit, with something answered | The browser's own "Leave page?" warning; answers are lost if they leave, because nothing is stored on the device (PV-4) | Agreed |
| Client link already used, expired or wrong | The page "This link is no longer valid. Please contact the practice if you need a new link." | Now; second sentence agreed |
| Practitioner signed out mid-form (session ended) | Submit fails and shows "You've been signed out. Sign in again; your answers weren't saved." | Agreed |
| Pre-filled answers | Amber "Pre-filled" tag until confirmed (FM-3) | Now |
| Date changed to an earlier day | The result is listed and compared by that date (AS-5, AS-8) | Agreed |
| Very long question or answer text | Wraps onto more lines; never cut off | Agreed |
| Very long questionnaire (e.g. PID-5-FBF, 100 questions) | Still one page; numbers keep the place | Agreed |
| Phone rotated or window resized mid-form | Layout follows the new width (BT-8); answers are kept | Agreed |
| Practitioner opens a result the client completed | Read only: no Edit (AT-25) | Agreed |

### 15G. Accessibility

- **AT-27 Accessibility** (WCAG 2.2 AA).
  - Each question is one group with its number and text as the group's label, so screen readers read "3. Trouble relaxing, required" before the answers.
  - Required questions are announced as required, not only shown with a red *.
  - Each error message is linked to its question and read out; focus moves to the first missed question (AT-24).
  - Colour is never the only signal: chips also carry a count or a label (CP-10), and errors also carry text.
  - Touch targets are at least 44 × 44 px (PH-1); the form works at 200% text zoom and in both orientations.
  - Keyboard order follows reading order; every part, including chips and the details card, can be reached and used by keyboard.

## 16. Fields (FD)

Every field is built from one shared component per kind in `components/shared/fields/` (dates in `components/shared/date-fields/`). Changing the component changes that field everywhere.

**Templates approved (Ben, 22 Dec 2026).** Every field uses its one template. Dates wait for their own round.

- **FD-1 Anatomy.** Label above (14 px, medium) → the control → at most one help line under it (13 px, grey) → an error line in red, which replaces the help line. A red * is shown only where it was already shown. Optional fields show nothing.
- **FD-2 One component per kind,** from `components/shared/fields/`: `TextField` (bordered box, 44 px), `LongTextField` (the same box, at least 96 px tall), `NumberField` (the text box, with a number keypad), `SelectField` (the same box with an arrow; "Select…" when nothing is chosen), `SingleChoiceField` (full-width rows with a radio circle, or a dropdown when FD-5 says so), `MultiChoiceField` and `TickField` (the same rows with a square tick box), `SearchField` (the text box with a placeholder), `FileField` (bordered box, 44 px, Choose file and the file name), `LockedField` (the text box with a light grey fill and readable dark grey text), `ListField` (text boxes with `RemoveEntry` beside each, and "+ Add another" underneath), plus the date tools (DT-8). Every look comes from `lib/ui/field-look.ts`. No hand-built fields. No component has a setting for a second look. Shared fields take no layout classes from a page.
- **FD-3 Size.** Full width, 44 px tall, 16 px text below 1024 px and 14 px from there up, 8 px corner. The height, border, corners, padding and text size live only in `lib/ui/field-look.ts`.
- **FD-4 Single choice:** full-width rows, one per line, each with a radio circle. The selected row has a dark border and a light fill. One look everywhere. `AnswerRow` draws the row. The circle sits in a place one line high and is level with the middle of the first line of the words. On one line, both are in the middle of the row.
- **FD-5 Rows or dropdown.** What the list is decides, never how many choices it has. Answering a question (a fixed set of answers): always rows, however many choices. A client, a professional or an organisation: always the one picker (FD-16). A short list that belongs to one client, or that the practice sets up (claim, funding approval, family member, appointment type, template): a dropdown. Nothing switches between the two automatically.
- **FD-6 Multiple choice:** the same rows with square ticks. A single tick is one tick row. The words sit beside the box, once. A row may have a grey line under its words (`hint`). `AnswerRow` draws the row, the tick and the words. The tick is level with the middle of the first line of the words. Chosen, error and disabled look the same as a single-choice row.
- **FD-7 Dropdowns:** one shared dropdown part, `Dropdown` in `components/shared/fields/dropdown.tsx`, draws the native select with `appearance-none` and one arrow. `SelectField`, Time, Year, Month, Day and the tree dropdown all use it. Pages use `SelectField`. `Dropdown` works out empty words itself, for a controlled and an uncontrolled select, including after a change and after a form reset. Empty words are the same grey. A dropdown where "" is a real answer, such as "Not asked" on the trees, may show grey too. `SelectField` keeps an empty "Select…" first. An unanswered dropdown always shows Select…, required or not. The dropdown is 44 px high on iPhone too, with its own arrow. The look comes from `lib/ui/field-look.ts`. The base look does not set fill, border colour, text colour, padding, height or appearance. Each look gets its fill and its border colour from one place.
- **FD-8 No "Not recorded" choice.** Empty means not recorded, and pages show grey italic "Not recorded" (TX-3). An option like "I'd rather talk about it in person" or "Prefer not to say" is an ordinary choice, always last. When a field is not required, tapping the selected row again clears it. This works the same inside a form with a Save button.
- **FD-9 Grey fill means locked,** and nothing else. The locked look lives in `lib/ui/field-look.ts`. The base does not set a fill, so the locked fill is the one that shows. An error border replaces the ordinary border colour. Filled in for you uses the Pre-filled tag (FM-3, CP-11). Selected uses the dark border.
- **FD-10 Layout.** One field per line. Side by side only for parts of one value, each part at least 100 px wide at 375 px. A button that goes with a field is passed to the field as its action, which puts it on its own line underneath. Pages never set a field's width or place a button beside it. The exception is `RemoveEntry` beside a one-line list entry, and under a longer entry at the right.
- **FD-11 Errors.** A red outline on the control (the question card on assessment forms) and one red line under it. Save or Submit scrolls to the first one.
- **FD-12 Placeholders** are examples, never labels.
- **FD-13 Not fields:** the calendar view switch, status menus and the interview's Yes / No confirm buttons (FM-9) follow their own rules.
- **FD-15 A box you type in fills its card.** Every field look has the full width, so words never wrap early.
- **FD-16 Choosing a client, a professional or an organisation.** One field, `RecordPicker`, everywhere. The box says who is chosen, with a line under the name, or "Choose a client", "Choose a professional" or "Choose an organisation" in grey. Tapping it opens the choosing step (PN-2), where someone new can be added too. Choosing returns to the form with everything typed still there. When the field isn't required, Clear sits under the box. A required empty one refuses the save, with "Choose a client." under it. When it can't be changed it is a locked field (FD-9). No dropdown, row list or separate add button chooses one. The names are asked for only when the list opens, never sent with the page (PV-1). A client's pages hold only the professionals that client's record names. The guard `lib/ui/record-picker-guard.selftest.ts` has no page exceptions. Link on a client's answer (FM-10) opens the same choosing step, closest matches first.
- **FD-14 Typing in a document.** When a report letter is edited, the practitioner types straight into the letter, with no box around the paragraph. The shared part is `DocumentTextField` in `components/shared/fields/`. It takes no look, style or size from the page. The kind of paragraph is ordinary, alert, note or attention, and each keeps the look it already had. It has an accessible name from the heading of the part being edited; that name is not shown. It is used only inside a report document.

## 17. Details (DP)

Saved information is shown with one shared component per kind, in `components/shared/details/`. Changing the component changes that look everywhere. A page never sets the look, width or layout of these parts (GU-10).

- **DP-1 Detail line.** Every label-and-value pair on a details page, details card, side panel or dialog uses `DetailList` and `DetailLine`. The label sits on the left (14 px, muted grey, up to 40% wide) and the value on the right (14 px, medium), with a thin line between rows. The same on phones and computers: one column, never two side by side. A line with only a label or only a value spans the full width. A control or status label sits in the value side unchanged. An action goes on its own line underneath. Buttons and "do something" links are always actions, never values. One detail per line: a value holds one thing — words, one link, one tappable value, one list, or one status badge or status menu. Two facts are two lines. A page never arranges things inside a value.
- **DP-2 Nothing recorded.** `EmptyValue` is muted grey italic. `DetailLine` draws it by itself for an empty value, so a page never decides. One detail says "Not recorded". A list says "None recorded". Words that say something real stay, such as "No medication", "No limit", "Reminder not yet sent", "Not answered", "Not asked" and "Online".
- **DP-3 Value you can tap.** `ValueLink` goes to another page: blue (BT-5). `ValueButton` opens the form to change the value: black, with a thin grey underline (BT-6). The text lines up with its label, and the tap area is at least 44 px without making the row taller. Both work with a finger, a mouse and a keyboard.
- **DP-4 Long text.** Notes, comments, diagnosis, descriptions and message text use `LongTextValue`: a line of the same list, in its own place in the order. The label sits above, then all the text at full width (14 px, normal weight), with line breaks kept. Its label is left out only when the card's title already says it. No box and no scrolling inside the page. A short single value stays a detail line.
- **DP-5 Several answers.** A list of answers uses `AnswerList`, in the value side of the detail line. One answer is plain text, with no bullet and no indent. Two or more answers have a bullet each. No page chooses.
- **DP-6 Person or contact.** People, emergency contacts, treating professionals, connected people, and crisis plan contacts use `RecordCard`, always in a list (`RecordCardList` or `RecordList`): a bordered card with the name in bold, key facts on one muted line joined with " · ", and an arrow when it opens something. What the person is to the client sits above the name: one line, 12 px, muted grey, sentence case. Empty facts are left out. If nothing opens today, the card is not tappable and has no arrow. A record list card shows the item's own status beside the name, drawn by `NameWithStatus`, and a second status on its own line with its label. A role line stays above both the name and the chip. A professional's organisations show their details as detail lines under the organisation's name. Groups of cards use `RecordCardList`. Groups inside one card use `DetailStack`. Emergency contacts use `EmergencyContacts` in `components/emergency-contacts/emergency-contacts.tsx`. Record cards are for saved people, never for assessment answers. One person alone on a page, such as the assessment details card, is a `SectionCard` holding `RecordSummary`, never a small record card. A card or client line never sits inside a list with dividing lines.
- **DP-7 Results question column.** Assessment results use `DetailLine`. Because questions are long, the results view sets `wideLabel` on `DetailList`, which makes the question column wider. That is the only width exception. References, indents and folding stay. Assessment results always follow the results template: question on the left, answer on the right, one line for each answer field. Several fields are never joined into one answer. A person or history list with entries is a question line of its own, with its reference and nothing on the right; each entry has a small heading from the form's noun and number (or the preset title), indented one level, and no heading when there is only one entry; under it, one line for each field the form asks for, in the form's order, using the form's own labels, indented like follow-up questions. A blank field says "Not answered". A field the form did not show for that entry is left out. Fields and headings have no reference numbers. A list with no entries keeps "Not answered" on the right. Lists of short answers and ticked choices stay on the right (DP-5). Retired questions with an answer follow the same rule and keep "(no longer asked)".
- **DP-8 Score tables.** Scores in a document (a session note or a report) are `ScoreTable` on screen and `pdf.table` in the PDF (DP-9), which calls `drawScoreTable`. A PDF's other tables, such as emergency contacts, use the same one. Both draw the same data from `lib/score-table/`, so the words, columns and rows can't differ. A table takes words, never a look. Long words wrap. In a PDF the headings repeat on a new page. A table with nothing in it says so in one grey line. On an ordinary page, a list of results is a `RecordList` (LS-1). Not covered here: page headers, Edit buttons, section cards and folding (PG-4, PG-9), status label colours, the trees' own lines, dates, and the report, plan and session note documents with their PDFs and emails. Record lists use `RecordList` (LS-1). Dashes inside tables stay until a later round.
- **DP-9 One frame for every PDF.** `makePdf` in `lib/pdf/pdf-document.ts` draws every PDF: the agreement, session notes, crisis plans, treatment plans, reports and SAGE-SR reports. A document gives it words and never a look, and never sees the page itself.
  - **The page** is A4. The title is 13 point bold, headings 10 bold, subheadings 10 plain grey, text 10, tables 9 and the footer 8. Only the title and headings are bold, with the numbers and names in a letter: the words come first, not the headings.
  - **The typeface** is Arimo, kept in `lib/pdf/fonts`. It has the letters of most languages written in Latin, Greek and Cyrillic script, and signs such as ≥ and →. Ticks, crosses, arrows and pasted bullets print as signs it has, such as √ and ×. Anything else prints as "[not shown]", never as an empty box or a question mark, which could be read as part of the note.
  - **Two tops.** A record starts with the practice's name. A letter starts with the recipient, the practice's address and the date. Under both come the title, the client, then facts about the document, as label and value.
  - **The footer** is on every page: the title, the client's name and "Page 1 of 2". When they don't fit on one line, the title is cut short first.
  - **Parts:** heading, subheading, text, detail, list, numbered line, two lists side by side, table, notice, warning and signature. A new part is added to the frame first.
  - **Page breaks.** A heading stays with what follows it. A list item, a table row, a signature and a short table stay whole when a page can hold them; a longer table repeats its headings. No document starts a new page itself.
  - **Nothing recorded** is said as in DP-2, with the same words (`lib/ui/empty-words.ts`). Tables keep their dashes for now.
  - **Signature:** the practitioner's saved picture, or a line to sign on, over their name. A picture that is damaged, or of a kind PDFs can't draw, leaves the line.
  - **Typed words** are cleaned once, in the frame: line breaks from a form, tabs and hidden marks never print as odd characters.
  - A PDF already saved isn't made again when the frame changes.
- **DP-10 After finalising.** Finalising leads to the document's own page, which opens the finalised PDF in the preview, once. The preview that was open does nothing afterwards, because finalising can change the page it is on. Reloading doesn't repeat it. The edit page of an older version opens that version to read, never a 404.
- **DP-11 One process for documents.** Crisis plans, treatment plans, reports, SAGE-SR reports, session notes and agreements all work the same way, from `lib/documents/`.
  - **Three places.** The edit page is for writing and saves a draft; it says nothing about PDFs. The document's page is for reading, with Edit and Preview PDF in the first card's corner. The preview is the only place to Finalise, Send or Download. A session note and a SAGE-SR report are written on the page they're read on. Their foot has Save draft while something isn't saved, then Preview PDF.
  - **Only Save changes a finalised document.** A draft written where it's read saves itself (DP-14). Opening Edit, looking at the preview and Cancel never save or start anything. The first save on a finalised document starts its draft (`saveIntoDraft`). Cancel leaves it exactly as it was.
  - **Status.** Draft (yellow). Update needed (yellow): finalised and still in use, but something it shows has changed elsewhere, with a line saying what. Finalised (green). Replaced (grey). A finalised version never turns back into a draft.
  - **Saving an edit** of a finalised document always starts a draft. There is one draft at a time. If it was saved in another tab or on another device since it was opened, the older words are refused, never saved over the newer ones. The finalised version stays in use until the draft is finalised.
  - **Finalising** freezes what the document shows and stores its PDF, once. Only what the preview showed can be finalised: if the draft, or anything it shows, has changed since, the preview says so and draws it again. Without a PDF, nothing is finalised. A draft nobody could see in the preview can't be finalised.
  - **The stored PDF** is the only one that is shown, downloaded or sent. It is never made again or written over. A finalised document from before this rule gets its PDF the first time it's needed.
  - **A draft** can be previewed, marked "Draft, not finalised". It is never stored, sent or downloaded.
  - **Previous versions** are folded closed at the bottom of the page: when each was finalised, who it was sent to, and when it was replaced. For an agreement they are "Previous agreements"; it has no draft and no Edit.
  - **Update needed** is said of a crisis plan (contacts), a treatment plan (medication supervision, crisis plan), a session note (results) and a progress report (results for its sessions). Other letters and SAGE-SR reports show nothing that can change on its own.
  - **Late results** go to the draft, or to the version in use. An older version takes none. A session note's results stay with the finalised version until its correction is finalised; the draft shows them too.
  - **Nothing is deleted.** No page, job or script deletes a document or its PDF, including after seven years. Every kind of draft can be deleted, and is then hidden.
  - **Writing.** Only the files listed in the guard write to a document's table. Words are saved only while the document is a draft, asked in the same step as the save.
  - **Deleting a draft** says **Delete draft**. Its question says which version stays in use, or that none has been finalised. Afterwards the version in use opens, or the client's list when there is none. `deleteDraft` in `lib/delete/delete-draft.ts` does this for every kind.
  - A new kind of document is added to `kinds.ts` and `rules.ts`, and given its words and sections (DP-13), never a process of its own.
- **DP-12 Starting a document creates nothing.** "+ Add session note" opens a blank note. The first words that are saved create it, or saving an assessment that was started from it. Leaving before that leaves no note behind. Opening it is still recorded (PV-6), because results from before the session show on it. The note's id is chosen when the page opens, so a save that is tried again never makes a second one. An appointment has one session note: starting another opens the one it has.
- **DP-13 One source for what a document says.** Each kind of document has one file with its headings, labels and empty words, and one function that lists its sections. The page and the PDF both draw that list, and the form takes its headings from the same words. So a heading, an order or a section can't differ between them.
  - The guard fails any heading typed in a document's form, page or PDF, new ones too. Cards round a document that aren't part of what it says, such as Status, are named in the guard.
  - Change a document's words or sections there, never on its page, its form or in its PDF. `DocumentSections` draws them on a page and `drawSections` in a PDF. A report keeps the look of a letter on its page, from the same words.
  - A session note's page has links and buttons its PDF can't have, so it draws its own cards, with the same words. The PDF leaves out an MSE, LRAMP, PHQ-9 or GAD-7 that wasn't done; the page says "Not completed this session".
  - The LRAMP's summary prints in the session note's PDF. Notes on a suicide attempt print in the treatment plan's PDF, and the field says so.
  - A report's letter is only ever what was saved. A new acknowledgement shows the letter that saving will start; it's written after that, in the letter itself.
- **DP-14 Writing on the page.** For a document written on the page it's read on: a session note and a SAGE-SR report (`useDraftWords` and `DraftWordsRow` in `components/shared/document/draft-words.tsx`).
  - **A draft saves itself,** two seconds after the last letter, at least every 15 seconds while typing goes on, and when the phone is locked or another app is opened. It says "Saving…", then "Saved 2:14 pm". Its buttons are Close and Preview PDF, and Preview PDF waits for the save.
  - **A finalised version never saves itself.** Edit, then Save draft, starts the next one. Cancel leaves it as it was.
  - **A new note** is created by its first saved words, and stays on its page, so saving never interrupts typing. An empty one creates nothing (DP-12).
  - **If it can't be saved,** a red line says so and Save draft is the button. No answer is tried again every 10 seconds. A refusal, such as words changed somewhere else, isn't repeated by itself.
  - **Leaving** saves first, and asks only if that fails (FM-17).
  - **The box** grows with its words and never scrolls inside itself. Its buttons are straight under it. A SAGE-SR report's writing comes first on its page.
  - **A session note is one column in six sections,** the same on every screen, never side by side (Ben, 31 Dec): **Mood** (PHQ-9, GAD-7), **Treatment plan** (BTP with its targets in one card, LS-11; ASSIST; the plan), **Risk** (ASQ, LRAMP, crisis plan), **Mental status** (MSE, then + Add assessment), **Practitioner notes** (the box and its buttons, Background and history, last session's note) and **Details** (this appointment with its fee and funding in one card, and the next appointment). The pre-session questionnaires' one line is above them all. Older versions and Delete are at the bottom.
  - **Any other questionnaire done for the session** has a row only when it was done: the DASS-21 and ASRM under Mood, the rest under Treatment plan. Session feedback (PSF) isn't shown.
  - **It uses the layouts there already are.** Each section is a card with the shared list (LS-1), showing this session's results only. Each appointment in Details is one card (`AppointmentSummary`), whose arrow opens the appointment in the side panel (PN-2). Earlier results are on the client's Assessments page.
  - **Yellow lines** at the top of Risk: the PHQ-9's question on thoughts of death or self-harm when it wasn't "Not at all", and a positive ASQ with no LRAMP.
  - **New information about the client goes in their Background,** not only in the note. Background and history opens the Background page's own content in a side panel over the note (`backgroundPanelHref`, PN-9). A change saves there straight away. It is fetched, and recorded as read, only when it's opened.
  - **Last session's note:** its words are fetched, and recorded as read, only when it's opened.

## 18. Messages (MS)

Every message a person sees is one of seven kinds, drawn by one shared part. The look lives in `lib/ui/message-look.ts`. The wording lives in `lib/ui/message-words.ts`. A page never writes its own look or its own sentence. Colours come from `statusColours`. No part takes a `className`.

- **MS-1 Fix this answer.** `FieldError`, drawn by `Field`, the date fields, and the assessment question panels. A red outline on the field or question, and one red line under it, which replaces the hint. The line uses `statusColours.problem.line`, the same red as the outline. Announced as it appears. Message lines stay off the printed page.
- **MS-2 It didn't work.** `ActionError`, drawn by `ButtonRow` or `ActionWithMessage`. A form gives its error to its `ButtonRow` or `SaveRow`. `SidePanel` provides the error, and the `ButtonRow` in its footer reads it. `SidePanelFooter`, `RecordPanel`, the send panel and `ConfirmDialog` pass the error to that row. One red line directly above the buttons, 12 px above the row. A control that is not in a row uses `ActionWithMessage`. Beside an ordinary control, the message goes directly under it. From a card corner, it is the first line in the card's body, full width. From a page header, it is a full-width line directly under the header, before the first card. Callers do not choose. The control never moves or changes size when a message shows. A preview that didn't load shows the error where the preview would be. A pop-up, panel or full-size view shows its own messages, even when it was opened from a card corner: `LayerBoundary` sees to it. `ActionWithMessage` may take `next`: one blue link under the message, offering another way forward (BT-5). The line uses `statusColours.problem.line`. Every message breaks a long word before it runs out. Several actions show one error, the latest. Announced as it appears. An error clears when the person presses again, and no old error shows while the action is running. If saving closes the form, there is no message. A refused save says why, beside Save. Spaces in a first name or last name use the same words as Personal details. Message lines stay off the printed page.
- **MS-3 Worth checking.** `Notice tone="attention"`. A yellow box at the top of what it is about. Optional heading and list. Never blocks. Off the printed page.
- **MS-4 Important to know.** `Notice tone="problem"`. The same box in red, with dark text. Used only for a client who has opted out. A new use goes to Ben first. Off the printed page.
- **MS-5 Done, or working on it.** `StatusLine`. One small grey line where the person pressed, or in the card body or under the page header when the control is there (MS-2). A finished save says "Saved." Announced politely. Never replaces an error. Off the printed page. Every message breaks a long word before it runs out.
- **MS-6 Nothing here yet.** `EmptyLine`. One grey line. `RecordList` and `DetailList` draw it. The wording comes from `emptyList`. Not announced. Empty lines stay on the printed page.
- **MS-7 Done, and nothing left to do.** `DoneBanner`, shown with `showDone`. A slim green banner across the top, in the gap between the header and the back arrow, over whatever page you're on. It goes after 6 seconds, or with ×, and stays while the page under it changes. It waits while a mouse or the keyboard is on it. Used when a panel closes because its work is finished, so nobody has to close a confirmation. Never for a failure: the panel stays open with its error (MS-2). It must also be recorded somewhere, because a banner can be missed. Today it says one thing, "Email sent to …", from the send panel itself (PN-7), and the email is listed in Communications. A new use goes to Ben first. Announced politely. Off the printed page.

## Appendix A: Known gaps

This is where the system doesn't match the guide yet. Add a row when a gap is found; delete it when fixed, and note the fix in the Change log. Last checked 28 Nov 2026 against `main` (`618765a`).

**Under ongoing review:** NV (section 13, Navigation). It's checked in every round's review and by the monthly health audit. Any back arrow that lands somewhere unexpected becomes a new parent-memory selftest.

| Rule | Area | Gap | Planned fix |
| --- | --- | --- | --- |
| FM-17 | `SaveForm` | A form that saves and stays on its page would still count as unsaved. No form does that today | Start again from what was saved, when one is built |
| AS-11 | PID-5-FBF | The stored "elevated" mark on personality composites isn't shown: its cut-offs look like they were published for facet averages, but are compared with raw sums | Ben to check the paper; then correct the scoring and show it |
| PG-1 | Page headers | Assessment new / edit pages keep the assessment header | Left as the assessment exception |
| AS-6 | Background self-report | Its 42 element keys have no prefix (`sex`, `partner`, `employer`) | Rename to `bsr_` keys in a clean-up round |
| NV-2 | Treatment plan, crisis plan | Documents with no client list above them; default parent is the client for now | To decide with Ben: a versions list, or allow one-current-record pages under an entity |
| NV-2 | Funding approvals | Hang off a Claim (`details:record`), not a client list; default parent is the claim for now | To decide with Ben: treat Claim as an entity, or allow a record to own records |
| NV-1 | Professionals, organisations | `details:entity` with no client lists, unlike Client | To decide with Ben (e.g. clients referred) |
| NV-7 | Background interview | Has its own LRAMP button, but the interview is one assessment in a battery | Battery page, or the Add assessment panel (AS-7), to decide with Ben |
| PV-5 | Retention | No retention period set; unfinished answers on expired client links are not cleared | Ben to set the policy. Documents are never cleared (DP-11) |
| DP-11 | Update needed, older documents | A document that already had a PDF before DOC.1 has no record of what it was made from, so it never says Update needed | Finalise a new version |
| DP-13 | Reports | `clinical_summary_text` and `recommendations_text` are no longer written or read. The columns are still in the database | Drop them in a later migration |
| DP-13 | Reports | Test reports from before letters show no letter on their page. A finalised one's stored PDF still has its old words. One without a letter can't be finalised until it's opened and saved | Clear the test data before go-live |
| DP-11 | Export session notes | It opens each note's own download from the client menu, outside the preview | Review Export, to cover more kinds of document |
| DP-9 | Signature pictures | The upload accepts WebP and a few unusual PNGs, which a PDF can't draw, so the PDF has a line instead | Turn every picture into a plain PNG on upload |
| DP-9 | Letters in PDFs | Chinese, Arabic and other scripts outside Latin, Greek and Cyrillic, and emoji, print as "[not shown]" | Add a typeface for a script when a client needs it |
| PN-7 | Own templates with a button | A practice's own template can have a button, but there is no link to put behind it, so the client sees "{questionnaire_link}" | Stop that send, or take the button away from own templates |
| PV-2 | Report email subject | The default subject holds the client's full name | Ben to decide what a referrer needs to see |
| PV-6 | Audit log | It is recorded, but no page shows it yet | Build a page to read it, with an index on the table |
| PV-6 | Intake entries in the audit log | They keep the old value an intake replaced, including personal details and the medication answer | Ben to decide: keep, or record only which detail changed |
| AT-5 | ASQ, ASSIST | ASQ has no instructions; ASSIST has the PHQ-9 wording | Ben to settle the wording; then a data change, and take ASQ out of the test's list |
| PV-7 | Third-party services | Where Vercel and Resend store and process data, and their agreements, not yet checked | Check before real client data |
| PV-8 | Repo | The repo is public | Make it private before real client data (with the other pre-real-data steps) |
| FM-11 | Other forms (MSE, LRAMP, scored questionnaires, client forms) | Not yet on the one confirmation process | When each is next worked on |
| FM-12 | Medication | Medication is recorded only as 'currently taking medication' and the one prescribing doctor (`client_backgrounds.medication_json`). The structure for specific medications (history medication entries with a prescriber) is kept but not used. | An option for future consideration: list specific medications (with Ben) |
| — | Main reason for attending | Stored in the old stressors record; no longer shown on the Background page | Move to the intake assessment (with Ben) |
| PV-9 | Client privacy notice | The client forms' privacy box (from BR.6) isn't part of the templates; its wording isn't agreed, so client forms don't currently meet PV-9 | Agree the wording with Ben (possibly as the intake's collection notice), then revisit PV-9 |
| PV-11 | Hosting | Vercel Hobby allows one rate-limit rule and doesn't permit commercial use | Upgrade to Pro before real client data; then split the page and submit limits |
| PG-9 | Report methodology note | `AssessmentSummaryMethodologyNote` folds on a document page. Waiting for Ben | Ben to decide |
| CP-12 | Agreement | Version 1 is an unchecked draft with two details to confirm and an APS Charter that isn't attached | Legal check, then version 2, before real client data |
## Appendix B: Change log

One row per change to the guide, newest first. Retired rules are recorded here and never reused.

| Date | Rules | Change | Agreed in |
| --- | --- | --- | --- |
| 2 Jan 2027 | PG-13, PG-14, IV-10, FM-12, DT-6, PG-9, CP-12 | Client details is the front page, with contact and admin edited there. Background is three parts. Contact details and Ethnicity and religion are separate forms. The Edit client page is retired | CD.1 |
| 1 Jan 2027 | PG-12, PG-11 | One communications history: sent and received together, for the practice and on each client's page. Notifications are its new ones, with See all | CM.1 |
| 1 Jan 2027 | CP-13, CP-14, PG-11 | The Onboarding card; the agreement comes before the session note, with Send to client, Open here and Start without the agreement; Notifications on Home (migration 0120) | IN.4c |
| 1 Jan 2027 | TX-5, LS-8 | Every title has capitals, on screen and in PDFs, written by one function. Everything else stays in sentence case. Replaces sentence case for headings | TT.1 |
| 1 Jan 2027 | PN-2, DT-6, DP-6 | Closing a form in a panel goes one step back, to where it was opened from. The page under a panel never moves. Treating professionals has one name and one card, and a tap opens that person's form; emergency contacts are the same. The list panels between are retired | TP.1 |
| 1 Jan 2027 | AS-7, AS-10, AT-14 | A BTP can be completed on screen: Start now beside Send to client. The PSF is completed only by the client | SN.1 |
| 1 Jan 2027 | PN-9, DT-1, LS-11 | What a side panel shows is worked out from the page underneath: over a document, nothing leads away from it. The appointment's heading belongs to its page. Background opens from its address. A date with a time is always written with a comma, by one function | SN.1 |
| 31 Dec 2026 | DP-14, DP-11, DP-12, AS-7, LS-9, LS-10, LS-11, FM-17 | The session note: one column in six sections, one line for the pre-session questionnaires, Background and history in a side panel, drafts save themselves. What is sent from a note is linked to its session. An appointment shows the fee on its own day, not today's. A list draws a table only when it has room. A result with several scores is one card on the note and one line in lists; a BTP no longer shows a score of 0. The separate MSE, LRAMP, Mood, Risk and Status cards and the Resend questionnaire button are retired | SN.1 |
| 31 Dec 2026 | MS-7, PN-7 | A sent email is confirmed by a banner that goes away by itself, everywhere the app sends one from a panel | AP.1 |
| 31 Dec 2026 | AS-7, LS-9, FD-6, IV-10, PN-1, 13B | Every assessment is added in one side panel: choose what, then start it or send it. The menu under + Add assessment and the Start assessment page are retired. Results with several scores show them in lists | AP.1 |
| 31 Dec 2026 | LS-7 | A filter made from the records is a dropdown; only a fixed set is buttons | SW.1 phone test |
| 30 Dec 2026 | LS-7, LS-8, TX-7, TX-8, PG-10, PV-13, DP-2 | One search, filter row and Show more for long lists; one menu; two small headings; "Dr Robin Sample" everywhere; pages for not found, failed and loading; every id from a form checked; an empty detail says "Not recorded" by itself | SW.1 |
| 30 Dec 2026 | PN-1, PN-2, NV-1, NV-2, NV-3, NV-4, NV-5, 13B, GU-9 | Every New and Edit form that isn't longer writing opens in the side panel, from one list of record types. An edit closes when it's saved; a new record shows its details. The `form` page type and its pages are retired; their old addresses open the panel | PN.5 |
| 30 Dec 2026 | FD-16, FD-5, PN-2, FM-10, GU-9 | One picker for every client, professional and organisation. Adding someone while choosing chooses them as soon as it's saved. Dropdowns of whole-practice lists, and the add buttons beside them, are retired | PK.1 |
| 30 Dec 2026 | DP-13, DP-11, PN-8, CP-12, TX-5, PH-3 | One source for what each document says, used by its form, page and PDF. One request sends every document. The agreement's PDF is in the shared store. The old report format, the session note's hidden print copy and four send routes are retired | DOC.2 |
| 30 Dec 2026 | BT-1, BT-3, BT-5, BT-7, BT-8, BT-10, BT-12, BT-13, BT-14, TX-5, FM-8, FM-17, DP-11, DP-12, 13B | Two buttons sit side by side on a phone, main on the right; two at most, plus Remove; adding is always dashed; sentence case is checked; one part asks before unsaved work is lost; Add session note creates nothing until it's saved; Delete draft. The ☰ beside buttons is retired; no floating buttons on a page, only in a panel or the full-size view | BT.2 |
| 29 Dec 2026 | DP-11, DP-10, PG-7, PG-8, BT-9, BT-10, BT-12, CP-12, MS-2, PV-5 | One process for every document: drafts, finalised versions, Update needed, Previous versions, and one preview that finalises, sends and downloads. The document menu, "Save and download" and "Save and send" are retired. No document is ever deleted | DOC.1 |
| 29 Dec 2026 | DP-10 | A document is saved one way, and its own page does the download or opens the send panel; an older version's edit page opens that version | PD.1 |
| 29 Dec 2026 | BT-12, BT-8, PN-1 | The full-size view gives its height to the content: one line of buttons on a phone, other ways to save in ☰; a button in a form of its own fills the row on a phone | PD.1 |
| 29 Dec 2026 | DP-9, DP-8, DP-2 | One frame draws every PDF, with a footer on every page; two page tops; headings stay with what follows; "Not recorded" and "None recorded" in PDFs too | PD.1 |
| 29 Dec 2026 | PN-8 | One way to send an email; every email, automatic or not, sent or failed, is on the client's Communications page, without the client's link | EM.1 (one sender) |
| 29 Dec 2026 | PV-6, PV-12, AT-5, AT-23, AT-28, AS-3 | One way to write the audit log, saved with the change; one way for a PDF to leave the server; opening a clinical record, every PDF download, and changes to clients, claims, approvals, contacts and settings are recorded; a questionnaire's result shows its instructions in their own card | AU.1 |
| 29 Dec 2026 | PG-7, LS-1 | A card corner button's words stay on one line, 20 characters at most; "Edit / Create new version" is now "New version"; crisis and treatment plans on a session note use RecordList | RL.1.2 |
| 29 Dec 2026 | PG-4, AT-4, DP-6 | Every panel has one look, written once; the assessment details card is a section card; a small record card is only for lists; question, section and entry cards on forms are one `FormCard` | RL.1.2 |
| 28 Dec 2026 | AS-2, AS-3, AS-10, AS-11, AT-23, DP-8, PG-4, LS-1, GU-9 | One results page for every assessment, fed by one registry; one way to write a score; subheadings are group titles; session note scores use RecordList; documents and PDFs share one score table; a question query says whose questions it wants | RL.1 |
| 28 Dec 2026 | DT-8, PN-2 | Closing a layer never moves focus to something the person had already left: a layer looks back only when it took focus while being drawn, and only to what had focus immediately before. The date picker opened above goes above the whole field, 4 px above the label, with the room measured from the label's top | DA.2.2 |
| 28 Dec 2026 | DT-8, PN-2 | The date picker gives focus back to the box after every way of closing it, also in side panels; it always shows six weeks and keeps one height in the days, years and months; a tap outside is followed to its end, and a drag never swallows the next tap; with no room, the whole field (label included) scrolls into view; the box says it opens a listbox. A layer that takes focus while it is drawn gives focus back to what opened it | DA.2.1 |
| 28 Dec 2026 | DT-8, DT-7, DT-1, GU-9 | The Date tool is the app's own picker, the same everywhere: a box showing the date with its weekday, a month grid, years and months, Today and Clear, limits, keyboard, layers and forms. One shared month grid. Day lists read 5, not 05. The device's own date, time, month and week boxes fail everywhere | DA.2 |
| 28 Dec 2026 | DT-1, DT-9 | A calendar block with "+N" in a phone week is one link to that day; blocks have a solid background; the grid ends at midnight and a late appointment is still drawn; the date guard also fails `toDateString` and its kin, `toJSON()` cut to a day, and date words joined with `+` | DA.1.1 |
| 28 Dec 2026 | DT-1, DT-9, BT-11, GU-9 | One helper writes every date and time, with short months everywhere and stored times in Sydney time; a guard fails dates written anywhere else. The calendar places every appointment by its real time and leaves none out: side by side, or one with "+N" in a phone week; the grid grows to fit appointments outside calendar hours. Known gap DT-1 closed | DA.1 |
| 28 Dec 2026 | PG-9, FM-8 | A closed card's summary takes the room the title leaves, and isn't drawn under about 64 px; the funding card's summary wraps again; a button picks its action with `intent`, not `formAction`; an action that throws reaches the error boundary | PN.4.2 |
| 27 Dec 2026 | FM-8, BT-8, PG-4, PG-9, MS-2, GU-9, NV-1 | A failed save keeps every answer; a refused save says why; a type=button stays a button; folding titles wrap between words; Edit client is a section page | PN.4.1 |
| 27 Dec 2026 | PG-4, PG-9, FM-13, PN-1, PN-2, GU-9 | Edit client folds like Background; a card never swaps its details for a form; a closed layer adds no space; a form's submit row reaches the footer at any depth | PN.4 |
| 27 Dec 2026 | PN-2, PN-5, PN-7, GU-9 | A button row belongs to the nearest layer around it | PN.3.2 |
| 27 Dec 2026 | PN-2, PN-5, PH-4, GU-9 | Form buttons sit in the panel footer; one overlay stack; a reopened panel starts empty | PN.3.1 |
| 27 Dec 2026 | PN-1, PN-2, PN-5, PN-7, FM-13, PH-4, NV-6, GU-9 | One side panel, one pop-up, and one full-size view | PN.3 |
| 27 Dec 2026 | MS-2, BT-5 | A PDF preview that didn't load offers Download the PDF instead, under the error | MS.1.3 |
| 27 Dec 2026 | MS-2, MS-5, PG-1, PG-4, PG-7, PN-2, GU-9, GU-10 | A message from a card corner or a page header does not move the control; the message guard keeps every plant and never writes to a real file | MS.1.2 |
| 27 Dec 2026 | MS-1 to MS-6, PN-2, PN-5, GU-9 | An error sits with the button that was pressed; one red for error lines; the message guard reads the code | MS.1.1 |
| 27 Dec 2026 | MS-1 to MS-6, DT-4, FM-4, LS-2, AT-24, CP-6, GU-9 | Six kinds of message, one shared part, and one wording file | MS.1 |
| 27 Dec 2026 | FD-4, FD-6, GU-9 | One answer row draws every circle and tick, level with the first line of the words | BT.1.4 |
| 27 Dec 2026 | FD-7, FD-9, BT-2, PG-4, GU-9 | Locked fields stay grey; empty dropdown words are one grey; a group does not repeat its card title; every main button sits in a ButtonRow | BT.1.3 |
| 26 Dec 2026 | PG-4, PG-7, AT-23, BT-1, GU-9 | An Edit that changes saved details is the small corner Edit, including in a group and beside a result's title | BT.1.2 |
| 26 Dec 2026 | FD-2, FD-3, FD-7, FD-9, FD-10, DT-7, BT-7, GU-9 | One field look in `field-look.ts`; one dropdown; one `RemoveEntry` for every list entry | BT.1.2 |
| 26 Dec 2026 | BT-1, BT-7, BT-8, GU-10 | Button outlines are visible; Add stays full width; a button is only full width when its row, Add or header gives it that width; look at a screenshot of every shared part | BT.1.1 |
| 26 Dec 2026 | BT-1 to BT-8, BT-10, PG-1, PG-8, PN-2, PN-5, AT-13, GU-9 | One button height, four kinds, one button row, and shared button words | BT.1 |
| 26 Dec 2026 | PG-3, PG-4, GU-9, GU-10 | Long wording stays inside every card; PageBody spaces parts that arrive together from one component | CS.1.3 |
| 26 Dec 2026 | PG-7, TX-4 | SectionCard draws the corner; pages pass only the controls; space inside a card is 16 px | CS.1.2 |
| 26 Dec 2026 | PG-3, PG-4, GU-9 | PageBody sets the column and the stack; cards and groups space their own contents | CS.1.1 |
| 26 Dec 2026 | PG-3, PG-4, PG-6, PG-9, TX-4, AT-8, AT-23, IV-10, DP-8, GU-9 | One section card, one folding card, and groups instead of boxes inside a card | CS.1 |
| 26 Dec 2026 | BT-9, GU-9 | The client reports warning comes from the rule; a delete action may only be passed to EntityDeleteSection; a held "deleted" status fails the guard | DL.1.2 |
| 26 Dec 2026 | BT-9, GU-9 | The delete rules do the checking; a wrong client id does not delete; a draft session note brings the finalised note back; the delete guard fails by default | DL.1.1 |
| 26 Dec 2026 | BT-9, GU-9 | One shared Delete; what blocks each kind; treatment plans and crisis plans are never blocked | DL.1 |
| 26 Dec 2026 | TX-6, LS-6, GU-9 | The name and chip guards fail by default; a date and a time in a list name join with a comma; PDF file names keep surname then first initial | NM.1.1 |
| 26 Dec 2026 | TX-6, LS-1, LS-6, DP-6, PG-1, PG-2, CL-7, GU-9 | One rule for client names; a status chip sits beside the name of the thing it describes | NM.1 |
| 26 Dec 2026 | LS-1, LS-6, GU-9 | A status is never part of the facts line; each extra status has its own line with its label | LT.1.2 |
| 26 Dec 2026 | LS-1, LS-6, CL-7, GU-9 | Status cells are values; labels on Yes, No, numbers, money, progress and status; the eight leftover lists use RecordList; status words come from lib/status | LT.1.1 |
| 26 Dec 2026 | LS-1, LS-5, LS-6, NV-1, GU-9, DP-6, DP-8 | One shared list; the page label sets slim rows, cards or a table; the client's claims page keeps its folding cards | LT.1 |
| 24 Dec 2026 | PG-7, PG-8, GU-9, GU-10 | The menu opens; Edit and ☰ are 28 px with a 44 px tap area; a test taps the menu | PH.1.1 |
| 24 Dec 2026 | NV-1, NV-2, 13B, PG-1, PG-2, PG-5, PG-7, PG-8, GU-9, NV-9 | Seven page types with labels; one page header; Edit in the card corner; one document menu | PH.1 |
| 23 Dec 2026 | DT-4, GU-9, PV-2, FD-14, GU-10 | Our own error wording is kept; a caught error is only shown, logged, checked or thrown again; failures are logged with logError; DocumentTextField has an attention kind; remaining guard gaps are closed | GD.1.1 |
| 23 Dec 2026 | DT-4, GU-9, GU-10, CL-1, FD-14 | Guards read code with shared tools; exceptions name one element; greys come from the colour file; typing in a document is DocumentTextField; an error on screen is wording we wrote | GD.1 |
| 23 Dec 2026 | FM-10, GU-9, GU-10 | A choice saves everything or nothing; one shared save; a test runs the real Link and Undo | MD.1.5 |
| 23 Dec 2026 | FM-10, GU-9 | A claim changed since Link is kept; one list of every line Undo can put back | MD.1.4 |
| 23 Dec 2026 | FM-10, GU-9 | Undo puts a client decision back exactly as it was; a choice that can't be put back has no Undo button | MD.1.3 |
| 23 Dec 2026 | IV-3, GU-9, GU-10 | The client-answer box takes a state, never a colour; one section rows list owns the lines and gaps; every guard is tested on the fault it was written for | MD.1.2 |
| 23 Dec 2026 | IV-3, FM-9, FM-10, CL-2, DP-6, GU-9 | One client answer line, coloured by one rule; a matching or settled answer is green; already recorded intake details are shown | MD.1.1 |
| 22 Dec 2026 | DT-6, FM-1, FM-12, CP-7, AT-16 | One prescribing doctor; list questions may set maxItems; the intake prescriber list allows one | MD.1 |
| 22 Dec 2026 | AT-23, DP-6, DP-7 | Assessment results show every list field on its own line; record cards are for saved people, never for assessment answers | AR.1 |
| 22 Dec 2026 | DP-6, GU-9 | Groups of cards use RecordCardList; groups inside one card use DetailStack; emergency contacts use one shared component | DP.1.4 |
| 22 Dec 2026 | DP-5, DP-6, DT-6, GU-9 | One card for each treating professional, with the role above the name; one answer has no bullet | DP.1.3 |
| 22 Dec 2026 | DP-1 | One detail per line: a value holds one thing, and a page never arranges things inside a value | DP.1.2 |
| 22 Dec 2026 | DP-1, DP-3, DP-4 | A line with only a label or only a value spans the full width; an action sits underneath; tappable values line up with the label; long text stays in the list | DP.1.1 |
| 22 Dec 2026 | DP-1 to DP-8, GU-9, GU-10, LS-1, LS-3, LS-4, TX-3, BT-5, BT-6, IV-1, AT-4, AT-23 | Saved information uses one shared details template everywhere; shared parts list; fix the shared part, never the page | DP.1 |
| 22 Dec 2026 | FD-8 | Tapping the selected optional row clears it inside a form as well | FD.3.6 |
| 22 Dec 2026 | FM-9 | Skipped and in person sit on the Yes / No line: yellow until Yes or No is recorded, then green | FD.3.5 |
| 22 Dec 2026 | FD-2, FD-10 | A button that goes with a field is its action; pages never set a field's width or place a button beside it | FD.3.4 |
| 22 Dec 2026 | FD-10 | A button never sits beside a field and narrows it; it goes on its own line underneath, except Remove in a list | FD.3.3 |
| 22 Dec 2026 | FD-2, FD-5, FD-7 | Rows or dropdown follows what the list is, not how many choices; dropdown is 44 px on iPhone with its own arrow | FD.3.2 |
| 22 Dec 2026 | FD-7 | An unanswered dropdown always shows Select…, required or not | FD.3.1 |
| 22 Dec 2026 | FD | Every field uses its one approved template; dates wait for their own round | FD.3 |
| 22 Dec 2026 | FD | Centralise every field on the shared set without changing kinds or choices; FD moved to section 16; section numbers restored | FD.2 |
| 22 Dec 2026 | FD-1 to FD-13, FM-1, FM-5, FM-6, TX-1, TX-4, CL-2 | Fields (FD): one shape, one component per kind; shared `components/shared/fields/`; FM/TX/CL point at FD | FD.1 |
| 22 Dec 2026 | DT-7, FM-5, PH-2 | Flexible date is a 2 × 2 Year \| Age, Month \| Day grid; no ⇄ or grey fill; day lists use days in the month; side-by-side parts at least 100 px at 375 px | CE.1a.7 |
| 21 Dec 2026 | DT-8 | DT-8 picking dates, one template | CE.1a.6 |
| 21 Dec 2026 | DT-7 | Flexible date picks Year or Age from one dial; the other fills in; only the date is stored | Round CE.1a.5 |
| 20 Dec 2026 | DT-7, FM-1 | Month and Year field for card expiry; suicide attempts and client history When use the flexible date | Round CE.1a.4 |
| 20 Dec 2026 | DT-7 | Date of birth is Year, Month and Day selects, picked from lists, with days limited to the month and nothing after today | Round CE.1a.2 |
| 20 Dec 2026 | DT-1, DT-7, PH | Shared date and time fields for every entry; display helpers started; guard added | Round CE.1a |
| 19 Dec 2026 | PN-7 | Welcome email: offered after a first appointment is saved; protected Welcome template with the Intake → Agreement link; replaces the same-day pre-session prompt for first appointments | Round IN.4b |
| 19 Dec 2026 | PN-1, PN-7 | One send panel: the five send pop-ups become one shared side panel with a registry of send kinds; guard added | Round EM.1 |
| 19 Dec 2026 | GU-8 | Reuse first: check existing designs and shared code first; anything new only after Ben confirms; Cursor always-on rule added | Round GU.1 |
| 19 Dec 2026 | PN-1, PN-2, PN-3, PN-6, NV-4, NV-10, FM-13, PH-4 | One shared panel process (PN-2) built in components/shared/record-panel/ with a guard; PN-3, PN-6 and NV-10 retired into it; interview Link panels moved onto it | Round PN.2 |
| 18 Dec 2026 | CP-3, CP-12, AT-12, AT-16, AT-24 | The Agreement: a step after the Intake, versioned text, acceptance record and PDF, Agreement card on the client page (migration 0114) | Round IN.3 |
| 17 Dec 2026 | AT-6, IV-9 | IN.2b.14: interview chips evenly spaced, no part gaps (AT-6, IV-9). | Round IN.2b.14 |
| 16 Dec 2026 | AT-16, FM-10, DT-6 | IN.2b.12: first/last names for professionals on the intake (AT-16); Main only on purpose (FM-10, DT-6); Main GP and Prescribing doctor always shown (DT-6). | Round IN.2b.12 |
| 16 Dec 2026 | PN-1, PN-3, PN-6, FM-10 | IN.2b.10: forms open in side panels (PN-1); Save shows details (PN-3); add while choosing (PN-6); Link uses the shared contact forms (FM-10). | Round IN.2b.10 |
| 15 Dec 2026 | CP-11 | IN.2b.8: kept Medicare/NDIS details show as "On file, not changed" (CP-11). | Round IN.2b.8 |
| 15 Dec 2026 | CP-7, CP-10 | IN.2b.7: empty start-empty lists count as answered for chips (CP-7, CP-10). | Round IN.2b.7 |
| 15 Dec 2026 | CP-10, CP-11 | IN.2b.6: on-file Medicare/NDIS counts as answered for chips (CP-11). | Round IN.2b.6 |
| 14 Dec 2026 | CP-7, CP-11, FM-10 | Intake pre-fills held details (Medicare and NDIS partly hidden; date of birth confirmed); "+ Add" needs the last card filled; typed professionals and organisations linked from interview sections 2 and 4 | Round IN.2b |
| 14 Dec 2026 | FM | Date and time fields fit their box on iPhone (shared input) | Round IN.2a.1 (phone testing) |
| 14 Dec 2026 | CP-7, CP-9 | Intake funding: one card per payment option, not indented; lists on the intake start with only "+ Add"; hidden panels not shown; one-page chips follow the section in view; NDIS number and plan management on the interview (migration 0110) | Round IN.2a (phone testing) |
| 14 Dec 2026 | CP-3, CP-11, AT-16 | Intake client form: four sections, three required questions, pre-fill from the client record, answers update the record (audited); Private health insurance claim type; NDIS plan management (migration 0109) | Round IN.2 |
| 14 Dec 2026 | PV-3, PV-11, section 13 | Client links: tokens swapped for a session at once, never stored raw; one submission per step; no Back to submitted steps; invalid attempts recorded; rate limiting by the Vercel firewall (migrations 0107, 0108) | Round IN.1 |
| 12 Dec 2026 | AT-23 | Results details card shows "Completed by client" or "Completed by practitioner"; legacy assessment columns dropped, LRAMP's stored section letters removed and questionnaire layouts tidied (migration 0106) | Round CL.2 |
| 12 Dec 2026 | AT-23 | Results show only current questions, numbered as on the form; retired questions appear only when a result holds an answer, unnumbered and marked "(no longer asked)"; unscored assessments show "Completed" instead of a score; "Mark as Reviewed" removed from every results page | TB.5 fix |
| 11 Dec 2026 | AT-17, AT-23, AT-25 | Results pages share one header (nickname, formal name, details card); answers show full references (C3.1) and "Not answered"; Edit never offered on client-completed results, and the edit route refuses them; Imported results get the details card with an audited date correction | Round TB.5 |
| 10 Dec 2026 | AT-8 to AT-11, AT-16, AT-18, AT-20, AT-24, AT-26 | Client form template built for the Background questionnaire: client-facing title, instructions, lettered sections with subheading cards, numbered questions, sub-questions indented, required-answer errors with the count line, failure message, leave warning; invalid-link page adds "Please contact the practice if you need a new link." | Round TB.4 |
| 10 Dec 2026 | AT-8 to AT-11, AT-15, AT-19, AT-24, AT-26 | Practitioner assessment template built for LRAMP and MSE: details card, lettered sections, numbered questions and sub-questions, one Submit with BT-8 buttons, required-answer errors with the count line, failure messages; date field, banner and Save removed | Round TB.3 |
| 10 Dec 2026 | AT-3 to AT-7, AT-11 to AT-14, AT-18, AT-19, AT-24, AT-26, BT-8, FM-16 | Questionnaire template built for client and practitioner: one panel per numbered question, client-facing title, instructions, details card with the Assessment details form, Submit with BT-8 buttons, required-answer errors with the count line, failure messages, leave warnings; Stressors moves to it; the old client questionnaire page is removed | Round TB.2 |
| 9 Dec 2026 | AT-1, AT-2, AT-5 | Every assessment stores its template, formal name, nickname, client-facing name and instructions; the app shows the nickname, clients see the client-facing name, reports use the formal name; instructions come from the database | Round TB.1 |
| 9 Dec 2026 | AT-1 to AT-27, BT-3, BT-8, FM-11, FM-16, PG-6, CP-1, CP-2, CP-9, AS-4, AS-5 | New section 15: four assessment templates built from shared page parts, with the Background interview as the exception; three names per assessment; details card; lettered sections and numbered questions; submitting, editing, errors, edge cases and accessibility; button layout by screen width; one main rule for required questions; sub-questions indented on client forms | Design discussion with Ben, 5 to 9 Dec |
| 4 Dec 2026 | AS-1, CP-11, IV-3 | Clean-up: client form intros stored in the definition; Biological parents stored as a field, not a marker; seeded-card test fixed; small lint fixes; AGENTS.md interview map updated | Round CL.1 |
| 4 Dec 2026 | AS-9, AS-8, DT-5, IV-9 | One Stressors assessment for client and practitioner (13 questions, in person, no notes); interview colours from the client's result; self-harm, trauma and text lists off the Background self-report | Round ST.3 |
| 4 Dec 2026 | FM-14, FM-15, PH-5, PG-5, PG-6, AS-4, CP-2, FM-1 | No floating action bars on assessment forms (PH-5 rewritten); one-section forms simplified; Stressors help line shown once | Round AF.1 |
| 4 Dec 2026 | IV-9 | Interview part renamed 'Stressors and history'; Current stressors section added first, saving a new dated Stressors result per interview | Round ST.2 |
| 4 Dec 2026 | AS-8 | Stressors is its own dated assessment (STRESSORS) with a results page comparing categories over time; old stressors editor retired | Round ST.1 |
| 4 Dec 2026 | CP-2, CP-3, CP-5, CP-7, CP-10, CP-11, FM-10, PV-4, PV-9 | Background self-report v5 (one page; new ethnicity questions; no sex, gender, people or caregivers); no saving on client forms; one thank-you page; collection notice | Round BR.6 |
| 4 Dec 2026 | AS-7, IV-10, NV-4 | One Start assessment process with pre-selection; Background interview joins it; Start assessment in the client page Actions menu | Round BR.5 |
| 4 Dec 2026 | IV-2, IV-3 | Primary caregivers and siblings on the shared tree: Who raised you (multi-choice, arrangements with years), parents' status line with Unknown, siblings via ⊕, no Yes / No / N/A boxes or Not placed list; Kinship care removed | Round BR.3 |
| 4 Dec 2026 | IV-10, PG-5 | Background page mirrors the interview (shared component, record mode); one Start background interview action; interview card removed | Round BR.4 |
| 4 Dec 2026 | FM-8, FM-9, IV-1, IV-2, IV-9, PH-7 | Interview in 14 sections and three parts; two rules (client colour, recorded text); Still to ask; two-button saving; back arrow in the sticky bar | Round BR.2 |
| 4 Dec 2026 | FM-12, FM-13, PN-2, PG-6 | One form per section used everywhere; section form panel; central medication record; current chip switches in the top quarter | Round BR.1 |
| 2 Dec 2026 | FM-9, FM-11, IV-5, IV-6 | One confirmation process: Confirm is never blocked; open items are warnings with "Confirm with N warning(s)?" | Round AZ.4 (phone testing) |
| 2 Dec 2026 | IV-3, FM-9, PN-5 | Status line is green when it agrees with the tree; non-green lines say why and "tap to confirm or change"; the panel shows the recorded status selected; status, past relationships and children are three matching coloured lines (no Yes / No); nothing in section 5 blocks Confirm (warnings dialog) | Round AZ.4 (phone testing) |
| 2 Dec 2026 | FM-9, FM-10, IV-2, IV-3, IV-5 | Section 5: unplaced names first, status line, place or delete, Background page tree, yellow prompts for missing partner, how it ended and children; interview trees are the Background page components with slots | Round AZ.4 |
| 1 Dec 2026 | PG-6, CP-10 | Progress chips show the current section on every long form; on one-page forms it follows the section in view | Round PG.1 (phone testing) |
| 1 Dec 2026 | FM-9, IV-5 | No "Ask in session" note (the yellow says it); a question with entries reads Yes | Round AZ.3 (phone testing) |
| 1 Dec 2026 | FM-9, IV-3, IV-5 | Section 9 shows the client's family history answers on Yes / No lines; "Not sure" is yellow and asked in session; no "Not known" | Round AZ.3 |
| 1 Dec 2026 | FM-9, FM-10, IV-3, IV-5, IV-6, PN-5, PH-7 | New Yes / No line and tick-or-cross entries; section 8 shows the client's history answers; history remove uses ConfirmDialog | Round AZ.2 |
| 1 Dec 2026 | CP-8, IV-3, IV-5, PV-1 | Interview money is one Yes / No naming the items; necessity ticks and Employer removed; "in person" client answer shows "Ask in session" | Round AZ.1 |
| 30 Nov 2026 | CP-11 | Added: client forms may pre-fill from earlier answers, never overwriting the client | Round AY.8 (phone testing) |
| 30 Nov 2026 | PN-1, PN-5 | Added: one shared ConfirmDialog for every confirmation, with standard wording and button order | Round PN.1 |
| 30 Nov 2026 | CP-7, CP-9, FM-1 | People and history entries are cards on the page (no pop-up); nothing indented on client forms | Round AY.7 (phone testing) |
| 29 Nov 2026 | CP-2, CP-10 | Client-form chips: current page dark, amber until every visible question is answered; final button "Submit" | Round AY.6 (phone testing) |
| 29 Nov 2026 | PV-1, CP-8, CP-9 | Precision matches the need; "first name or initials" for other people; client forms keep it simple and use one card per subgroup | Round AY.5 (privacy review) |
| 29 Nov 2026 | PV-1 | Strengthened: collect less; every field needs a named use; less precise is better; minimal details for other people; unused fields removed | Chat with Ben |
| 29 Nov 2026 | PV-1 to PV-10 | Added section 14 Privacy and security: minimum collection, no client details outside the database, deny by default, encryption, retention, audit trail, data in Australia, no secrets, plain notices, privacy checked every round | Chat with Ben |
| 28 Nov 2026 | PH-7 | Added: pop-ups use dvh so they fit the visible screen on phones | Round PH.1 (phone testing) |
| 28 Nov 2026 | CP-7 | Sheet buttons sit in the content on phones, not a fixed footer | Round AY.4 (phone testing) |
| 28 Nov 2026 | CP-7, FM-1, FM-5 | Client-form people and history entries open in a sheet; Age and Passed away share a line; year they passed away added | Round AY.3 (phone testing) |
| 28 Nov 2026 | NV-2, NV-7, NV-10, 13B | Linked Entity details allowed as parents; links into pages with no back arrow always allowed; Edit form parent when the record has no page; added NV-10 Create and return; 13B parents without a client | Round NV.1 |
| 28 Nov 2026 | NV-1 to NV-9, PG-2 | Added section 13 Navigation: page types, default and allowed parents, one remembered parent per page, back labels, page registry and guard test, page map (13B); PG-2 now points to NV | Chat with Ben |
| 28 Nov 2026 | PH-5, FM-1 | Client-form footer not fixed; radio rows always outlined | Round AY.2 (phone testing) |
| 28 Nov 2026 | GU-2, GU-3 | Committed to the repo as `docs/design-guide.md`; Cursor always-on rule added | Round DG |
| 28 Nov 2026 | AS-6 | Added: element keys are unique across all assessments; new keys take the assessment's prefix | Review of round AY |
| 28 Nov 2026 | All | First version: sections 0–12, rule IDs, Known gaps and Change log | Chat with Ben |
