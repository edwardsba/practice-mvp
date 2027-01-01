/**
 * Every PDF the app makes, drawn and read back (DP-9): the same frame on every
 * page, nothing outside it, no heading left alone, and nothing cut off.
 */

import assert from "node:assert/strict"

import { startTestDb } from "@/lib/testing/real-db"
import { asTyped } from "@/lib/ui/title-words"

type Item = { text: string; x: number; y: number; right: number; size: number; font: string }

async function readPages(pdf: Buffer): Promise<Item[][]> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs")
  const doc = await getDocument({
    data: new Uint8Array(pdf),
    verbosity: 0,
    fontExtraProperties: true,
  }).promise
  const pages: Item[][] = []
  for (let number = 1; number <= doc.numPages; number += 1) {
    const page = await doc.getPage(number)
    await page.getOperatorList() // Loads the fonts, so each has its name.
    const content = await page.getTextContent()
    pages.push(
      content.items.flatMap((item) =>
        "str" in item && item.str.trim()
          ? [
              {
                text: item.str,
                x: item.transform[4] as number,
                y: item.transform[5] as number,
                right: (item.transform[4] as number) + item.width,
                size: Math.round(item.transform[3] as number),
                font: (page.commonObjs.get(item.fontName) as { name: string }).name.replace(/^.*[+-]/, ""),
              },
            ]
          : []
      )
    )
  }
  return pages
}

const FOOT = 50
const wordsOf = (items: Item[]) => items.map((item) => item.text).join(" ")

