# TP.1: treating professionals, emergency contacts, and two panel rules

Agreed with Ben, 1 Jan 2027.

## Three rules for every side panel (PN-2)

- **One step back.** ×, Back, Cancel, Discard, Escape and a tap outside go to where the form was opened from: the details, the list, or the page. `stepBehind` in the record panel's state decides; no page or record can.
- **The page under a panel never moves.** A link that opened a panel sent the page under it to the top, on every page. Every link now goes through `components/shared/page-link.tsx`, and code through `usePageMove`.
- **What is saved shows straight away.** Background over a session note kept showing the old details after a save, until it was reopened. There is now one `refresh`, and it reaches the panel as well as the page. Nothing but `usePageMove` has the router.

## Treating professionals and emergency contacts (DT-6, DP-6)

- One name on screen: treating professionals. It was also "GP and treating professionals" and "medical contact".
- Tapping a person opens their own form. Both forms are entries in the record panel's list.
- One card everywhere: clinic, phone and note.
- "Main contact" is "Main GP", as on the card.
- A role nobody holds opens the form that sets it.

## Removed, with Ben's yes

- The list panels "GP and treating professionals" and "Emergency contacts" between the card and the form.
- "No emergency contacts · Add" in one line on Background. It is now the same empty line and add button as every other list.

## Checks

The record panel's guard fails `next/link` outside the shared link, a page that sets its own scrolling, and anything but the record panel saying what is behind a form. Each was proven on a planted fault. No migration.

## Privacy

Nothing new is collected. A form asks for one contact when it opens, and only from this practice.
