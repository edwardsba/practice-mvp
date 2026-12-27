# Round MS.1.3 — put the PDF download back

Branch `test/ms1-messages` from `7cd98849675fa4bfd2be42ef77a66d22efeef6c3`. `main` is still `80920e28ec2f124c7ec28c9c47774d7d0fae75a5`. Pushed only. No pull request. Not merged. No migration. No shared-database writes.

## 1. What changed

- `components/documents/pdf-viewer.tsx` — when the preview does not load, the download link is back: the same blob address, the file name `{title}.pdf` or `document.pdf`, and the address released when the viewer closes.
- `components/shared/messages/action-with-message.tsx` — optional `next`, one blue link under the message (BT-5).
- `lib/ui/message-words.ts` — “Download the PDF instead”.
- `lib/ui/message-guard.selftest.ts` — `next` must be one link, with words from `message-words.ts`.
- `components/shared/messages/messages.dom.selftest.tsx` — a PDF that cannot be read shows the error and the download link, with the file name.
- `docs/design-guide.md` — MS-2, change log.

The blob address is made once for the PDF and released when the viewer closes. It is not set from inside an effect, so lint stays at 22 errors.

## 2. Lost links, buttons, downloads and effects

Compared every file the messages rounds changed with `main` (`80920e28`). Counted `useEffect`, `<a>`, `<Link>`, `<Button>`, `<button>`, `download=`, and `createObjectURL`. Also compared the visible words of links and buttons.

| On `main`, missing before this round | Where it went |
| --- | --- |
| `components/documents/pdf-viewer.tsx`: the download link, `download=`, `createObjectURL`, and the effect that made and released the address | Put back in this round. The link is drawn by `ActionWithMessage` `next`. The address is made once for the PDF and released when the viewer closes. |

Nothing else a person could press, open or download is gone from those files.

One deleted file is not a lost action: `components/assessments/form/submit-error-line.tsx` drew the submit error paragraph. That error is now drawn by `ButtonRow`. No link, button, download or effect was in that file.

## 3. Choices and assumptions

- `next` takes one `<a>` or `Link`. The shared part sets the blue link look.
- The link shows only when the blob address exists, as on `main`.

## 4. Anything unsure

- Please check the blue link look. `main` used `text-primary underline`. This round uses the shared blue link look (BT-5).
- The signed-in preview was not opened. The real-DOM test drew the failed preview.

## 5. Checks run

- `tsc --noEmit`: pass
- `npm run test:guards`: pass
- `npm run build`: pass
- Every `*.selftest.ts` and `*.selftest.tsx` except `lib/reports/tom-example-db.selftest.ts`: pass (183). That one was skipped because it reads the shared database.
- `npm run lint`: 22 errors, 57 warnings
- Real-DOM: a PDF that cannot be read shows “Couldn’t load the preview.” and “Download the PDF instead”, with download name `Session note.pdf`.

Phone width: this round put a link back under an error. The real-DOM test checked the words and the file name. A signed-in preview at 375 px was not opened.

## 6. Noticed outside the round

- None.
