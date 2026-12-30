/**
 * Guard: every typed page is registered; NV-2 default parents; no returnTo-era back API.
 * See design guide section 13 (NV-8).
 */

import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

import {
  listRegistryEntries,
  listRegistryKeys,
  matchRegistryKey,
  type PageRegistryKey,
} from "@/lib/navigation/page-registry"
import {
  isAllowedLink,
  isAlwaysAllowedLinkDestination,
  isFormType,
  parentRuleFor,
  type PageType,
} from "@/lib/navigation/page-types"
import {
  readBackArrowBaseline,
  snapshotBackArrows,
} from "@/lib/navigation/back-arrows-snapshot"

const REPO_ROOT = join(import.meta.dirname, "../..")

const EXCLUDED_PAGE_PATHS = new Set([
  "app/page.tsx",
  "app/login/page.tsx",
  // Client page (CP). /q/[token] only opens a link (route handler, PV-11).
  "app/q/page.tsx",
  "app/clients/[client_id]/intake-interview/page.tsx",
])

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public") continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkFiles(full, out)
      continue
    }
    out.push(full)
  }
  return out
}

function routeFromPageFile(rel: string): string {
  // app/clients/[client_id]/page.tsx → /clients/[client_id]
  const without = rel
    .replace(/^app/, "")
    .replace(/\/page\.tsx$/, "")
  return without === "" ? "/" : without
}

function findAppPages(): { rel: string; route: string }[] {
  const appDir = join(REPO_ROOT, "app")
  return walkFiles(appDir)
    .filter((f) => f.endsWith("/page.tsx") || f.endsWith("\\page.tsx"))
    .map((full) => {
      const rel = relative(REPO_ROOT, full).replace(/\\/g, "/")
      return { rel, route: routeFromPageFile(rel) }
    })
}

// --- 1 & 2: pages ↔ registry ---
{
  const pages = findAppPages()
  const registryKeys = new Set(listRegistryKeys())

  for (const { rel, route } of pages) {
    if (EXCLUDED_PAGE_PATHS.has(rel)) continue
    assert.ok(
      registryKeys.has(route as PageRegistryKey),
      `Page ${rel} (route ${route}) has no registry entry (NV-8)`
    )
  }

  const pageRoutes = new Set(
    pages
      .filter((p) => !EXCLUDED_PAGE_PATHS.has(p.rel))
      .map((p) => p.route)
  )
  for (const key of listRegistryKeys()) {
    assert.ok(
      pageRoutes.has(key),
      `Registry entry ${key} has no matching app/**/page.tsx`
    )
  }
}

// --- 3: default parent type matches NV-2 (with † exceptions) ---
{
  const sampleData = {
    clientId: "00000000-0000-0000-0000-000000000001",
    clientName: "Sample Client",
    appointmentId: "appt",
    appointmentDate: "2026-11-12",
    sessionNoteId: "note",
    sessionNoteDate: "2026-11-12",
    resultId: "res",
    resultDate: "2026-11-12",
    reportId: "rep",
    reportDate: "2026-11-12",
    claimId: "claim",
    approvalId: "approval",
    professionalId: "pro",
    professionalName: "Dr Sample",
    organisationId: "org",
    organisationName: "Sample Org",
    typeId: "type",
    typeName: "Standard",
    assessmentCode: "phq9",
    assessmentName: "PHQ-9",
    planId: "plan",
    membershipId: "mem",
    contactId: "contact",
    templateId: "tmpl",
    queryClientId: "00000000-0000-0000-0000-000000000001",
  }

  for (const entry of listRegistryEntries()) {
    const parent = entry.defaultParent(sampleData)
    if (!parent) {
      assert.ok(
        entry.type === "overview:home" ||
          entry.type === "overview:calendar" ||
          entry.type === "list:practice-find" ||
          entry.type === "list:practice-reference" ||
          entry.menuEntity === true,
        `${entry.route}: missing default parent but type ${entry.type} requires one`
      )
      continue
    }

    const parentPath = parent.href.split("?")[0] ?? parent.href
    const parentKey = matchRegistryKey(parentPath)
    assert.ok(
      parentKey,
      `${entry.route}: default parent href ${parent.href} matches no registry page`
    )
    const parentEntry = listRegistryEntries().find((e) => e.route === parentKey)!
    const parentType: PageType = parentEntry.type
    const rule = parentRuleFor(entry.type, {
      formMode: entry.formMode,
      menuEntity: entry.menuEntity,
    })

    const allowed =
      rule.defaultParentTypes.includes(parentType) ||
      // New form may default to a list / entity / record the created item hangs from.
      (entry.formMode === "new" && rule.alsoAllowed.includes(parentType))

    if (!allowed) {
      assert.ok(
        entry.knownGapDefaultParent,
        `${entry.route}: default parent type "${parentType}" is not allowed by NV-2 for "${entry.type}"` +
          ` (mark knownGapDefaultParent if this is a † interim from 13B)`
      )
    }

    assert.notEqual(
      parent.label.trim(),
      "← Back",
      `${entry.route}: bare "← Back" label (NV-5)`
    )
    assert.ok(
      parent.label.startsWith("← Back to "),
      `${entry.route}: label must be "← Back to …" (NV-5), got ${parent.label}`
    )
  }
}

