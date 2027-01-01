/**
 * Guard (PG-12): Notifications and the communications history can't disagree, because only
 * `loadCommunications` decides what is new. The email guard already stops anything else
 * listing what was sent. No exceptions for a page. Plants stay in memory.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const HISTORY = "lib/communications/load.ts"

/** Marking something as opened is the only other use of this column. */
const SEEN = "lib/onboarding/notices.ts"

export function checkHistory(rel: string, source: string): string[] {
  if (rel === HISTORY) return []
  const hits = new Set<string>()
  visit(parseSource(rel, source).sf, (node) => {
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && node.text === "noticeSeenAt" && rel !== SEEN) {
      hits.add(`${rel}: works out what is new itself; use loadCommunications or loadNotices`)
    }
  })
  return [...hits]
}

// Planted: a page, and a loader, with their own idea of what is new.
const broken = [
  checkHistory("app/dashboard/page.tsx", `db.select().from(assessmentInstances).where(isNull(assessmentInstances.noticeSeenAt))`),
  checkHistory("lib/dashboard/load.ts", `import { assessmentInstances as a } from "@/db/schema"\nexport const fresh = isNull(a["noticeSeenAt"])`),
]
for (const hits of broken) assert.equal(hits.length, 1, "a planted second list is caught")
assert.deepEqual(checkHistory("app/communications/page.tsx", `const first = await findList("communicationHistory", { count: 50 })`), [])

const offenders: string[] = []
const seen = new Set<string>()
for (const rel of walkRepoFiles(["app", "components", "lib"], [".ts", ".tsx"])) {
  if (/\.selftest\.tsx?$/.test(rel)) continue
  seen.add(rel)
  offenders.push(...checkHistory(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
for (const rel of [HISTORY, SEEN]) assert.ok(seen.has(rel), `${rel} has moved: update this guard`)
assert.deepEqual(offenders, [], `Communications guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("communications-guard.selftest.ts: ok")
