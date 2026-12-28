/**
 * Guard (CL-1): colour classes, hex values and painted styles come from
 * lib/ui/status-colours.ts. Reads code with the shared TypeScript tools (GU-10).
 *
 * PDF and email generators keep their own colours, because they can't use
 * classes. They are left out by folder: lib/email/, and the PDF generator files
 * named below. The reason is written once here.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectAllStringParts,
  collectImports,
  parseSource,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const AGENTS_HINT = 'Read AGENTS.md — "Colours: one meaning each."'

const ALLOWLIST: Record<string, string> = {
  "lib/ui/status-colours.ts": "Single source of status colour class strings",
  "lib/ui/status-colours-guard.selftest.ts": "This guard (may mention palette families in patterns)",
}

/** PDF and email generators cannot use classes. Left out by folder / generator path. */
const GENERATOR_SKIP = [
  "lib/email/",
  "lib/reports/generate-pdf.ts",
  "lib/reports/generate-sage-sr-diagnostic-pdf.ts",
  "lib/reports/render-letter-body-pdf.ts",
  "lib/crisis-plan/pdf-document.ts",
  "lib/crisis-plan/generate-pdf.ts",
  "lib/pdf/draw-score-table.ts",
  "lib/session-notes/generate-pdf.ts",
  "lib/treatment-plans/generate-pdf.ts",
  "lib/agreement/generate-agreement-pdf.ts",
]

const PALETTE_FAMILIES =
  "amber|yellow|orange|green|emerald|lime|teal|red|rose|blue|sky|indigo|cyan|violet|purple|fuchsia|pink|gray|grey|slate|zinc|stone|neutral"

const COLOUR_CLASS = new RegExp(
  `\\b(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline|decoration|shadow|accent|caret)-(?:(?:${PALETTE_FAMILIES})(?:-\\d{2,3})?|black|white)(?:\\/\\d{1,3})?\\b`
)