// --- 3b: NV-7 links into pages with no back arrow are always allowed ---
{
  assert.equal(isAlwaysAllowedLinkDestination("overview:home"), true)
  assert.equal(isAlwaysAllowedLinkDestination("list:practice-find"), true)
  assert.equal(
    isAlwaysAllowedLinkDestination("details:entity", { menuEntity: true }),
    true
  )
  assert.equal(isAlwaysAllowedLinkDestination("details:entity"), false)
  assert.equal(isAlwaysAllowedLinkDestination("details:record"), false)

  // Any source type may link into Overview / practice lists / menu entity.
  for (const source of [
    "details:entity",
    "details:record",
    "details:section",
    "list:client-find",
    "form",
    "assessment:fill",
  ] as const) {
    assert.equal(isAllowedLink("overview:home", source), true, `link ${source}→overview:home`)
    assert.equal(
      isAllowedLink("list:practice-find", source),
      true,
      `link ${source}→list:practice-find`
    )
    assert.equal(
      isAllowedLink("details:entity", source, { menuEntity: true }),
      true,
      `link ${source}→menu entity`
    )
  }

  // Entity→entity still allowed as a parent (NV-2), so as a link too.
  assert.equal(isAllowedLink("details:entity", "details:entity"), true)
}

// --- 3c: Edit emergency contact defaults to Client (NV-2 Edit / entity) ---
{
  const entry = listRegistryEntries().find(
    (e) =>
      e.route ===
      "/clients/[client_id]/emergency-contacts/[contact_id]/edit"
  )
  assert.ok(entry)
  const parent = entry!.defaultParent({
    clientId: "client-a",
    clientName: "Ada Client",
  })
  assert.equal(parent?.href, "/clients/client-a")
  const rule = parentRuleFor("form", { formMode: "edit" })
  assert.ok(rule.defaultParentTypes.includes("details:entity"))
}

// --- baseline: all 78 routes match the snapshot taken before the labels changed ---
{
  const baseline = readBackArrowBaseline()
  const live = snapshotBackArrows()
  assert.equal(Object.keys(baseline).length, 78, "baseline must hold 78 routes")
  /** Pages added since. */
  const added = ["/clients/[client_id]/session-notes/new"]
  assert.deepEqual(
    Object.keys(live).filter((route) => !(route in baseline)),
    added,
    "a page added since the baseline is listed here"
  )
  for (const route of Object.keys(baseline)) {
    assert.deepEqual(
      live[route],
      baseline[route],
      `${route}: back arrow no longer matches the baseline`
    )
  }
  const brokenBaseline = { ...baseline["/dashboard"]!, hasBackArrow: true }
  assert.notDeepEqual(brokenBaseline, live["/dashboard"])
  console.log("broken baseline mismatch: /dashboard hasBackArrow flipped")
}

