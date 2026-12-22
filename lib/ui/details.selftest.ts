/**
 * DP.1 details templates: empty wording, list bullets, record cards, tappable values.
 * Renders the shared parts only (no database).
 */

import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import {
  AnswerList,
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  RecordCard,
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
console.log("ok — empty detail says Not recorded")

const noneRecorded = html(createElement(EmptyValue, { list: true }))
assert.match(noneRecorded, /None recorded/)
assert.match(noneRecorded, /italic/)
console.log("ok — empty list says None recorded")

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

const link = html(
  // eslint-disable-next-line react/no-children-prop -- createElement needs children in props for tsc
  createElement(ValueLink, { href: "/appointments/example", children: "28 Nov 2026" })
)
assert.match(link, /href="\/appointments\/example"/)
assert.ok(link.includes(linkTextClass.split(" ")[0]!))
assert.match(link, /28 Nov 2026/)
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

console.log("details.selftest.ts: ok")
