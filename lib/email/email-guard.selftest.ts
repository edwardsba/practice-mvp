/**
 * Guard (PN-8): one function sends every email and keeps its copy. No other file
 * talks to a mail service, and only named files read the copies.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  EMAIL_TYPES,
  emailTypeName,
  emailWordsForScreen,
  windowEmailType,
  withoutClientLinks,
} from "@/lib/email/email-types"
import { PROTECTED_TEMPLATE_KEYS } from "@/lib/email/templates"
import {
  parseSource,
  REPO_ROOT,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const SENDER = "lib/email/send-email.ts"
const MAIL_CLIENT = "lib/email/resend.ts"

/** The only files that may name the table of kept emails. None but the sender adds to it. */
const READS_COPIES: Record<string, string> = {
  "lib/communications/load.ts": "the one communications history (PG-12)",
  "lib/documents/documents.ts": "says who has each version of a document",
  "lib/appointments/first-appointment.ts": "asks whether a Welcome email went",
  "lib/appointments/cascade-delete.ts": "unlinks a deleted appointment's questionnaire",
}

const MAIL_PACKAGE = /mail|smtp|resend|sendgrid|postmark|sparkpost|brevo|sendinblue|client-ses/i
const MAIL_ADDRESS = /api\.[\w.]*(resend|sendgrid|postmark|mailgun|mailchimp|mandrill|brevo)[\w.]*|\bemail(-smtp)?\.[\w-]+\.amazonaws/i