// --- old type names must not remain as page types ---
{
  const oldNames = ["home", "main-list", "entity", "sub-list", "section", "record", "record-form", "guided-form"]
  for (const entry of listRegistryEntries()) {
    assert.equal(
      oldNames.includes(entry.type as string),
      false,
      `${entry.route}: old page type ${entry.type}`
    )
  }
  const brokenOld = `type: "main-list"`
  assert.ok(/type: "(home|main-list|entity|sub-list|section|record|record-form|guided-form)"/.test(brokenOld))
  console.log("broken old page type:", brokenOld)
  void isFormType
}

{
  const brokenBack = `export function go() { router.back() }`
  const correctBack = `export function go() { return "/clients" }`
  assert.ok(/\brouter\.back\s*\(/.test(brokenBack), "router.back must be reported")
  assert.equal(/\brouter\.back\s*\(/.test(correctBack), false)
  console.log("broken router.back:", "router.back(")
}

// --- 4: no router.back / history.back / old BackButton props ---
{
  const roots = [join(REPO_ROOT, "app"), join(REPO_ROOT, "components")]
  const files = roots.flatMap((dir) =>
    walkFiles(dir).filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"))
  )

  const banned = [
    { re: /\brouter\.back\s*\(/, msg: "router.back(" },
    { re: /\bhistory\.back\s*\(/, msg: "history.back(" },
    { re: /\bfallbackHref\s*=/, msg: "fallbackHref=" },
    {
      // BackButton … label=  (not other components)
      re: /<BackButton\b[^>]*\blabel\s*=/,
      msg: "BackButton label=",
    },
  ]

  const violations: string[] = []
  for (const full of files) {
    const rel = relative(REPO_ROOT, full).replace(/\\/g, "/")
    // The guard itself and docs may mention these.
    if (rel.includes("page-registry-guard.selftest.ts")) continue
    if (rel.includes("parent-memory.selftest.ts")) continue
    // The one part that asks before leaving works with the browser's own Back (FM-17).
    if (rel.startsWith("components/shared/leaving/")) continue
    const text = readFileSync(full, "utf8")
    for (const { re, msg } of banned) {
      if (re.test(text)) {
        violations.push(`${rel}: ${msg}`)
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Forbidden back navigation patterns (NV-3.7 / NV-8):\n${violations.join("\n")}`
  )
}

// --- client link routes (PV-11): /q is the client page; /q/[token] only opens a link ---
{
  assert.equal(
    existsSync(join(REPO_ROOT, "app/q/page.tsx")),
    true,
    "app/q/page.tsx is the client page"
  )
  assert.equal(
    existsSync(join(REPO_ROOT, "app/q/[token]/route.ts")),
    true,
    "app/q/[token]/route.ts opens a client link"
  )
  assert.equal(
    existsSync(join(REPO_ROOT, "app/q/[token]/page.tsx")),
    false,
    "app/q/[token]/page.tsx must not exist; the token route only opens a link"
  )
}

// --- retired appointment form pages redirect into the shared panel (IN.4a) ---
{
  const newPage = readFileSync(
    join(REPO_ROOT, "app/appointments/new/page.tsx"),
    "utf8"
  )
  assert.ok(
    newPage.includes("redirect(") &&
      newPage.includes("newAppointmentPanelHref"),
    "/appointments/new must redirect to the calendar panel"
  )
  const editPage = readFileSync(
    join(REPO_ROOT, "app/appointments/[appointment_id]/edit/page.tsx"),
    "utf8"
  )
  assert.ok(
    editPage.includes("redirect(") &&
      editPage.includes("editAppointmentPanelHref"),
    "/appointments/[appointment_id]/edit must redirect to the appointment panel"
  )
}

console.log("page-registry-guard.selftest.ts: ok")
