/**
 * Guard (PN-8): one function sends every email and keeps its copy. No other
 * file talks to a mail service or writes to a client's communications.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { EMAIL_TYPES, emailTypeName, withoutClientLinks } from "@/lib/email/email-types"
import { PROTECTED_TEMPLATE_KEYS } from "@/lib/email/templates"
import {
  collectImports,
  parseSource,
  REPO_ROOT,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const SENDER = "lib/email/send-email.ts"
const MAIL_CLIENT = "lib/email/resend.ts"

const MAIL_SERVICE =
  /^(resend|nodemailer|postmark|mailgun[\w.-]*|@sendgrid\/.*|@aws-sdk\/client-ses.*|@\/lib\/email\/resend)$/
const MAIL_ADDRESS = /api\.(resend|sendgrid|postmarkapp|mailgun)\.(com|net)/

function emailFaults(rel: string, source: string): string[] {
  if (rel === SENDER || rel === MAIL_CLIENT) return []
  const parsed = parseSource(rel, source)
  const faults: string[] = []
  const tables = new Set<string>()
  const spaces = new Set<string>()
  for (const binding of collectImports(parsed)) {
    if (MAIL_SERVICE.test(binding.specifier) || /\/resend$/.test(binding.specifier)) {
      faults.push(`${rel}: talks to the mail service itself; use sendClientEmail`)
    }
    if (/\/db\/schema/.test(binding.specifier)) {
      if (binding.kind === "namespace") spaces.add(binding.local)
      if (binding.imported === "communications") tables.add(binding.local)
    }
  }
  if (MAIL_ADDRESS.test(source) || /import\(\s*["'](resend|nodemailer)["']/.test(source) || /\.emails\s*\.\s*send\(/.test(source)) {
    faults.push(`${rel}: sends an email itself; use sendClientEmail`)
  }
  visit(parsed.sf, (node) => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return
    if (node.expression.name.text !== "insert") return
    const table = node.arguments[0]
    if (!table) return
    if (
      (ts.isIdentifier(table) && tables.has(table.text)) ||
      (ts.isPropertyAccessExpression(table) &&
        table.name.text === "communications" &&
        spaces.has(table.expression.getText()))
    ) {
      faults.push(`${rel}: adds to a client's communications itself; use sendClientEmail`)
    }
  })
  return faults
}

// Broken examples, planted: each must be caught.
const broken: Array<[string, string]> = [
  ["the mail service", `import { Resend } from "resend"`],
  ["the app's mail client", `import { getResendClient } from "@/lib/email/resend"`],
  ["a relative import of it", `import { getResendClient } from "./resend"`],
  ["another mail service", `import nodemailer from "nodemailer"`],
  ["loading it later", `const { Resend } = await import("resend")`],
  ["its address", `await fetch("https://api.resend.com/emails", {})`],
  ["a client passed in", `await client.emails.send({})`],
  ["its own copy", `import { communications } from "@/db/schema"\nawait db.insert(communications).values({})`],
  ["a renamed table", `import { communications as c } from "@/db/schema"\nawait tx.insert(c).values({})`],
  ["a namespace", `import * as s from "@/db/schema"\nawait tx.insert(s.communications).values({})`],
]
for (const [name, source] of broken) {
  assert.ok(emailFaults("lib/a.ts", source).length > 0, `${name} must be caught`)
}
assert.deepEqual(
  emailFaults("lib/a.ts", `import { sendClientEmail } from "@/lib/email/send-email"\nawait sendClientEmail(x)`),
  []
)

// A client's link is never kept.
const TOKEN = "a".repeat(64)
for (const text of [
  `Go to https://app.example.com/q/${TOKEN} now`,
  `Go to http://localhost:3000/q/${TOKEN}?x=1 now`,
  "Go to {questionnaire_link} now",
]) {
  assert.equal(withoutClientLinks(text), "Go to [link] now")
}
assert.equal(withoutClientLinks("See https://example.com/quiet"), "See https://example.com/quiet")

// Every protected template has a name on the Communications page.
for (const key of PROTECTED_TEMPLATE_KEYS) assert.ok(key in EMAIL_TYPES, `${key} needs a name`)
assert.equal(emailTypeName("report"), "Report")
assert.equal(emailTypeName("toString"), "toString")

const faults: string[] = []
for (const rel of walkRepoFiles(["app", "lib", "components"])) {
  if (/\.selftest\.tsx?$/.test(rel)) continue
  faults.push(...emailFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(faults, [])
console.log("email guard: ok")
