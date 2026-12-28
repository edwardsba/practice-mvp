/**
 * Guard (PG-4): long wording stays inside a card.
 * Fails by default. Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectJsxElements,
  parseSource,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const MUST_SHRINK = new Set([
  "h2",
  "h3",
  "CardTitle",
  "CardHeader",
  "CardContent",
  "FoldBody",
])

const MUST_STAY = new Set([
  "SectionNumberBadge",
  "SectionStatusPill",
  "CardCorner",
  "ChevronDown",
])

function classText(classes: string[]): string {
  return classes.join(" ")
}

export function checkCardWordingSource(rel: string, source: string): string[] {
  if (!rel.startsWith("components/shared/section-card/")) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  for (const element of collectJsxElements(parsed)) {
    const classes = classText(element.classNames)
    const nearby = source.slice(
      Math.max(0, source.indexOf(`<${element.localName}`) ),
      source.indexOf(`<${element.localName}`) + 500,
    )
    const readable = `${classes} ${element.classNameUnknown ? nearby : ""}`
    if (MUST_SHRINK.has(element.realName) && !readable.includes("min-w-0")) {
      hits.push(`${rel}: ${element.realName} may shrink`)
    }
    if (element.realName === "span" && readable.includes("truncate") && !readable.includes("min-w-0")) {
      hits.push(`${rel}: a summary may shrink`)
    }
    const grows = /(^|\s)(flex-1|grow|flex-\[1_)/.test(readable)
    if (element.realName === "span" && readable.includes("basis-0") && !grows) {
      hits.push(`${rel}: a summary can't grow`)
    }
    if (
      rel.endsWith("folding-card.tsx") &&
      !rel.endsWith("funding-folding-card.tsx") &&
      element.realName === "span" &&
      element.attributes.has("data-fold-summary") &&
      !grows
    ) {
      hits.push(`${rel}: a summary can't grow`)
    }
    if (
      element.realName === "span" &&
      readable.includes("font-semibold") &&
      readable.includes("flex-1") &&
      !readable.includes("min-w-0")
    ) {
      hits.push(`${rel}: a title may shrink`)
    }
    if (MUST_STAY.has(element.realName) && element.realName !== "CardCorner" && !readable.includes("shrink-0")) {
      hits.push(`${rel}: ${element.realName} stays visible`)
    }
    if (source.includes("Not asked") && !source.includes('shrink-0 text-xs text-muted-foreground">Not asked')) {
      hits.push(`${rel}: Not asked stays visible`)
    }
    if (
      rel.endsWith("card-group.tsx") &&
      element.realName === "div" &&
      source.includes("{corner}") &&
      nearby.includes("{corner}") &&
      !readable.includes("shrink-0")
    ) {
      hits.push(`${rel}: a group's action stays visible`)
    }
  }
  if (
    rel.endsWith("card-group.tsx") &&
    source.includes("{corner}") &&
    !source.includes('className="shrink-0"')
  ) {
    hits.push(`${rel}: a group's action stays visible`)
  }
  return [...new Set(hits)]
}

function caught(source: string, needle: string) {
  const hits = checkCardWordingSource("components/shared/section-card/broken.tsx", source)
  assert.ok(hits.some((hit) => hit.includes(needle)), `${needle}: ${hits.join(" | ")}`)
  console.log(`broken ${needle}:`, hits.join(" | "))
}

caught(`export function Fold() { return <h2>Title</h2> }`, "may shrink")
caught(
  `export function Fold() { return <span className="max-w-[45%] truncate">Summary</span> }`,
  "may shrink",
)
caught(`export function Fold() { return <ChevronDown className="size-4" /> }`, "stays visible")
caught(
  `export function Fold() { return <span className="min-w-0 shrink-[999] basis-0 truncate">Summary</span> }`,
  "can't grow",
)
{
  const hits = checkCardWordingSource(
    "components/shared/section-card/folding-card.tsx",
    `export function Fold() { return <span data-fold-summary="" className="@container min-w-0 shrink">Summary</span> }`,
  )
  assert.ok(hits.some((hit) => hit.includes("can't grow")), `summary without grow: ${hits.join(" | ")}`)
  console.log("broken summary without grow:", hits.join(" | "))
}
{
  const hits = checkCardWordingSource(
    "components/shared/section-card/card-group.tsx",
    `export function CardGroup({ corner }: { corner?: unknown }) { return <div>{corner ? <div>{corner}</div> : null}</div> }`,
  )
  assert.ok(hits.some((hit) => hit.includes("stays visible")), `action wrapper: ${hits.join(" | ")}`)
  console.log("broken group action without shrink-0:", hits.join(" | "))
}
{
  const current = readFileSync(join(REPO_ROOT, "components/shared/section-card/card-group.tsx"), "utf8")
  const stripped = current.replace('className="shrink-0"', 'className=""')
  const hits = checkCardWordingSource("components/shared/section-card/card-group.tsx", stripped)
  assert.ok(hits.some((hit) => hit.includes("stays visible")), `shrink-0 gap: ${hits.join(" | ")}`)
  console.log("broken shrink-0 on a group's action:", hits.join(" | "))
}

const failures: string[] = []
for (const rel of walkRepoFiles(["components/shared/section-card"])) {
  failures.push(...checkCardWordingSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
const corner = readFileSync(join(REPO_ROOT, "components/shared/card-corner/card-corner.tsx"), "utf8")
if (!corner.includes("shrink-0")) failures.push("components/shared/card-corner/card-corner.tsx: CardCorner stays visible")
assert.deepEqual(failures, [], failures.join("\n"))
console.log("card-wording-guard.selftest.ts: ok")
