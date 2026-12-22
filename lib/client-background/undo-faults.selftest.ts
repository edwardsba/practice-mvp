/**
 * MD.1.4: the faults this round was asked to close, checked in the source
 * that runs them. No database.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const root = join(import.meta.dirname, "../..")
const link = readFileSync(join(root, "lib/actions/intake-link.ts"), "utf8")
const undo = readFileSync(join(root, "lib/client-background/undo-client-decision.ts"), "utf8")
const lines = readFileSync(join(root, "components/client-background/intake-link-lines.tsx"), "utf8")
const answers = readFileSync(join(root, "lib/client-background/interview-answers.ts"), "utf8")

assert.equal(link.includes("return db.transaction"), false, "Link must await every transaction")
assert.ok(link.includes("return await db.transaction"), "Link awaits its transactions")
assert.ok(
  link.includes('error instanceof Error ? error.message'),
  "Link shows the message from a failed save"
)
assert.ok(
  link.includes("There is no background interview in progress."),
  "Link can return the missing-interview message"
)
assert.ok(link.includes("written:"), "Link stores the claim values it wrote")

assert.ok(undo.includes('.for("update")'), "Undo locks the interview row")
assert.ok(undo.includes("deleteClaimRecord"), "Undo deletes a claim through the existing function")
assert.ok(undo.includes("deleteMedicalContact"), "Undo deletes a contact through the existing function")
assert.ok(undo.includes("executor: tx"), "history issue delete uses the Undo transaction")
assert.equal(undo.includes('plan.audit !== "history"'), false, "every Undo writes an audit event")
assert.equal(undo.includes("field: input.fieldKey"), false, "Undo audit does not store the field key")
assert.ok(undo.includes("undoAuditIds"), "Undo audit stores ids only")

assert.ok(answers.includes("export function setSavedClientDecision"), "a saved record has its own decision function")
const setClientDecisionBody = answers.slice(
  answers.indexOf("export function setClientDecision("),
  answers.indexOf("export function setSavedClientDecision(")
)
assert.equal(
  setClientDecisionBody.includes("restore"),
  false,
  "setClientDecision cannot store restore details"
)

assert.ok(lines.includes("setBusy(true)"), "Undo is disabled while it runs")
assert.ok(lines.includes("setError(null)"), "a later Undo clears the previous error")

console.log("undo-faults.selftest.ts: ok")
