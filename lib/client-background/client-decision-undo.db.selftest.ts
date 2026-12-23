/**
 * Link, ✗ and Undo, run for real against an in-memory Postgres (MD.1.5, GU-10).
 * It calls the same functions the page calls. Nothing here imitates them.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"

import { sql, type SQL } from "drizzle-orm"

import type { ClientDecisionRestore } from "@/lib/client-background/interview-answers"
import {
  clearRecordedQueries,
  getRecordedQueries,
  startTestDb,
  testContext,
} from "@/lib/testing/real-db"

/** The first read of the interview inside a save or Undo must lock the row. */
function assertInterviewLock(what: string) {
  const reads = getRecordedQueries().filter(
    (query) =>
      /client_background_interviews/i.test(query) &&
      /^\s*select\b/i.test(query.trim())
  )
  assert.ok(reads.length > 0, `${what}: the interview was read`)
  assert.match(
    reads[0]!.trim(),
    /for update\s*$/i,
    `${what}: the first read of the interview ends in for update`
  )
}

/** Every kind of decision, and the lines that make it. A missing kind is a type error. */
const LINES: Record<ClientDecisionRestore["kind"], string[]> = {
  gp: ["gp"],
  prescriber: ["prescriber.0"],
  professional: ["professional.0"],
  claim: ["insurer", "health_fund"],
  plan_manager: ["plan_manager"],
  history_entry: [], // Checked on its own below.
}
const LINKED = Object.values(LINES).flat()

