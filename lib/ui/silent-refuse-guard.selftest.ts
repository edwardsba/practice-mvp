/**
 * Guard (MS-2): a submit that stops and says nothing fails.
 * Fails by default. No exceptions. Plants stay in memory.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  parseSource,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

function isSelftest(rel: string): boolean {
  return rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")
}

function mentionsMessage(text: string): boolean {
  return /\b(setError|setRefuseError|set[A-Z]\w*Error|setDateOfBirthError)\b/.test(text)
}

function silentReturns(body: string): boolean {
  if (!/preventDefault\s*\(/.test(body) && !/return false/.test(body)) {
    // SaveForm callers return false instead of preventDefault.
  }
  const returns = [...body.matchAll(/\breturn\b([^;\n}]*)/g)]
  if (returns.length === 0 && /\breturn\s*$/.test(body.trim())) return !mentionsMessage(body)
  for (const match of returns) {
    const value = match[1]!.trim()
    if (value === "" || value === "false") {
      const before = body.slice(0, match.index)
      const block = before.slice(Math.max(0, before.lastIndexOf("{") ))
      const nearby = body.slice(Math.max(0, (match.index ?? 0) - 180), match.index)
      if (/\b(busy|pending|saving|loading)\b/.test(nearby)) continue
      if (!mentionsMessage(block) && !mentionsMessage(nearby)) {
        return true
      }
    }
  }
  return false
}

export function checkSilentRefuseSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel) || isSelftest(rel) || rel === "components/shared/save-form.tsx") return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === "onSubmit") {
      const init = node.initializer
      if (init && ts.isJsxExpression(init) && init.expression) {
        const text = init.expression.getText()
        if (silentReturns(text)) hits.push(`${rel}: submit stops without a message`)
      }
    }
    if (
      ts.isFunctionDeclaration(node) &&
      node.name?.text &&
      /submit/i.test(node.name.text) &&
      node.body
    ) {
      const text = node.body.getText()
      if (/preventDefault\s*\(/.test(text) && silentReturns(text)) {
        hits.push(`${rel}: submit stops without a message`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return [...new Set(hits)]
}

const PLANTS = [
  {
    name: "names return",
    rel: "components/broken.tsx",
    source: `export function P() { return <form onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return }} /> }`,
  },
  {
    name: "spaces return false",
    rel: "components/broken.tsx",
    source: `export function P() { return <SaveForm onSubmit={() => { if (!firstName.trim()) return false }} /> }`,
  },
  {
    name: "canSave return",
    rel: "components/broken.tsx",
    source: `export function P() { return <form onSubmit={(event) => { event.preventDefault(); if (!canSave) return; void save() }} /> }`,
  },
  {
    name: "handleSubmit silent",
    rel: "components/broken.tsx",
    source: `export function P() { function handleSubmit(event: { preventDefault(): void }) { event.preventDefault(); if (!ok) return } return null }`,
  },
]

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkSilentRefuseSource(plant.rel, plant.source)
  if (!hits.some((hit) => hit.includes("without a message"))) missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)

const allowed = checkSilentRefuseSource(
  "components/broken.tsx",
  `export function P() { return <SaveForm onSubmit={() => { if (!name.trim()) { setRefuseError(namesRequired()); return false } }} /> }`,
)
assert.deepEqual(allowed, [], "a refused save that says why is allowed")

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkSilentRefuseSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log("silent-refuse-guard.selftest.ts: ok")