const HEX_CLASS = /\[[^\]]*#[0-9a-fA-F]{3,8}[^\]]*\]/
const RGB = /\brgba?\(/
const HEX_VALUE = /#[0-9a-fA-F]{3,8}\b/
const NAMED_COLOUR =
  /^(?:red|blue|green|black|white|gray|grey|orange|yellow|purple|pink|amber|violet|cyan|magenta)$/i

export function checkColourSource(rel: string, source: string, options?: { greys?: boolean }): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (ALLOWLIST[rel]) return []
  if (rel.endsWith(".selftest.ts")) return []
  if (GENERATOR_SKIP.some((prefix) => rel === prefix || rel.startsWith(prefix))) return []

  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const greys = options?.greys ?? false
  const parts = collectAllStringParts(parsed)

  for (const part of parts) {
    const classHit = part.match(COLOUR_CLASS)
    if (classHit) {
      for (const token of classHit) {
        const isGrey =
          /(?:gray|grey|slate|zinc|stone|neutral|black|white)/.test(token) &&
          !/(?:amber|yellow|orange|green|emerald|lime|teal|red|rose|blue|sky|indigo|cyan|violet|purple|fuchsia|pink)/.test(
            token
          )
        if (isGrey && !greys) continue
        hits.push(`${rel}: ${token}`)
      }
    }
    if (greys && (HEX_CLASS.test(part) || HEX_VALUE.test(part))) hits.push(`${rel}: hex colour`)
    for (const token of part.split(/\s+/)) {
      const bare = token.includes(":") ? token.slice(token.lastIndexOf(":") + 1) : token
      const bracket = bare.match(/-\[(.+)\]$/)
      const inner = bracket?.[1] ?? ""
      if (
        bracket &&
        /^(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline|decoration|shadow|accent|caret)-\[/.test(bare) &&
        !/^-?[\d.]+(?:px|rem|em|%|vh|vw|ch)?$/.test(inner)
      ) {
        hits.push(`${rel}: colour in square brackets`)
      }
    }
    if (RGB.test(part)) hits.push(`${rel}: rgb colour`)
  }

  visit(parsed.sf, (node) => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === "style" && node.initializer) {
      const text = node.initializer.getText(parsed.sf)
      if (/\b(?:color|background|backgroundColor|fill|stroke|borderColor)\b/.test(text)) {
        hits.push(`${rel}: style colour`)
      }
      if (ts.isJsxExpression(node.initializer) && node.initializer.expression && ts.isIdentifier(node.initializer.expression)) {
        const init = node.initializer.expression
        visit(parsed.sf, (inner) => {
          if (
            ts.isVariableDeclaration(inner) &&
            ts.isIdentifier(inner.name) &&
            inner.name.text === init.text &&
            inner.initializer &&
            /\b(?:color|background|backgroundColor|fill|stroke|borderColor)\b/.test(inner.initializer.getText(parsed.sf))
          ) {
            hits.push(`${rel}: style colour`)
          }
        })
      }
    }
    if (
      ts.isJsxAttribute(node) &&
      ts.isIdentifier(node.name) &&
      (node.name.text === "fill" || node.name.text === "stroke" || node.name.text === "color") &&
      node.initializer
    ) {
      const text = node.initializer.getText(parsed.sf)
      if (RGB.test(text) || HEX_VALUE.test(text) || NAMED_COLOUR.test(text.replace(/['"{}]/g, ""))) {
        hits.push(`${rel}: painted ${node.name.text}`)
      }
    }
  })

  // Keep catching a palette class even when it sits in a comment-free string the
  // class collector missed, by reading every string the parser found.
  void collectImports
  return [...new Set(hits)]
}

const brokenGray = `export function F() { return <p className="text-gray-500" /> }`
const brokenNeutral = `export function F() { return <p className="bg-neutral-100" /> }`
const brokenBlack = `export function F() { return <p className="bg-black" /> }`
const brokenWhite = `export function F() { return <p className="text-white" /> }`
const brokenHex = `export function F() { return <p className="text-[#ff0000]" /> }`
const brokenStyle = `export function F() { return <p style={{ color: "red" }} /> }`
const brokenRgb = `export function F() { return <svg fill="rgb(255,0,0)" /> }`
const brokenDivide = `export function F() { return <p className="divide-red-500" /> }`
const brokenOutline = `export function F() { return <p className="outline-amber-300" /> }`
const brokenDecoration = `export function F() { return <p className="decoration-blue-700" /> }`
const brokenShadow = `export function F() { return <p className="shadow-red-500" /> }`
const brokenPalette = `export function F() { return <p className="text-amber-950" /> }`
const brokenOklch = `export function F() { return <p className="text-[oklch(0.5_0.2_20)]" /> }`
const brokenStyleConst = `const s = { backgroundColor: "tomato" }; export function F() { return <p style={s} /> }`
const correct = `export function F() { return <p className="text-muted-foreground" /> }`

const greyOpts = { greys: true }
assert.ok(checkColourSource("components/broken.tsx", brokenGray, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenNeutral, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenBlack, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenWhite, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenHex, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenStyle, greyOpts).some((h) => h.includes("style")))
assert.ok(checkColourSource("components/broken.tsx", brokenRgb, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenDivide, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenOutline, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenDecoration, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenShadow, greyOpts).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenPalette).length > 0)
assert.ok(checkColourSource("components/broken.tsx", brokenOklch, greyOpts).some((hit) => hit.includes("square brackets")))
assert.ok(checkColourSource("components/broken.tsx", brokenStyleConst, greyOpts).some((hit) => hit.includes("style")))
assert.deepEqual(checkColourSource("components/ok.tsx", correct, greyOpts), [])

console.log("broken text-gray-500:", checkColourSource("components/broken.tsx", brokenGray, greyOpts).join(" | "))
console.log("broken bg-neutral-100:", checkColourSource("components/broken.tsx", brokenNeutral, greyOpts).join(" | "))
console.log("broken bg-black:", checkColourSource("components/broken.tsx", brokenBlack, greyOpts).join(" | "))
console.log("broken text-white:", checkColourSource("components/broken.tsx", brokenWhite, greyOpts).join(" | "))
console.log("broken hex class:", checkColourSource("components/broken.tsx", brokenHex, greyOpts).join(" | "))
console.log("broken style colour:", checkColourSource("components/broken.tsx", brokenStyle, greyOpts).join(" | "))
console.log("broken rgb fill:", checkColourSource("components/broken.tsx", brokenRgb, greyOpts).join(" | "))
console.log("broken divide colour:", checkColourSource("components/broken.tsx", brokenDivide, greyOpts).join(" | "))
console.log("broken outline colour:", checkColourSource("components/broken.tsx", brokenOutline, greyOpts).join(" | "))
console.log("broken decoration colour:", checkColourSource("components/broken.tsx", brokenDecoration, greyOpts).join(" | "))
console.log("broken shadow colour:", checkColourSource("components/broken.tsx", brokenShadow, greyOpts).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkColourSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8"), { greys: true }))
}

assert.deepEqual(
  offenders,
  [],
  `Tailwind palette colour classes outside status-colours.ts:\n${offenders
    .map((f) => `  - ${f}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log("ok — no unexpected palette colour classes under app/, components/, or lib/")

for (const [path, reason] of Object.entries(ALLOWLIST)) {
  assert.ok(reason.trim().length > 0, `allow-list reason required for ${path}`)
}
console.log(`ok — allow-list has ${Object.keys(ALLOWLIST).length} entries with reasons`)
console.log("\nstatus-colours-guard.selftest.ts: ok")
