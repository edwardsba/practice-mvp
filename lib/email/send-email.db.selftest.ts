/**
 * Every email the app sends, on a real database in memory with a stand-in for
 * the mail service (PN-8, GU-10): each is sent once, kept once, recorded once,
 * and never keeps a client's link.
 */

import assert from "node:assert/strict"

import { eq, sql } from "drizzle-orm"

import { startTestDb, testContext } from "@/lib/testing/real-db"

type Mail = { to: string; cc?: string; subject: string; html: string; text: string; attachments?: { filename: string }[] }

async function main() {
  process.env.RESEND_API_KEY = "selftest"
  process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com"
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { getResendClient } = await import("@/lib/email/resend")
  const { sydneyDatePlusDays } = await import("@/lib/appointments/format")

  const mails: Mail[] = []
  let refuse = false
  Object.assign(getResendClient().emails, {
    send: async (mail: Mail) => {
      if (refuse) return { data: null, error: { name: "validation_error", message: "No to ana@example.com" } }
      mails.push(mail)
      return { data: { id: "1" }, error: null }
    },
  })

  const [practice] = await db.insert(s.practices).values({ practiceName: "Test practice" }).returning()
  const [user] = await db.insert(s.users).values({ email: "test@example.com", fullName: "Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Pat", lastName: "Test" })
    .returning()
  const practiceId = practice!.practiceId
  const practitionerProfileId = profile!.practitionerProfileId
  const userId = user!.userId
  Object.assign(testContext, { userId, practiceId, practitionerProfileId, email: "test@example.com" })
  const [client] = await db
    .insert(s.clients)
    .values({ practiceId, firstName: "Sam", lastName: "Example", email: "sam@example.com" })
    .returning()
  const clientId = client!.clientId

  for (const code of ["PHQ9", "GAD7", "PSF", "ASSIST", "BTP", "ASQ"]) {
    const [definition] = await db.insert(s.assessmentDefinitions).values({
      assessmentCode: code,
      template: "questionnaire",
      nickname: code,
      formalName: code,
      clientFacingName: code,
    }).returning()
    await db.insert(s.assessmentElements).values({
      assessmentDefinitionId: definition!.assessmentDefinitionId,
      elementKey: `${code}_1`,
      elementType: "radio",
      questionText: "Made-up question",
      displayOrder: 1,
    } as typeof s.assessmentElements.$inferInsert)
  }
  for (const [templateKey, message] of [
    ["appointment_reminder", "Hi {client_first_name}, see you <soon>."],
    ["pre_session_questionnaire", "Hi {client_first_name},\n\n{questionnaire_link}\n\nThanks"],
    ["post_session", "Hi {client_first_name},\n\n{questionnaire_link}"],
  ] as const) {
    await db.insert(s.emailTemplates).values({
      practiceId,
      templateKey,
      name: templateKey,
      subject: templateKey,
      message,
      defaultCc: templateKey === "appointment_reminder" ? "cc@example.com" : null,
    } as typeof s.emailTemplates.$inferInsert)
  }

  const appointment = async (date: string) => {
    const [row] = await db
      .insert(s.appointments)
      .values({
        practiceId,
        clientId,
        practitionerProfileId,
        appointmentDate: date,
        appointmentTime: "09:00:00",
        durationMinutes: 50,
        status: "scheduled",
        mode: "face_to_face",
      } as typeof s.appointments.$inferInsert)
      .returning()
    return row!.appointmentId
  }
  const stamps = async (id: string) =>
    (await db.select().from(s.appointments).where(eq(s.appointments.appointmentId, id)))[0]!
  const copies = async () => db.select().from(s.communications).orderBy(s.communications.createdAt)
  const events = async () =>
    (await db.select().from(s.auditEvents))
      .map((row) => row.eventType)
      .filter((event) => /email|_sent$|_failed$|_skipped$/.test(event))
      .sort()

  // --- the daily run: a reminder, a pre-session email and a feedback email ---
  const inTwoDays = await appointment(sydneyDatePlusDays(2))
  const tomorrow = await appointment(sydneyDatePlusDays(1))
  const yesterday = await appointment(sydneyDatePlusDays(-1))
  const { runAppointmentAutomations } = await import("@/lib/appointments/run-automations")
  const summary = await runAppointmentAutomations()
  assert.deepEqual(summary, {
    appointments_completed: 1,
    reminders_sent: 1,
    batteries_sent: 1,
    post_session_sent: 1,
    errors: [],
  })
  assert.equal(mails.length, 3)
  assert.ok((await stamps(inTwoDays)).reminderSentAt)
  assert.ok((await stamps(tomorrow)).preSessionBatterySentAt)
  assert.ok((await stamps(yesterday)).postSessionSentAt)
  const kept = await copies()
  assert.deepEqual(kept.map((row) => row.templateType).sort(), [
    "appointment_reminder",
    "post_session",
    "pre_session_questionnaire",
  ])
  assert.ok(kept.every((row) => row.status === "sent" && row.toEmail === "sam@example.com"))
  assert.equal(kept.find((row) => row.templateType === "appointment_reminder")!.ccEmail, "cc@example.com")
  assert.deepEqual(await events(), [
    "appointment.post_session_sent",
    "appointment.pre_session_battery_sent",
    "appointment.reminder_sent",
  ])

  // The client gets the link. The copy never does.
  const withLinks = mails.filter((mail) => /\/q\/[0-9a-f]{64}/.test(mail.text) && /\/q\/[0-9a-f]{64}/.test(mail.html))
  assert.equal(withLinks.length, 2)
  assert.doesNotMatch(JSON.stringify(kept), /\/q\//)
  assert.equal(kept.filter((row) => row.messageText!.includes("[link]")).length, 2)
  assert.equal(kept.filter((row) => row.assessmentAccessLinkId).length, 2)
  // Typed signs are text, not code.
  assert.ok(mails.some((mail) => mail.html.includes("see you &lt;soon&gt;")))

  // Running again the same day sends nothing twice.
  assert.equal((await runAppointmentAutomations()).reminders_sent, 0)
  assert.equal(mails.length, 3)
  assert.equal((await copies()).length, 3)

  // --- the send panel's own words ---
  const { sendBatteryEmailWithDraft } = await import("@/lib/appointments/prepare-battery-email")
  assert.deepEqual(
    await sendBatteryEmailWithDraft(tomorrow, practiceId, userId, "My subject", "My words {questionnaire_link}"),
    { status: "sent" }
  )
  assert.equal(mails.at(-1)!.subject, "My subject")
  assert.match(mails.at(-1)!.text, /^My words https:\/\/app\.example\.com\/q\//)
  assert.equal((await copies()).at(-1)!.messageText, "My words [link]")

  // --- a document, through the shared sender ---
  const { sendClientEmail } = await import("@/lib/email/send-email")
  const document = {
    practiceId,
    clientId,
    practitionerProfileId,
    userId,
    type: "report",
    to: " gp@example.com ",
    subject: "Report",
    htmlBody: "<p>Hi</p>",
    textBody: "Hi",
    attachment: { filename: "Report.pdf", content: Buffer.from("x") },
    about: { eventType: "report.emailed", entityType: "simple_report", entityId: clientId },
  } as const
  assert.deepEqual(await sendClientEmail(document), { sent: true })
  assert.equal(mails.at(-1)!.to, "gp@example.com")
  assert.equal(mails.at(-1)!.attachments![0]!.filename, "Report.pdf")
  assert.equal((await copies()).at(-1)!.templateType, "report")
  assert.deepEqual([(await copies()).at(-1)!.documentType, (await copies()).at(-1)!.documentId], ["simple_report", clientId])
  assert.equal((await events()).filter((event) => event === "report.emailed").length, 1)

  // --- the request behind Send on a report or plan ---
  const { sendDocumentEmail } = await import("@/lib/email/send-document-email")
  const post = (body: unknown) =>
    new Request("https://app.example.com", { method: "POST", body: JSON.stringify(body) })
  const answer = await sendDocumentEmail(
    post({ to: "sam@example.com", subject: "Your plan from {practice_name}", message: "Hi {client_first_name},\n\nFrom {practitioner_name}" }),
    async (sender) => ({
      clientId,
      type: "crisis_plan",
      about: { eventType: "crisis_plan.emailed", entityType: "crisis_plan", entityId: clientId },
      variables: {
        client_first_name: "Sam",
        practice_name: sender.practiceName,
        practitioner_name: sender.practitionerName,
      },
      filename: "Plan.pdf",
      pdf: Buffer.from("x"),
    })
  )
  assert.deepEqual(await answer.json(), { sent: true })
  const plan = (await copies()).at(-1)!
  assert.equal(plan.templateType, "crisis_plan")
  assert.equal(plan.subject, "Your plan from Test practice")
  assert.equal(plan.messageText, "Hi Sam,\n\nFrom Pat Test")
  const beforeRefusals = mails.length
  const missing = async () => ({ error: "Not found.", status: 404 })
  assert.equal((await sendDocumentEmail(post({ to: "a@example.com" }), missing)).status, 400)
  assert.equal(
    (await sendDocumentEmail(post({ to: "a@example.com", subject: "x", message: "x" }), missing)).status,
    404
  )
  assert.equal(mails.length, beforeRefusals)

  // --- a failure is kept as failed, and never as sent ---
  refuse = true
  const failed = await sendClientEmail(document)
  assert.equal(failed.sent, false)
  const last = (await copies()).at(-1)!
  assert.equal(last.status, "failed")
  assert.ok(last.errorMessage)
  assert.equal((await events()).filter((event) => event === "report.emailed").length, 1)
  assert.equal((await events()).filter((event) => event === "email.failed").length, 1)
  const failing = await appointment(sydneyDatePlusDays(2))
  assert.equal((await runAppointmentAutomations()).errors.length, 1)
  assert.equal((await stamps(failing)).reminderSentAt, null)
  assert.equal((await copies()).at(-1)!.status, "failed")
  assert.equal((await sendClientEmail({ ...document, to: "  " })).sent, false)

  // --- the copy can't be saved: the email still went, and the appointment knows ---
  refuse = false
  await db.execute(sql`alter table communications rename to communications_away`)
  const sentBefore = mails.length
  assert.equal((await runAppointmentAutomations()).reminders_sent, 1)
  assert.equal(mails.length, sentBefore + 1)
  assert.ok((await stamps(failing)).reminderSentAt)
  assert.deepEqual(await sendClientEmail({ ...document, about: undefined }), { sent: true })
  assert.equal((await events()).filter((event) => event === "email.sent").length, 1, "the log still says it went")
  await db.execute(sql`alter table communications_away rename to communications`)
  assert.equal((await runAppointmentAutomations()).reminders_sent, 0, "it isn't sent again")

  // --- nor can the log: the appointment still knows ---
  const unlogged = await appointment(sydneyDatePlusDays(2))
  await db.execute(sql`alter table audit_events rename to audit_events_away`)
  const unloggedBefore = mails.length
  await runAppointmentAutomations()
  await runAppointmentAutomations()
  assert.equal(mails.length, unloggedBefore + 1)
  assert.ok((await stamps(unlogged)).reminderSentAt)
  await db.execute(sql`alter table audit_events_away rename to audit_events`)

  console.log("send-email.db.selftest.ts: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
