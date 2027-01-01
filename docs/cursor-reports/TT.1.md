# TT.1: capitals in titles

Agreed with Ben, 1 Jan 2027. One rule across the app (TX-5): a title has capitals, everything else is in sentence case.

- `lib/ui/title-words.ts` writes every title. The page header, cards, panels, the full-size view, headings in forms and trees, pages in the menus, and every PDF use it.
- The small words above a page's title are titles too: "Session Note".
- A new report's own headings start with capitals. A letter already written keeps its headings.
- Names stay as typed: clients, professionals, email templates, report types. The client agreement stays as agreed until the lawyer has checked it.
- Questions and sentences stay as they are: "Discard changes?"

Removed: the side panel's second, unseen name (`ariaLabel`). A panel is named by its title.

Checks: the guard fails a heading not written by `titleWords`, a typed name without `asTyped`, and the app's own words marked as typed. Proven on planted faults. No migration.

Privacy: no change to what is collected, stored or sent.
