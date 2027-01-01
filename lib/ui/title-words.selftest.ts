import assert from "node:assert/strict"

import { asTyped, titleShown, titleWords } from "@/lib/ui/title-words"

const shown: Array<[string, string]> = [
  ["Treatment plan", "Treatment Plan"],
  ["Background and history", "Background and History"],
  ["Treating professionals and medical supervision", "Treating Professionals and Medical Supervision"],
  ["Last session's note", "Last Session's Note"],
  ["Pre-session questionnaires", "Pre-Session Questionnaires"],
  ["Doing well / staying well", "Doing Well / Staying Well"],
  ["Session note · Thu, 31 Dec 2026, 10:00 am", "Session Note · Thu, 31 Dec 2026, 10:00 am"],
  ["What to look out for", "What to Look Out For"],
  ["Signs that I am doing well", "Signs That I Am Doing Well"],
  ["SMART goals", "SMART Goals"],
  ["SAGE-SR report", "SAGE-SR Report"],
  ["Crisis plan (draft)", "Crisis Plan (Draft)"],
  ["Use on an iPhone today", "Use on an iPhone Today"],
  ["Discard changes?", "Discard changes?"],
  ["Something went wrong.", "Something went wrong."],
  ["", ""],
]
for (const [words, title] of shown) {
  assert.equal(titleWords(words), title)
  assert.equal(titleWords(title), title, "twice is the same as once")
}
assert.equal(titleWords(asTyped("Alexandra van der Berg")), "Alexandra van der Berg")
assert.equal(titleShown(asTyped("headspace")), "headspace")
assert.equal(titleShown(undefined), undefined)
console.log("title-words.selftest.ts: ok")