async function main() {
  await startTestDb()
  // The test database adds to Array, which the PDF reader refuses.
  for (const key in Array.prototype) {
    Object.defineProperty(Array.prototype, key, { enumerable: false })
  }
  const { pdfExamples } = await import("@/lib/testing/pdf-examples")
  const { makePdf } = await import("@/lib/pdf/pdf-document")

  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const practiceName = "Example Psychology"
  const [practice] = await db.insert(s.practices).values({ practiceName }).returning()
  const practiceId = practice!.practiceId
  const [client] = await db
    .insert(s.clients)
    .values({ practiceId, firstName: "Alex", lastName: "Example" })
    .returning()

  const read = new Map<string, Item[][]>()
  for (const { name, title, clientName, pdf } of await pdfExamples({
    practiceName,
    practiceId,
    clientId: client!.clientId,
  })) {
    const pages = await readPages(pdf)
    read.set(name, pages)
    const top = pages[0]!
    assert.ok(top.some((item) => item.size === 13 && title.startsWith(item.text)), `${name}: its title`)
    assert.ok(wordsOf(top).includes(`Client ${clientName}`), `${name}: whose it is`)

    pages.forEach((items, index) => {
      const where = `${name}, page ${index + 1}`
      const foot = items.filter((item) => item.y < FOOT)
      const body = items.filter((item) => item.y >= FOOT && item.y < 800)
      const [left, right] = foot
      assert.equal(foot.length, 2, `${where}: one foot`)
      assert.ok(left!.text.endsWith(` · ${clientName}`), `${where}: the foot keeps the client's name`)
      assert.ok(title.startsWith(left!.text.split(/…? · /)[0]!), `${where}: the foot says what it is`)
      assert.equal(right!.text, `Page ${index + 1} of ${pages.length}`, where)
      assert.ok(left!.right < right!.x, `${where}: the foot's words don't meet`)

      assert.ok(body.length > 0, `${where}: not an empty page`)
      for (const item of body) {
        assert.ok(item.x >= 49 && item.right <= 546.5, `${where}: inside the margins: ${item.text}`)
        assert.ok(item.y >= 64, `${where}: above the foot: ${item.text}`)
        assert.ok([9, 10, 13].includes(item.size), `${where}: a size of the frame's: ${item.size}`)
      }
      const lowest = Math.min(...body.map((item) => item.y))
      assert.ok(
        body.some((item) => item.y === lowest && (item.font !== "Bold" || item.text === "Dr Pat Test")),
        `${where}: a heading is left alone at the foot`
      )
      const last = body.filter((item) => item.y === lowest).map((item) => item.text).join(" ")
      assert.doesNotMatch(
        last,
        /^(Signs that|Things |Suicide attempt history|Medication supervision$|Crisis plan$|.* results$|A sentence that leads)/i,
        `${where}: a subheading is left alone at the foot`
      )
    })
  }

  // A draft says so on every page, and only a draft.
  const banner = (name: string) =>
    read.get(name)!.map((items) => items.some((item) => item.text === "Draft, for testing only"))
  assert.ok(banner("agreement-draft").length > 1 && banner("agreement-draft").every(Boolean))
  assert.deepEqual(banner("agreement-short"), [false])

  // Nothing recorded is said one way (DP-2). Tables keep their dashes.
  for (const name of ["crisis-plan-empty", "session-note-empty", "treatment-plan-empty"]) {
    const words = wordsOf(read.get(name)!.flat())
    assert.match(words, /Not recorded|None recorded/, name)
    assert.doesNotMatch(words, /None selected|: —|\bDOB\b/, name)
  }
  assert.doesNotMatch(wordsOf(read.get("report-acknowledgement")!.flat()), /Reporting period/)

  assert.match(wordsOf(read.get("session-note")!.flat()), /LRAMP Completed 29 Dec 2026.* A made-up LRAMP summary line\./)
  assert.doesNotMatch(wordsOf(read.get("session-note-empty")!.flat()), /LRAMP|Mental status/)

  // Every item of a very long plan is there once, and a numbered heading stays with its first item.
  const long = read.get("crisis-plan-long")!.flat().map((item) => item.text)
  for (let index = 1; index <= 80; index += 1) {
    assert.equal(long.filter((text) => new RegExp(`^Action ${index}(,|$)`).test(text)).length, index <= 40 ? 3 : 1, `Action ${index}`)
  }
  for (const page of read.get("report-letter")!) {
    for (const heading of page.filter((item) => item.font === "Bold" && /^\d+\.$/.test(item.text))) {
      assert.ok(page.some((item) => item.text === `${heading.text}1.`), `${heading.text} stays with its first item`)
    }
  }

  // Every PDF is in the frame's typeface, which has more than the basic letters.
  for (const [name, pages] of read) {
    for (const item of pages.flat()) assert.match(item.font, /^(Regular|Bold|Italic|Arimo)$/, `${name}: ${item.font}`)
  }
  const letters = "Łukasz Nguyễn Thị Ệ Şahin Ωμέγα Жанна ≥ ≤ → − ½ € ‑"
  const spelt = await readPages(
    await makePdf(
      { title: letters, clientName: letters, top: { kind: "record", practiceName: letters } },
      (pdf) => pdf.text(letters)
    )
  )
  assert.equal(spelt.flat().map((item) => item.text).join(" ").split(letters).length - 1, 6)

  // What the typeface doesn't have is marked as missing, and moves nothing after it.
  const drawnAt = async (words: string) => {
    const [page] = await readPages(
      await makePdf(
        { title: asTyped(words), clientName: words, top: { kind: "record", practiceName: "Example" } },
        (pdf) => {
          pdf.text(`${words} end`)
          pdf.list([`${words} end`])
          pdf.table({ title: null, columns: [{ label: "A", share: 1 }], rows: [{ key: "1", cells: [`${words} end`] }], empty: "" })
        }
      )
    )
    return page!.map((item) => [item.text, Math.round(item.right)])
  }
  for (const [typed, printed] of [
    ["Sent 😀👍🏽 twice", "Sent [not shown] twice"],
    ["Wrote 我最近睡不好", "Wrote [not shown]"],
    ["م and 我", "[not shown] and [not shown]"],
    // A tick must never look like an empty box.
    ["✓ Done ✔ Done ✅ Done ☑ Done", "√ Done √ Done √ Done [√] Done"],
    ["\uf0fc Done \uf0fe Done \uf0a8 To do", "√ Done [√] Done [\u00a0] To do"],
    ["\uf0b7 Word ➤ Point", "• Word • Point"],
    ["⇓ mood ⇒ review ⚠ risk", "↓ mood → review ! risk"],
    ["☐ To do ✗ No ☒ No", "[\u00a0] To do × No [×] No"],
  ] as const) {
    assert.deepEqual(await drawnAt(typed), await drawnAt(printed), typed)
    assert.ok((await drawnAt(typed)).some(([text]) => String(text).replace(/\s/g, " ") === `${printed} end`.replace(/\s/g, " ")), typed)
  }

  // A short table stays on one page, wherever it falls. A long one keeps its headings with a row.
  for (let lines = 25; lines < 50; lines += 1) {
    const pages = await readPages(
      await makePdf(
        { title: "Table", clientName: "Alex Example", top: { kind: "record", practiceName: "Example" } },
        (pdf) => {
          pdf.list(Array.from({ length: lines }, () => "Line"))
          pdf.table({
            title: "Scores",
            columns: [{ label: "Date", share: 1 }],
            rows: [1, 2, 3].map((row) => ({ key: String(row), cells: [`Row ${row}`] })),
            empty: "",
          })
        }
      )
    )
    const holding = pages.filter((items) => items.some((item) => /^(Scores|Date|Row \d)$/.test(item.text)))
    assert.equal(holding.length, 1, `${lines} lines above: a short table is split`)
  }

  // Line breaks from a form, tabs, hidden marks and split accents print as themselves.
  const odd = "Zoe\u0308\u200b one\r\n\u202atwo\rthree\tfour\ufeff\ufe0f\u202c"
  const typed = await readPages(
    await makePdf(
      { title: asTyped(odd), clientName: "Alex Example", top: { kind: "record", practiceName: "Example" } },
      (pdf) => {
        pdf.text(odd)
        pdf.list([odd])
        pdf.notice(odd)
        pdf.table({ title: null, columns: [{ label: "A", share: 1 }], rows: [{ key: "1", cells: [odd] }], empty: "" })
      }
    )
  )
  const typedWords = typed.flat().map((item) => item.text)
  assert.equal(typedWords.filter((text) => text === "Zoë one").length, 5, typedWords.join("|"))
  assert.equal(typedWords.filter((text) => text === "two").length, 5)
  assert.equal(typedWords.filter((text) => text === "three four").length, 5)

  // A letter's empty or blank lines stay empty, and an emptied numbered heading keeps its own line.
  const { renderLetterBodyPdf } = await import("@/lib/reports/render-letter-body-pdf")
  const line = (type: string, text: string, attrs = {}) => ({ type, attrs, content: [{ type: "text", text }] })
  const [letter] = await readPages(
    await makePdf(
      { title: "Letter", clientName: "Alex Example", top: { kind: "record", practiceName: "Example" } },
      (pdf) =>
        renderLetterBodyPdf(pdf, {
          type: "doc",
          content: [
            line("paragraph", "Dear Robin,"),
            line("paragraph", " "),
            line("heading", "", { numbered: true }),
            line("paragraph", "After"),
            line("heading", "", { numbered: true }),
            { type: "orderedList", content: [{ type: "listItem", content: [line("paragraph", "Item")] }] },
          ],
        })
    )
  )
  assert.doesNotMatch(wordsOf(letter!), /Not recorded/)
  const lineOf = (text: string) => letter!.find((item) => item.text === text)!.y
  assert.ok(lineOf("1.") - lineOf("After") > 10, "an emptied heading keeps its line")
  assert.ok(lineOf("2.") - lineOf("2.1.") > 10)
  assert.match(wordsOf(read.get("session-note-empty")!.flat()), /time not recorded/)

  // A whole picture is drawn; one cut short, or of a kind PDFs can't hold, leaves a line to sign on.
  const png =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
  const signed = (image: string) =>
    makePdf(
      { title: "Letter", clientName: "Alex Example", top: { kind: "record", practiceName: "Example" } },
      (pdf) => pdf.signature({ lines: ["Pat"], image })
    )
  const isDrawn = async (image: string) => (await signed(image)).includes("/Subtype /Image")
  assert.equal(await isDrawn(`data:image/png;base64,${png}`), true)
  assert.equal(await isDrawn(`data:image/png;base64,${png.slice(0, 60)}`), false)
  const interlaced = Buffer.from(png, "base64")
  interlaced[28] = 1
  assert.equal(await isDrawn(`data:image/png;base64,${interlaced.toString("base64")}`), false)
  assert.equal(await isDrawn("data:image/webp;base64,UklGRhIAAABXRUJQ"), false)

  // Words with no gaps, a long value and a picture that can't be read still fit and still make a PDF.
  const hard = await readPages(
    await makePdf(
      {
        title: "Hard words",
        clientName: "N".repeat(200),
        details: [{ label: "Value", value: "word ".repeat(900) }],
        top: { kind: "letter", practice: [], recipient: [], date: null },
      },
      (pdf) => {
        pdf.heading("H ".repeat(90))
        pdf.text("x".repeat(3000))
        pdf.list([["y".repeat(400)].join(""), ""])
        pdf.notice("q".repeat(9000))
        pdf.sideBySide({ title: "One", items: ["z".repeat(200)] }, { title: "Two", items: [] })
        pdf.signature({ lines: [], image: "data:image/png;base64,bm90IGEgcGljdHVyZQ==" })
        pdf.heading("Last words")
      }
    )
  )
  const all = hard.flat().map((item) => item.text).join("")
  assert.equal((all.match(/x/g) ?? []).length, 3000, "no letter is lost")
  assert.equal((all.match(/q/g) ?? []).length, 9000)
  assert.ok(hard.flat().every((item) => item.right <= 546.5), "inside the margins")
  assert.ok(all.includes("Last words"), "a heading with nothing under it is still drawn")
  assert.ok(hard.every((items) => items.filter((item) => item.y < FOOT).length === 2))

  console.log("pdf-documents.db.selftest.ts: ok")
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
