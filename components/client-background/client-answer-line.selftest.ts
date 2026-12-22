import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import {
  ClientAnswerLine,
  ClientAnswerUseButton,
} from "@/components/client-background/client-answer-line"
import { clientAnswerText, type ClientAnswerState } from "@/lib/client-background/client-answer-colour"

const states: ClientAnswerState[] = [
  "waiting",
  "matches",
  "settled",
  "different",
  "skipped",
  "in_person",
  "skipped_yes_no",
  "in_person_yes_no",
  "skipped_yes_no_recorded",
  "in_person_yes_no_recorded",
  "info",
]

for (const state of states) {
  const html = renderToStaticMarkup(
    createElement(ClientAnswerLine, { state, text: clientAnswerText(state) })
  )
  assert.match(html, /text-sm/)
  assert.match(html, new RegExp(clientAnswerText(state)))
  console.log(`ok — renders ${state}`)
}

const waiting = renderToStaticMarkup(
  createElement(ClientAnswerLine, {
    state: "waiting",
    text: clientAnswerText("Sam"),
    actions: createElement(ClientAnswerUseButton, {
      label: "Use",
      ariaLabel: "Use client's answer for Sex: Sam",
      onClick: () => {},
    }),
  })
)
assert.match(waiting, /Use/)
assert.match(waiting, /Use client&#x27;s answer for Sex: Sam|Use client's answer for Sex: Sam/)
console.log("ok — waiting line keeps Use and its aria-label")

console.log("client-answer-line.selftest.ts: ok")