type Row = Record<string, unknown>
type StartPoint = "recorded" | "already listed" | "empty"

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const intakeActions = await import("@/lib/actions/intake-link")
  const linkIntakeItemAction = async (...args: Parameters<typeof intakeActions.linkIntakeItemAction>) => {
    clearRecordedQueries()
    const result = await intakeActions.linkIntakeItemAction(...args)
    assertInterviewLock("save")
    return result
  }
  const undoIntakeLinkAction = async (...args: Parameters<typeof intakeActions.undoIntakeLinkAction>) => {
    clearRecordedQueries()
    const result = await intakeActions.undoIntakeLinkAction(...args)
    assertInterviewLock("Undo")
    return result
  }
  const dismissIntakeLinkAction = async (...args: Parameters<typeof intakeActions.dismissIntakeLinkAction>) => {
    clearRecordedQueries()
    const result = await intakeActions.dismissIntakeLinkAction(...args)
    assertInterviewLock("save")
    return result
  }

  const rows = async (query: SQL) => (await db.execute(query)).rows as Row[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const insert = async (table: any, values: Row) => ((await db.insert(table).values(values).returning()) as any[])[0]

  const intake: Record<string, string> = {
    in_has_gp: "yes",
    in_gp_first_name: "New",
    in_gp_last_name: "New",
    in_prescribers: '{"firstName":"New","lastName":"New"}',
    in_other_professionals: '{"firstName":"New","lastName":"New"}',
    in_claim_insurer: "Org one",
    in_health_fund: "Org one",
    in_plan_manager: "Org two",
  }
  const definition = await insert(s.assessmentDefinitions, {
    assessmentCode: "INTAKE",
    template: "x",
    formalName: "x",
    nickname: "x",
  })
  const elementIds: Record<string, string> = {}
  for (const [index, key] of Object.keys(intake).entries()) {
    const element = await insert(s.assessmentElements, {
      assessmentDefinitionId: definition.assessmentDefinitionId,
      elementKey: key,
      questionText: key,
      displayOrder: index,
    })
    elementIds[key] = element.assessmentElementId
  }

  async function client(start: StartPoint) {
    const { practiceId } = await insert(s.practices, { practiceName: "Test" })
    const { userId } = await insert(s.users, { email: `${randomUUID()}@example.com`, fullName: "Test" })
    const { practitionerProfileId } = await insert(s.practitionerProfiles, {
      userId,
      firstName: "Test",
      lastName: "Test",
    })
    const { clientId } = await insert(s.clients, { practiceId, firstName: "Test", lastName: "Test" })
    const id: Record<string, string> = {}
    for (const name of ["Old", "New", "OldGp", "Later"]) {
      const row = await insert(s.professionals, { practiceId, firstName: name, lastName: name })
      id[name] = row.professionalId
    }
    for (const name of ["Org one", "Org two"]) {
      const row = await insert(s.professionalOrganisations, { practiceId, organisationName: name })
      id[name] = row.organisationId
    }
    for (const name of ["Private health insurance", "WorkCover", "Private", "NDIS"]) {
      const row = await insert(s.claimTypes, { practiceId, claimTypeName: name, code: name.toLowerCase() })
      id[name] = row.claimTypeId
    }
    const { assessmentInstanceId } = await insert(s.assessmentInstances, {
      assessmentDefinitionId: definition.assessmentDefinitionId,
      clientId,
      practiceId,
      practitionerProfileId,
      status: "submitted",
      submittedAt: new Date(),
    })
    for (const [key, responseValue] of Object.entries(intake)) {
      await insert(s.assessmentResponses, {
        assessmentInstanceId,
        assessmentElementId: elementIds[key],
        clientId,
        practiceId,
        responseValue,
        scoreValue: 0,
      })
    }
    await insert(s.clientBackgroundInterviews, {
      clientId,
      practiceId,
      practitionerProfileId,
      status: "in_progress",
    })
    const contact = (professionalId: string, isMain: boolean) =>
      insert(s.clientMedicalContacts, { clientId, practiceId, professionalId, isMain })
    if (start !== "empty") {
      await contact(id.OldGp, true)
      await contact(id.Old, false)
      if (start === "already listed") await contact(id.New, false)
      await insert(s.clientBackgrounds, {
        clientId,
        practiceId,
        medicationJson: { takingMedication: "yes", supervisingProfessionalId: id.Old },
      })
    }
    await insert(s.claims, {
      practiceId,
      clientId,
      claimTypeId: id.NDIS,
      planManagement: "plan_managed",
      insuranceOrganisationId: start === "empty" ? null : id["Org one"],
    })
    Object.assign(testContext, { userId, practiceId, practitionerProfileId })

    const name = (value: unknown) => Object.keys(id).find((key) => id[key] === value) ?? null
    const fieldKey = (line: string) => `intake.${assessmentInstanceId}.${line}`
    const target = (line: string) =>
      line === "plan_manager"
        ? id["Org two"]
        : line === "insurer" || line === "health_fund"
          ? id["Org one"]
          : id.New
    return {
      clientId,
      practiceId,
      id,
      link: (line: string) =>
        linkIntakeItemAction({
          clientId,
          item: line,
          fieldKey: fieldKey(line),
          targetId: target(line),
          insurerKind: "WorkCover",
          makeMain: true,
          replacePrescriber: true,
        }),
      undo: (line: string) =>
        undoIntakeLinkAction({
          clientId,
          fieldKey: line.startsWith("history.") ? line : fieldKey(line),
        }),
      cross: (line: string) => dismissIntakeLinkAction({ clientId, fieldKey: fieldKey(line) }),
      /** What the client's record says now, in words. */
      record: async () => {
        const [background] = await rows(
          sql`select medication_json m from client_backgrounds where client_id = ${clientId}`
        )
        const medication = (background?.m ?? {}) as Row
        const contacts = await rows(
          sql`select professional_id p, is_main, notes from client_medical_contacts where client_id = ${clientId}`
        )
        const claims = await rows(
          sql`select claim_type_id t, insurance_organisation_id o, insurance_reference_number r from claims where client_id = ${clientId} and is_active`
        )
        const [interview] = await rows(
          sql`select answers_json a from client_background_interviews where client_id = ${clientId}`
        )
        const decisions = ((interview.a as Row | null)?.clientDecisions ?? {}) as Row
        return {
          takingMedication: medication.takingMedication ?? null,
          prescribing: name(medication.supervisingProfessionalId),
          contacts: contacts
            .map((row) => `${name(row.p)}${row.is_main ? " main" : ""}${row.notes ? ` ${row.notes}` : ""}`)
            .sort(),
          claims: claims.map((row) => `${name(row.t)}: ${name(row.o)}${row.r ? ` ${row.r}` : ""}`).sort(),
          decided: Object.keys(decisions).length,
        }
      },
      events: async () =>
        (
          await rows(sql`select event_type e from audit_events where client_id = ${clientId} order by created_at`)
        ).map((row) => String(row.e)),
      endInterview: () =>
        rows(sql`update client_background_interviews set status = 'completed' where client_id = ${clientId}`),
    }
  }

  /** Make the database fail part way through a save. */
  async function whileAuditFails<T>(work: () => Promise<T>) {
    await rows(sql`alter table audit_events rename to audit_events_away`)
    try {
      return await work()
    } finally {
      await rows(sql`alter table audit_events_away rename to audit_events`)
    }
  }
  const noDatabaseText = (error: string | undefined, what: string) => {
    assert.ok(error, `${what}: a message is shown`)
    assert.doesNotMatch(error, /query|insert|select|params|relation|audit_events/i, `${what}: no database text`)
  }

  // 1. Link then Undo ends exactly as it started, every line, three starting points.
  for (const start of ["recorded", "already listed", "empty"] as const) {
    for (const line of LINKED) {
      const what = `${line}, ${start}`
      const c = await client(start)
      const before = await c.record()
      assert.equal((await c.link(line)).error, undefined, `${what}: Link`)
      const linked = await c.record()
      assert.notDeepEqual(linked, before, `${what}: Link changes something`)
      assert.equal((await c.undo(line)).error, undefined, `${what}: Undo`)
      assert.deepEqual(await c.record(), before, `${what}: Undo puts it back`)
      const events = await c.events()
      assert.equal(events.filter((e) => e === "intake_item.unlinked").length, 1, `${what}: one Undo event`)
      await c.undo(line)
      assert.deepEqual(await c.record(), before, `${what}: a second Undo changes nothing`)
      assert.deepEqual(await c.events(), events, `${what}: a second Undo writes nothing`)
      await c.link(line)
      assert.deepEqual(await c.record(), linked, `${what}: Link works again`)
    }
  }

  // 2. One doctor on three lines, linked and undone in different orders.
  const doctor = ["gp", "prescriber.0", "professional.0"]
  for (const order of [doctor, [...doctor].reverse(), ["prescriber.0", "gp", "professional.0"]]) {
    for (const back of [order, [...order].reverse()]) {
      const c = await client("recorded")
      const before = await c.record()
      for (const line of order) await c.link(line)
      for (const line of back) await c.undo(line)
      assert.deepEqual(await c.record(), before, `link ${order}, undo ${back}`)
    }
  }

  // 3. ✗ then Undo.
  {
    const c = await client("recorded")
    const before = await c.record()
    await c.cross("gp")
    assert.equal((await c.record()).decided, 1)
    await c.undo("gp")
    assert.deepEqual(await c.record(), before, "✗ then Undo")
    assert.deepEqual(await c.events(), ["intake_item.dismissed", "intake_item.dismiss_undone"])
  }

  // 4. A later change is kept.
  {
    const c = await client("recorded")
    await c.link("prescriber.0")
    await rows(
      sql`update client_backgrounds set medication_json = jsonb_build_object('takingMedication', 'yes', 'supervisingProfessionalId', ${c.id.OldGp}::text) where client_id = ${c.clientId}`
    )
    await c.undo("prescriber.0")
    assert.equal((await c.record()).prescribing, "OldGp", "a later prescribing doctor is kept")
  }
  {
    const c = await client("recorded")
    await c.link("health_fund")
    await rows(
      sql`update claims set insurance_reference_number = 'TYPED' where client_id = ${c.clientId} and claim_type_id = ${c.id["Private health insurance"]}`
    )
    await c.undo("health_fund")
    const after = await c.record()
    assert.ok(after.claims.includes("Private health insurance: Org one TYPED"), "a claim changed since is kept")
    assert.equal(after.decided, 0)
  }
  {
    const c = await client("recorded")
    await c.link("gp")
    await rows(
      sql`update client_medical_contacts set notes = 'typed' where client_id = ${c.clientId} and professional_id = ${c.id.New}`
    )
    await c.undo("gp")
    assert.deepEqual((await c.record()).contacts, ["New typed", "Old", "OldGp main"], "a contact with notes is kept")
  }

  // 5. A claim in use can't be undone, and says why.
  {
    const c = await client("recorded")
    await c.link("health_fund")
    const linked = await c.record()
    const [claim] = await rows(
      sql`select claim_id i from claims where client_id = ${c.clientId} and claim_type_id = ${c.id["Private health insurance"]}`
    )
    await insert(s.fundingApprovals, { practiceId: c.practiceId, clientId: c.clientId, claimId: claim.i })
    assert.match((await c.undo("health_fund")).error ?? "", /^Cannot delete: 1 active funding approval/)
    assert.deepEqual(await c.record(), linked)
  }

  // 6. All or nothing. An error saves nothing and shows no database text.
  for (const line of LINKED) {
    const c = await client("recorded")
    const before = await c.record()
    await c.endInterview()
    assert.equal(
      (await c.link(line)).error,
      "There is no background interview in progress.",
      `${line}: no interview`
    )
    assert.deepEqual(await c.record(), before, `${line}: no interview, nothing saved`)
  }
  for (const line of LINKED) {
    const c = await client("recorded")
    const before = await c.record()
    noDatabaseText((await whileAuditFails(() => c.link(line))).error, `${line}: Link fails part way`)
    assert.deepEqual(await c.record(), before, `${line}: Link fails part way, nothing saved`)
    await c.link(line)
    const linked = await c.record()
    noDatabaseText((await whileAuditFails(() => c.undo(line))).error, `${line}: Undo fails part way`)
    assert.deepEqual(await c.record(), linked, `${line}: Undo fails part way, nothing changed`)
  }

  // 7. Two quick taps do the work once.
  for (const line of LINKED) {
    const c = await client("recorded")
    const before = await c.record()
    await Promise.all([c.link(line), c.link(line)])
    assert.equal(
      (await c.events()).filter((e) => e === "intake_item.linked").length,
      1,
      `${line}: two taps on Link save once`
    )
    await Promise.all([c.undo(line), c.undo(line)])
    assert.deepEqual(await c.record(), before, `${line}: two taps on Undo`)
    assert.equal(
      (await c.events()).filter((e) => e === "intake_item.unlinked").length,
      1,
      `${line}: two taps on Undo write one event`
    )
  }

  // 8. Undo of a ticked history entry removes the issue it created, and the
  // audit trail holds ids only.
  {
    const c = await client("recorded")
    const issueId = randomUUID()
    const key = "history.entry.illness_injury.0"
    await insert(s.clientHistoryIssues, {
      issueId,
      clientId: c.clientId,
      practiceId: c.practiceId,
      title: "Test condition",
      about: "self",
      category: "illness_injury",
    })
    const answers = {
      version: 1,
      items: {},
      sections: {},
      clientDecisions: {
        [key]: {
          choice: "used",
          at: "2026-01-01T00:00:00.000Z",
          recordId: issueId,
          restore: { kind: "history_entry", createdIssueId: issueId },
        },
      },
    }
    await rows(
      sql`update client_background_interviews set answers_json = ${JSON.stringify(answers)}::jsonb where client_id = ${c.clientId}`
    )
    assert.equal((await c.undo(key)).error, undefined)
    assert.equal(
      (await rows(sql`select 1 from client_history_issues where client_id = ${c.clientId}`)).length,
      0
    )
    const audit = await rows(sql`select * from audit_events where client_id = ${c.clientId}`)
    assert.ok(audit.some((row) => row.event_type === "intake_item.unlinked"))
    assert.doesNotMatch(JSON.stringify(audit), /illness_injury|Test condition/)
  }

  // 9. History ✓ and ✗ through the real functions.
  {
    const background = await insert(s.assessmentDefinitions, {
      assessmentCode: "BACKGROUND_SR",
      template: "x",
      formalName: "Background",
      nickname: "Background",
    })
    const physical = await insert(s.assessmentElements, {
      assessmentDefinitionId: background.assessmentDefinitionId,
      elementKey: "hist_physical",
      questionText: "hist_physical",
      displayOrder: 0,
    })
    const physicalList = await insert(s.assessmentElements, {
      assessmentDefinitionId: background.assessmentDefinitionId,
      elementKey: "hist_physical_list",
      questionText: "hist_physical_list",
      displayOrder: 1,
    })
    const history = await import("@/lib/client-background/mutations")
    const tickHistoryEntry = async (...args: Parameters<typeof history.tickHistoryEntry>) => {
      clearRecordedQueries()
      const result = await history.tickHistoryEntry(...args)
      assertInterviewLock("save")
      return result
    }
    const decideHistoryEntry = async (...args: Parameters<typeof history.decideHistoryEntry>) => {
      clearRecordedQueries()
      const result = await history.decideHistoryEntry(...args)
      assertInterviewLock(args[0]?.choice === "clear" ? "Undo" : "save")
      return result
    }

    async function historyClient() {
      const c = await client("recorded")
      const instance = await insert(s.assessmentInstances, {
        assessmentDefinitionId: background.assessmentDefinitionId,
        clientId: c.clientId,
        practiceId: c.practiceId,
        practitionerProfileId: testContext.practitionerProfileId,
        status: "submitted",
        submittedAt: new Date(),
      })
      await insert(s.assessmentResponses, {
        assessmentInstanceId: instance.assessmentInstanceId,
        assessmentElementId: physical.assessmentElementId,
        clientId: c.clientId,
        practiceId: c.practiceId,
        responseValue: "yes",
        scoreValue: 0,
      })
      await insert(s.assessmentResponses, {
        assessmentInstanceId: instance.assessmentInstanceId,
        assessmentElementId: physicalList.assessmentElementId,
        clientId: c.clientId,
        practiceId: c.practiceId,
        responseValue: '{"what":"Test condition"}',
        scoreValue: 0,
      })
      const result = await insert(s.assessmentResults, {
        assessmentInstanceId: instance.assessmentInstanceId,
        clientId: c.clientId,
        practiceId: c.practiceId,
      })
      return { ...c, selfReportId: result.assessmentResultId as string }
    }

    const key = "history.entry.illness_injury.0"
    {
      const c = await historyClient()
      const ticked = await tickHistoryEntry({
        clientId: c.clientId,
        practiceId: c.practiceId,
        userId: testContext.userId,
        fieldKey: key,
        selfReportId: c.selfReportId,
      })
      assert.equal(ticked.error, undefined, "history tick")
      assert.equal(
        (await rows(sql`select 1 from client_history_issues where client_id = ${c.clientId}`)).length,
        1,
        "history tick adds the issue"
      )
      assert.equal((await c.undo(key)).error, undefined, "history tick Undo")
      assert.equal(
        (await rows(sql`select 1 from client_history_issues where client_id = ${c.clientId}`)).length,
        0,
        "history tick Undo removes the issue"
      )
      assert.equal((await c.record()).decided, 0)
    }
    {
      const c = await historyClient()
      await c.endInterview()
      const ticked = await tickHistoryEntry({
        clientId: c.clientId,
        practiceId: c.practiceId,
        userId: testContext.userId,
        fieldKey: key,
        selfReportId: c.selfReportId,
      })
      assert.equal(ticked.error, "There is no background interview in progress.")
      assert.equal(
        (await rows(sql`select 1 from client_history_issues where client_id = ${c.clientId}`)).length,
        0,
        "history tick with no interview saves nothing"
      )
    }
    {
      const c = await historyClient()
      await Promise.all([
        tickHistoryEntry({
          clientId: c.clientId,
          practiceId: c.practiceId,
          userId: testContext.userId,
          fieldKey: key,
          selfReportId: c.selfReportId,
        }),
        tickHistoryEntry({
          clientId: c.clientId,
          practiceId: c.practiceId,
          userId: testContext.userId,
          fieldKey: key,
          selfReportId: c.selfReportId,
        }),
      ])
      assert.equal(
        (await rows(sql`select 1 from client_history_issues where client_id = ${c.clientId}`)).length,
        1,
        "two taps on history tick add one issue"
      )
    }
    {
      const c = await historyClient()
      const crossed = await decideHistoryEntry({
        clientId: c.clientId,
        practiceId: c.practiceId,
        userId: testContext.userId,
        fieldKey: key,
        choice: "kept",
        selfReportId: c.selfReportId,
      })
      assert.equal(crossed.error, undefined, "history cross")
      assert.equal((await c.record()).decided, 1)
      const undone = await decideHistoryEntry({
        clientId: c.clientId,
        practiceId: c.practiceId,
        userId: testContext.userId,
        fieldKey: key,
        choice: "clear",
        selfReportId: c.selfReportId,
      })
      assert.equal(undone.error, undefined, "history cross Undo")
      assert.equal((await c.record()).decided, 0)
      assert.equal(
        (await c.events()).includes("client_background_interview.client_answer_kept"),
        true
      )
      assert.equal(
        (await c.events()).filter((e) => e === "intake_item.dismiss_undone").length,
        1,
        "history cross Undo writes its own event"
      )
      assert.equal(
        (await c.events()).filter((e) => e === "client_background_interview.client_answer_kept").length,
        1,
        "history cross Undo does not write client_answer_kept again"
      )
    }
  }

  console.log("client-decision-undo.db.selftest.ts: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