/** The name in quotes after from, import( or require(. */
function modulesNamed(source: string): string[] {
  return [...source.matchAll(/(?:from|import|require)\s*\(?\s*["'`]([^"'`]+)["'`]/g)].map((match) => match[1]!)
}

function emailFaults(rel: string, source: string, used = new Set<string>()): string[] {
  const faults: string[] = []
  if (rel === SENDER) return faults
  if (rel === MAIL_CLIENT) {
    return /\.\s*(send|create|batch|emails)\b/.test(source) ? [`${rel}: only makes the client; it never sends`] : []
  }
  const modules = modulesNamed(source)
  for (const name of modules) {
    if (/(^|\/)resend$/.test(name) || (!/^[@~.]?\//.test(name) && MAIL_PACKAGE.test(name))) {
      faults.push(`${rel}: talks to a mail service itself; use sendClientEmail`)
    }
  }
  if (MAIL_ADDRESS.test(source) || /\bgetResendClient\b/.test(source) || /\bbatch\??\.send\b/.test(source) || /\bemails(\?\.|\.|["']\]\.?)\s*(send|create|batch)\b/.test(source)) {
    faults.push(`${rel}: sends an email itself; use sendClientEmail`)
  }

  const parsed = parseSource(rel, source)
  let namesTable =
    /\b(into|update|from|join)\s+["']?(public["']?\.["']?)?communications\b/i.test(source) ||
    /\.from\(\s*["'`]communications["'`]/.test(source) ||
    /\bquery\??\.communications\b/.test(source)
  // With the schema in hand, any mention of the table counts, however it's reached.
  if (modules.some((name) => /(^|\/)db\/schema/.test(name))) {
    visit(parsed.sf, (node) => {
      if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && node.text === "communications") namesTable = true
    })
  }
  if (!namesTable) return faults
  if (!READS_COPIES[rel]) {
    faults.push(`${rel}: uses the kept emails itself; use sendClientEmail, or list why it reads them`)
  } else {
    used.add(rel)
    if (/\.insert\(|insert\s+into/i.test(source)) faults.push(`${rel}: adds to the kept emails; use sendClientEmail`)
    if (/\.update\(/.test(source) && /\b(messageText|subject|toEmail|status|sentAt)\s*:/.test(source.slice(source.search(/\.update\(\s*communications/)).split(".where(")[0]!)) {
      faults.push(`${rel}: rewrites a kept email; only its links to other records may change`)
    }
  }
  return faults
}

// Broken examples, planted: each must be caught.
const SCHEMA = `import { communications } from "@/db/schema"\n`
const broken: Array<[string, string]> = [
  ["the mail service", `import { Resend } from "resend"`],
  ["the app's mail client", `import { getResendClient } from "@/lib/email/resend"`],
  ["a relative import of it", `import { getResendClient } from "./resend"`],
  ["passing it on", `export { getResendClient } from "@/lib/email/resend"`],
  ["another mail service", `import nodemailer from "nodemailer"`],
  ["a mail service nobody listed", `import mail from "@mailchimp/mailchimp_transactional"`],
  ["loading it later", `const { Resend } = await import("resend")`],
  ["loading the client later", `const { getResendClient } = await import("@/lib/email/resend"); await getResendClient().batch.send([])`],
  ["taking it apart", `const c = await import("@/lib/email/resend"); const { emails } = c.make(); await emails.send({})`],
  ["require", `const { Resend } = require("resend")`],
  ["its address", `await fetch("https://api.resend.com/emails", {})`],
  ["a client passed in", `await client.emails.send({})`],
  ["create", `await client.emails.create({})`],
  ["an optional call", `await client.emails?.send({})`],
  ["a name in brackets", `await client["emails"].send({})`],
  ["its own copy", `${SCHEMA}await db.insert(communications).values({})`],
  ["changing a copy", `${SCHEMA}await db.update(communications).set({ messageText: link })`],
  ["another name for the table", `${SCHEMA}const t = communications; await db.insert(t).values({})`],
  ["a renamed table", `import { communications as c } from "@/db/schema"\nawait tx.insert(c).values({})`],
  ["a namespace", `import * as s from "@/db/schema"\nawait tx.insert(s.communications).values({})`],
  ["the schema loaded later", `const s = await import("@/db/schema"); await db.insert(s.communications).values({})`],
  ["the schema taken apart", `const { communications: t } = await import("@/db/schema"); await db.insert(t).values({})`],
  ["SQL", "await db.execute(sql`insert into communications values (1)`)"],
  ["a namespace taken apart", `import * as s from "@/db/schema"\nconst { communications } = s`],
  ["a namespace by name", `import * as s from "@/db/schema"\nawait db.insert(s["communications"]).values({})`],
  ["passing the table on", `export { communications } from "@/db/schema"`],
  ["SQL naming the schema", "await db.execute(sql`insert into public.communications values (1)`)"],
  ["a query", `await db.query.communications.findMany()`],
  ["a batch", `await resend.batch.send([])`],
  ["Amazon's address", `await fetch("https://email.ap-southeast-2.amazonaws.com/v2/email", {})`],
  ["Supabase", `await supabase.from("communications").insert({})`],
]
for (const [name, source] of broken) {
  assert.ok(emailFaults("lib/a.ts", source).length > 0, `${name} must be caught`)
}
assert.ok(emailFaults(MAIL_CLIENT, `await client.emails.send({})`).length > 0)
assert.ok(emailFaults("lib/communications/load.ts", `${SCHEMA}await db.insert(communications).values({})`).length > 0)
assert.ok(
  emailFaults(
    "lib/appointments/cascade-delete.ts",
    `${SCHEMA}await tx.update(communications).set({ messageText: "x" }).where(y)`
  ).length > 0
)
assert.deepEqual(
  emailFaults("lib/a.ts", `import { sendClientEmail } from "@/lib/email/send-email"\nawait sendClientEmail(x)`),
  []
)

// A client's link is never kept.
const TOKEN = "a".repeat(64)
const WAYS = [
  `https://app.example.com/q/${TOKEN}`,
  `http://localhost:3000/q/${TOKEN}?x=1`,
  `app.example.com/q/${TOKEN}`,
  `HTTPS://APP.EXAMPLE.COM/Q/${TOKEN.toUpperCase()}`,
  `https%3A%2F%2Fapp.example.com%2Fq%2F${TOKEN}`,
  TOKEN,
]
for (const way of WAYS) assert.equal(withoutClientLinks(`Go to ${way} now`), "Go to [link] now")
assert.doesNotMatch(withoutClientLinks(`https://app.example.com/q/\n${TOKEN}`), /[0-9a-f]{64}/)
for (const kept of ["See https://example.com/quiet", "Q/A and 50/50", "Call 0400 000 000", "N/Q/Y", "https://zoom.us/j/99?pwd=ab/q/x"]) {
  assert.equal(withoutClientLinks(kept), kept)
}
assert.equal(withoutClientLinks(`Start here:https://app.example.com/q/${TOKEN}`), "Start here:[link]")
const long = "x".repeat(200_000)
const started = performance.now()
assert.equal(withoutClientLinks(long), long)
assert.ok(performance.now() - started < 1000, "a long unbroken run must not hold up the save")
// The page tidies older copies, and doesn't claim a link that never went.
assert.equal(emailWordsForScreen("welcome", "Go to {questionnaire_link}"), "Go to [link]")
assert.equal(emailWordsForScreen("generic", "Go to {questionnaire_link}"), "Go to {questionnaire_link}")
// The browser can't label an email as a document or an automatic one.
assert.equal(windowEmailType("welcome"), "welcome")
for (const other of ["report", "appointment_reminder", "anything"]) assert.equal(windowEmailType(other), "generic")

// Every protected template has a name on the Communications page.
for (const key of PROTECTED_TEMPLATE_KEYS) assert.ok(key in EMAIL_TYPES, `${key} needs a name`)
assert.equal(emailTypeName("report"), "Report")
assert.equal(emailTypeName("toString"), "toString")

const used = new Set<string>()
const faults: string[] = []
for (const rel of [...walkRepoFiles(["app", "lib", "components", "scripts"]), "proxy.ts"]) {
  if (/\.selftest\.tsx?$/.test(rel)) continue
  faults.push(...emailFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8"), used))
}
for (const rel of Object.keys(READS_COPIES)) {
  if (!used.has(rel)) faults.push(`READS_COPIES: "${rel}" is no longer needed`)
}
const packages = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")) as {
  dependencies: Record<string, string>
}
for (const name of Object.keys(packages.dependencies)) {
  if (name !== "resend" && MAIL_PACKAGE.test(name)) faults.push(`package.json: ${name} is a second mail service`)
}
assert.deepEqual(faults, [])
console.log("email guard: ok")
