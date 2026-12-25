/**
 * DP.1 details templates: empty wording, list bullets, record cards, tappable values.
 * Renders the shared parts only (no database).
 */

import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import { AsqStatusBadge } from "@/components/session-notes/asq-status-badge"
import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import {
  AnswerList,
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  DetailStack,
  RecordCard,
  RecordCardList,
  ValueButton,
  ValueLink,
} from "@/components/shared/details"
import { linkTextClass } from "@/lib/ui/status-colours"

function html(node: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(node)
}

const notRecorded = html(createElement(EmptyValue, null))
assert.match(notRecorded, /Not recorded/)
assert.doesNotMatch(notRecorded, /None recorded/)
assert.match(notRecorded, /italic/)
assert.match(notRecorded, /text-sm/)
console.log("ok — empty detail says Not recorded")

const noneRecorded = html(createElement(EmptyValue, { list: true }))
assert.match(noneRecorded, /None recorded/)
assert.match(noneRecorded, /italic/)
console.log("ok — empty list says None recorded")

const oneAnswer = html(createElement(AnswerList, { items: ["Dr Chen"] }))
assert.match(oneAnswer, /Dr Chen/)
assert.doesNotMatch(oneAnswer, /<ul/)
assert.doesNotMatch(oneAnswer, /<li/)
assert.doesNotMatch(oneAnswer, /list-disc/)
console.log("ok — one answer is plain text")

const bullets = html(
  createElement(AnswerList, { items: ["Dr Chen", "Dr Patel"] })
)
assert.match(bullets, /<ul[^>]*list-disc/)
assert.equal((bullets.match(/<li/g) ?? []).length, 2)
assert.match(bullets, /Dr Chen/)
assert.match(bullets, /Dr Patel/)
console.log("ok — several answers are bullets")

const openCard = html(
  createElement(RecordCard, {
    name: "Alex Chen",
    facts: ["Parent", "0412 345 678", "", null],
    href: "/contacts/professionals/example",
  })
)
assert.match(openCard, /Alex Chen/)
assert.match(openCard, /Parent · 0412 345 678/)
assert.doesNotMatch(openCard, /No email/)
assert.match(openCard, /href="\/contacts\/professionals\/example"/)
assert.match(openCard, /lucide-chevron-right|ChevronRight|aria-hidden/)
console.log("ok — a card that opens shows an arrow and drops empty facts")

const stillCard = html(
  createElement(RecordCard, {
    name: "Sam Lee",
    facts: ["Sibling"],
  })
)
assert.match(stillCard, /Sam Lee/)
assert.match(stillCard, /Sibling/)
assert.doesNotMatch(stillCard, /<a /)
assert.doesNotMatch(stillCard, /<button/)
assert.doesNotMatch(stillCard, /lucide-chevron-right/)
console.log("ok — a card that opens nothing has no arrow")

const roleCard = html(
  createElement(RecordCard, {
    role: "Partner",
    name: "Sam Lee",
    facts: ["0412 345 678", "sam@example.com"],
  })
)
const roleAt = roleCard.indexOf("Partner")
const nameAt = roleCard.indexOf("Sam Lee")
const phoneAt = roleCard.indexOf("0412 345 678")
assert.ok(roleAt >= 0 && nameAt > roleAt && phoneAt > nameAt)
assert.match(roleCard, /text-xs/)
assert.match(roleCard, /text-muted-foreground/)
assert.doesNotMatch(roleCard, /uppercase/)
console.log("ok — a role sits above the name")

const missingRole = html(createElement(RecordCard, { role: "Partner" }))
assert.match(missingRole, /Partner/)
assert.match(missingRole, /Not recorded/)
console.log("ok — a role with no name shows Not recorded")

const noRole = html(createElement(RecordCard, { name: "Sam Lee", facts: ["Sibling"] }))
assert.doesNotMatch(noRole, /text-xs font-normal text-muted-foreground/)
console.log("ok — a card with no role has no role line")

const statusCard = html(
  createElement(RecordCard, {
    name: "Sample",
    facts: ["Face to face"],
    status: "Draft",
    secondStatuses: [{ label: "Session note", status: "Finalised" }],
    href: "/appointments/sample",
  })
)
assert.match(statusCard, /Draft/)
assert.match(statusCard, /Session note/)
assert.match(statusCard, /Finalised/)
console.log("ok — a card can show a status under the facts")

const cardList = html(
  createElement(
    RecordCardList,
    null,
    createElement(RecordCard, { name: "Sam Lee" }),
    createElement(RecordCard, { name: "Alex Chen" })
  )
)
assert.match(cardList, /^<ul[^>]*space-y-2/)
assert.equal((cardList.match(/<li/g) ?? []).length, 2)
assert.doesNotMatch(cardList, /divide-y/)
console.log("ok — record cards stack in a list with an 8 px gap")

const stack = html(
  createElement(
    DetailStack,
    null,
    createElement(RecordCardList, null, createElement(RecordCard, { name: "Sam Lee" })),
    createElement(DetailList, null, createElement(DetailLine, { label: "Crisis plan", value: "None" }))
  )
)
assert.match(stack, /gap-4/)
assert.match(stack, /Sam Lee/)
assert.match(stack, /Crisis plan/)
console.log("ok — groups inside one card have a 16 px gap")

