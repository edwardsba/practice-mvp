/**
 * Every PDF the app makes, drawn and read back (DP-9): the same frame on every
 * page, nothing outside it, no heading left alone, and nothing cut off.
 */

import assert from "node:assert/strict"

import { startTestDb } from "@/lib/testing/real-db"

type Item = { text: string; x: number; y: number; right: number; size: number }

async function readPages(pdf: Buffer): Promise<Item[][]> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs")
  const doc = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise
  const pages: Item[][] = []
  for (let number = 1; number <= doc.numPages; number += 1) {
    const content = await (await doc.getPage(number)).getTextContent()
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
    assert.ok(top.some((item) => item.size === 18 && title.startsWith(item.text)), `${name}: its title`)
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
        assert.ok([10, 11, 13, 18].includes(item.size), `${where}: a size of the frame's: ${item.size}`)
      }
      const lowest = Math.min(...body.map((item) => item.y))
      assert.ok(
        body.every((item) => item.y > lowest || item.size !== 13),
        `${where}: a heading is left alone at the foot`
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

  // Every item of a very long plan is there once, and a numbered heading stays with its first item.
  const long = read.get("crisis-plan-long")!.flat().map((item) => item.text)
  for (let index = 1; index <= 80; index += 1) {
    assert.equal(long.filter((text) => new RegExp(`^Action ${index}(,|$)`).test(text)).length, index <= 40 ? 3 : 1, `Action ${index}`)
  }
  for (const page of read.get("report-letter")!) {
    for (const heading of page.filter((item) => item.size === 13 && /^\d+\.$/.test(item.text))) {
      assert.ok(page.some((item) => item.text === `${heading.text}1.`), `${heading.text} stays with its first item`)
    }
  }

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
        pdf.sideBySide({ title: "One", items: ["z".repeat(200)] }, { title: "Two", items: [] })
        pdf.signature({ lines: [], image: "data:image/png;base64,bm90IGEgcGljdHVyZQ==" })
        pdf.heading("Last words")
      }
    )
  )
  const all = hard.flat().map((item) => item.text).join("")
  assert.equal((all.match(/x/g) ?? []).length, 3000, "no letter is lost")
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