const link = html(
  // eslint-disable-next-line react/no-children-prop -- createElement needs children in props for tsc
  createElement(ValueLink, { href: "/appointments/example", children: "28 Nov 2026" })
)
assert.match(link, /href="\/appointments\/example"/)
assert.ok(link.includes(linkTextClass.split(" ")[0]!))
assert.match(link, /28 Nov 2026/)
assert.doesNotMatch(link, /min-h-11/)
assert.match(link, /after:-inset-y-3/)
console.log("ok — ValueLink is a blue page link")

const button = html(
  // eslint-disable-next-line react/no-children-prop -- createElement needs children in props for tsc
  createElement(ValueButton, {
    onClick: () => undefined,
    children: createElement(EmptyValue, null),
  })
)
assert.match(button, /role="button"/)
assert.match(button, /underline/)
assert.match(button, /text-foreground/)
assert.equal(button.includes(linkTextClass.split(" ")[0]!), false)
console.log("ok — ValueButton is black with a thin underline")

const line = html(
  createElement(
    DetailList,
    null,
    createElement(DetailLine, {
      label: "Email",
      value: "a".repeat(60) + "@examplepractice.com.au",
    })
  )
)
assert.match(line, /Email/)
assert.match(line, /grid-cols-\[minmax\(0,40%\)_minmax\(0,1fr\)\]/)
console.log("ok — a detail line keeps the label at 40 percent")

const long = html(
  createElement(LongTextValue, { label: "Notes" }, "Line one\nLine two")
)
assert.match(long, /Notes/)
assert.match(long, /Line one\nLine two/)
assert.match(long, /whitespace-pre-wrap/)
console.log("ok — long text keeps line breaks")

const onlyLabel = html(
  createElement(DetailList, null, createElement(DetailLine, { label: "Risk factors" }))
)
assert.match(onlyLabel, /Risk factors/)
assert.match(onlyLabel, /col-span-2/)
assert.doesNotMatch(onlyLabel, /<dd/)
console.log("ok — a line with only a label spans the full width")

const onlyValue = html(
  createElement(
    DetailList,
    null,
    createElement(DetailLine, { value: "Summary across the width" })
  )
)
assert.match(onlyValue, /Summary across the width/)
assert.match(onlyValue, /col-span-2/)
assert.doesNotMatch(onlyValue, /<dt/)
console.log("ok — a line with only a value spans the full width")

const withAction = html(
  createElement(
    DetailList,
    null,
    createElement(DetailLine, {
      label: "Welcome email",
      value: "Not sent",
      action: "Send welcome email",
    })
  )
)
assert.match(withAction, /Not sent/)
assert.match(withAction, /Send welcome email/)
assert.match(withAction, /col-span-2 mt-2/)
console.log("ok — an action sits on its own line")

const longInList = html(
  createElement(
    DetailList,
    null,
    createElement(DetailLine, { label: "Title", value: "A fall" }),
    createElement(LongTextValue, { label: "Description" }, "Line one\nLine two"),
    createElement(DetailLine, { label: "Start", value: "2019" })
  )
)
assert.match(longInList, /<dt[^>]*>Description<\/dt>/)
assert.match(longInList, /Line one\nLine two/)
console.log("ok — long text is a line of the list")

const alone = html(createElement(DetailLine, { label: "Medication", value: "No" }))
assert.match(alone, /^<dl>/)
assert.match(alone, /Medication/)
console.log("ok — a line on its own sits inside a dl")

const psqDash = html(createElement(PsqStatusBadge, { sentAt: null, psqBatteryStatus: null }))
assert.match(psqDash, /—/)
assert.doesNotMatch(psqDash, /Not recorded/)
const psqEmpty = html(
  createElement(PsqStatusBadge, {
    sentAt: null,
    psqBatteryStatus: null,
    empty: "not-recorded",
  })
)
assert.match(psqEmpty, /Not recorded/)
assert.doesNotMatch(psqEmpty, /—/)
const psqDone = html(
  createElement(PsqStatusBadge, {
    sentAt: new Date(0),
    psqBatteryStatus: "submitted",
    empty: "not-recorded",
  })
)
assert.match(psqDone, /Completed/)
console.log("ok — PSQ empty is a dash in a table and Not recorded on a detail line")

const asqDash = html(createElement(AsqStatusBadge, { asqCompleted: false }))
assert.match(asqDash, /—/)
assert.doesNotMatch(asqDash, /Not recorded/)
const asqEmpty = html(
  createElement(AsqStatusBadge, { asqCompleted: false, empty: "not-recorded" })
)
assert.match(asqEmpty, /Not recorded/)
const asqDone = html(
  createElement(AsqStatusBadge, { asqCompleted: true, empty: "not-recorded" })
)
assert.match(asqDone, /Completed/)
console.log("ok — ASQ empty is a dash in a table and Not recorded on a detail line")

console.log("details.selftest.ts: ok")
