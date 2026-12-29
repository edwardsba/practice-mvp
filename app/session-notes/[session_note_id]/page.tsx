import { recordView } from "@/lib/audit/record-opened"
import { emptyList } from "@/lib/ui/message-words"
import { EmptyLine } from "@/components/shared/messages"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ResendBatteryButton } from "@/components/session-notes/resend-battery-button"
import { deleteSessionNote } from "@/app/session-notes/actions"
import { MseStatusBadge } from "@/components/session-notes/mse-status-badge"
import { SessionNoteActions } from "@/components/session-notes/session-note-actions"
import { SessionNoteDocument } from "@/components/session-notes/session-note-document"
import { SessionNoteEditorPanel } from "@/components/session-notes/session-note-editor-panel"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { StatusBadge } from "@/components/ui/status-badge"
import { CardEditLink } from "@/components/shared/card-corner"
import { RecordList } from "@/components/shared/record-list"
import { formatScore } from "@/lib/assessments/format-score"
import { ASQ_MAX_SCORE, BTP_MAX_SCORE } from "@/lib/assessments/score-maximums"
import { SectionCard } from "@/components/shared/section-card"
import {
  buildPractitionerEditHref,
  buildPractitionerStartHref,
} from "@/lib/assessments/practitioner-routes"
import { requirePractitionerContext } from "@/lib/auth"
import { loadSessionNoteViewContext } from "@/lib/session-notes/load-context"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import { loadSessionNoteVersionHistory } from "@/lib/session-notes/version-history"
import { SESSION_NOTE_STATUS_CONFIG } from "@/lib/status"

import "@/components/session-notes/session-note-print.css"
import {
  clientNameOnRecord,
  clientNameOnScreen,
} from "@/lib/clients/client-name"
import { formatDateWithWeekday, formatDateTime } from "@/lib/dates/format"

export default async function SessionNoteViewPage({
  params,
}: {
  params: Promise<{ session_note_id: string }>
}) {
  const { session_note_id: sessionNoteId } = await params
  const context = await requirePractitionerContext()

  const note = await loadSessionNoteForPractice(
    sessionNoteId,
    context.practiceId,
  )

  if (!note) {
    notFound()
  }

  const viewContext = await loadSessionNoteViewContext(note)
  const versions = await loadSessionNoteVersionHistory(
    sessionNoteId,
    context.practiceId,
  )
  const clientName = clientNameOnScreen({
    firstName: note.clientFirstName,
    preferredName: note.clientPreferredName,
    lastName: note.clientLastName,
  })
  const clientRecordName = clientNameOnRecord({
    firstName: note.clientFirstName,
    lastName: note.clientLastName,
  })
  const isFinalised = note.status === "finalised"
  const resultHref = (resultId: string | null | undefined) =>
    resultId ? `/clients/${note.clientId}/results/${resultId}` : undefined
  const cancelHref = `/clients/${note.clientId}/session-notes`

  recordView(context, {
    clientId: note.clientId,
    eventType: "session_note.viewed",
    entityType: "session_note",
    entityId: sessionNoteId,
  })

  return (
    <AppShell>
      <PageBody page="/session-notes/[session_note_id]">
        <PageHeader
          page="/session-notes/[session_note_id]"
          data={{
            clientId: note.clientId,
            sessionNoteId,
            sessionNoteDate: note.sessionDate,
          }}
          kicker="Session note"
          title={clientName}
          summary={formatDateWithWeekday(note.sessionDate)}
          badge={
            <StatusBadge
              status={isFinalised ? "finalised" : note.status}
              statusMap={SESSION_NOTE_STATUS_CONFIG}
            />
          }
        />

        <SessionNoteEditorPanel
          sessionNoteId={sessionNoteId}
          initialNotes={note.practitionerNotes ?? ""}
          isFinalised={isFinalised}
          cancelHref={cancelHref}
          rightColumn={
            <>
              <SessionNoteActions
                sessionNoteId={sessionNoteId}
                clientId={note.clientId}
                clientName={clientName}
                status={note.status}
                isFinalised={isFinalised}
                pdfStoragePath={note.pdfStoragePath ?? null}
                appointmentId={note.appointmentId ?? null}
                sessionDate={note.sessionDate}
                sessionTime={note.sessionTime}
                nextAppointment={viewContext.nextAppointment ?? null}
                preSessionBatterySentAt={note.preSessionBatterySentAt}
                psqBatteryStatus={note.psqBatteryStatus}
                asqCompleted={Boolean(viewContext.asqResult)}
                versionNumber={note.versionNumber}
                previousVersionId={note.previousVersionId ?? null}
              />

              <SectionCard
                title="Mental status examination"
                corner={
                  viewContext.mseInstance ? (
                    <CardEditLink
                      href={buildPractitionerEditHref({
                        clientId: note.clientId,
                        instanceId: viewContext.mseInstance.assessmentInstanceId,
                      })}
                    />
                  ) : undefined
                }
              >
                {viewContext.mseInstance ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <MseStatusBadge instance={viewContext.mseInstance} />
                      {viewContext.mseInstance.assessmentResultId ? (
                        <Link
                          href={`/clients/${note.clientId}/results/${viewContext.mseInstance.assessmentResultId}`}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          View MSE
                        </Link>
                      ) : null}
                    </div>
                    {viewContext.mseInstance.sentence ? (
                      <p className="text-sm leading-relaxed">
                        {viewContext.mseInstance.sentence}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <Link
                    href={buildPractitionerStartHref({
                      clientId: note.clientId,
                      assessmentCode: "mse",
                      sessionNoteId,
                    })}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Administer MSE
                  </Link>
                )}
              </SectionCard>

              <SectionCard
                title="LRAMP"
                corner={
                  viewContext.lrampInstance ? (
                    <CardEditLink
                      href={buildPractitionerEditHref({
                        clientId: note.clientId,
                        instanceId: viewContext.lrampInstance.assessmentInstanceId,
                      })}
                    />
                  ) : undefined
                }
              >
                {viewContext.lrampInstance ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-sm text-muted-foreground">
                        Completed{" "}
                        {formatDateTime(
                          viewContext.lrampInstance.submittedAt ??
                            viewContext.lrampInstance.assessmentDate,
                        ) || "—"}
                      </p>
                      {viewContext.lrampInstance.assessmentResultId ? (
                        <Link
                          href={`/clients/${note.clientId}/results/${viewContext.lrampInstance.assessmentResultId}`}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          View
                        </Link>
                      ) : null}
                    </div>
                    {viewContext.lrampInstance.summaryLine ? (
                      <p className="text-sm leading-relaxed">
                        {viewContext.lrampInstance.summaryLine}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Not completed for this session
                    </p>
                    <Link
                      href={`/clients/${note.clientId}/assessments/new/LRAMP?session_note_id=${sessionNoteId}`}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      Start LRAMP
                    </Link>
                  </div>
                )}
              </SectionCard>

              <SectionCard title="Mood assessment">
                {!isFinalised &&
                note.appointmentId &&
                viewContext.assessments.some((a) => !a.assessmentResultId) ? (
                  <ResendBatteryButton appointmentId={note.appointmentId} />
                ) : null}
                <RecordList
                  page="/session-notes/[session_note_id]"
                  empty={emptyList("mood assessments", { yet: false })}
                  columns={[
                    { id: "name", label: "Assessment", part: "name" },
                    { id: "score", label: "Score", part: "fact" },
                    { id: "severity", label: "Severity", part: "fact" },
                    {
                      id: "impairment",
                      label: "Functional impairment",
                      part: "fact",
                      labelled: true,
                    },
                  ]}
                  items={viewContext.assessments.map((result) => ({
                    key: result.code,
                    href: resultHref(result.assessmentResultId),
                    cells: {
                      name: result.name,
                      score: result.assessmentResultId
                        ? formatScore(result.score, result.maxScore)
                        : "Not completed this session",
                      severity: result.severity,
                      impairment: result.functionalImpairmentLabel,
                    },
                  }))}
                />
              </SectionCard>

              <SectionCard title="Risk assessment">
                <RecordList
                  page="/session-notes/[session_note_id]"
                  empty={emptyList("risk assessments", { yet: false })}
                  columns={[
                    { id: "name", label: "Assessment", part: "name" },
                    { id: "score", label: "Score", part: "fact" },
                    { id: "details", label: "Details", part: "fact" },
                  ]}
                  items={[
                    {
                      key: "ASQ",
                      href:
                        resultHref(viewContext.asqResult?.assessmentResultId) ??
                        buildPractitionerStartHref({
                          clientId: note.clientId,
                          assessmentCode: "ASQ",
                          sessionNoteId,
                        }),
                      cells: {
                        name: "ASQ",
                        score: viewContext.asqResult
                          ? formatScore(viewContext.asqResult.score, ASQ_MAX_SCORE)
                          : "Not completed, tap to start",
                        details: viewContext.asqResult?.acuteRiskRating,
                      },
                    },
                    {
                      key: "crisis_plan",
                      href: viewContext.crisisPlan
                        ? `/clients/${note.clientId}/crisis-plan/${viewContext.crisisPlan.crisisPlanId}`
                        : undefined,
                      cells: {
                        name: "Crisis plan",
                        score: null,
                        details: viewContext.crisisPlan
                          ? `Version ${viewContext.crisisPlan.versionNumber}, ${formatDateWithWeekday(viewContext.crisisPlan.dateOfPlan)}`
                          : emptyList("active crisis plan", { yet: false }),
                      },
                    },
                  ]}
                />
              </SectionCard>

              <SectionCard title="Treatment plan progress">
                {viewContext.treatmentPlan ? (
                  <RecordList
                    page="/session-notes/[session_note_id]"
                    empty={emptyList("treatment plan", { yet: false })}
                    columns={[
                      { id: "name", label: "Plan", part: "name" },
                      { id: "version", label: "Version", part: "fact" },
                      { id: "created", label: "Created", part: "fact", labelled: true },
                      {
                        id: "target",
                        label: "Therapeutic target",
                        part: "fact",
                        labelled: true,
                      },
                    ]}
                    items={[
                      {
                        key: "treatment_plan",
                        href: `/clients/${note.clientId}/treatment-plan/${viewContext.treatmentPlan.treatmentPlanId}`,
                        cells: {
                          name: "Treatment plan",
                          version: `Version ${viewContext.treatmentPlan.versionNumber}`,
                          created: formatDateWithWeekday(viewContext.treatmentPlan.startDate),
                          target: viewContext.treatmentPlan.therapeuticTarget,
                        },
                      },
                    ]}
                  />
                ) : (
                  <EmptyLine>{emptyList("treatment plan", { yet: false })}</EmptyLine>
                )}
                {viewContext.btpTargets.length === 0 ? (
                  <EmptyLine>{emptyList("BTP results for this session", { yet: false })}</EmptyLine>
                ) : (
                  <RecordList
                    page="/session-notes/[session_note_id]"
                    empty={emptyList("BTP results for this session", { yet: false })}
                    columns={[
                      { id: "target", label: "Target", part: "name" },
                      { id: "score", label: "Score", part: "fact" },
                      { id: "rating", label: "Rating", part: "fact" },
                    ]}
                    items={viewContext.btpTargets.map((row, index) => ({
                      key: String(index),
                      cells: {
                        target: row.target,
                        score: formatScore(row.score, BTP_MAX_SCORE),
                        rating: row.ratingLabel,
                      },
                    }))}
                  />
                )}
                {viewContext.assistResult ? (
                  <RecordList
                    page="/session-notes/[session_note_id]"
                    empty={emptyList("ASSIST results for this session", { yet: false })}
                    columns={[
                      { id: "name", label: "Assessment", part: "name" },
                      { id: "score", label: "Score", part: "fact" },
                      { id: "risk", label: "Risk level", part: "fact" },
                    ]}
                    items={[
                      {
                        key: "ASSIST",
                        href: resultHref(viewContext.assistResult.assessmentResultId),
                        cells: {
                          name: "ASSIST",
                          score: viewContext.assistResult.assessmentResultId
                            ? formatScore(
                                viewContext.assistResult.score,
                                viewContext.assistResult.maxScore,
                              )
                            : "Not completed this session",
                          risk: viewContext.assistResult.severity,
                        },
                      },
                    ]}
                  />
                ) : null}
              </SectionCard>

              {versions.length > 1 ? (
                <SectionCard title="Version history">
                  <ul className="space-y-2">
                    {versions.map((version) => (
                      <li key={version.sessionNoteId}>
                        <Link
                          href={`/session-notes/${version.sessionNoteId}`}
                          className={`text-sm hover:underline ${
                            version.isCurrentVersion
                              ? "font-semibold text-primary"
                              : "text-primary"
                          }`}
                        >
                          Version {version.versionNumber} —{" "}
                          {version.status === "finalised"
                            ? "Finalised"
                            : "Draft"}
                          {version.isCurrentVersion ? (
                            <span className="ml-2 font-medium text-foreground">
                              (Current)
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              ) : null}
            </>
          }
          deleteSection={
            <EntityDeleteSection
              kind="session_note"
              id={sessionNoteId}
              deleteAction={deleteSessionNote.bind(
                null,
                sessionNoteId,
                context.practiceId,
              )}
            />
          }
        />

        <div className="session-note-print-area hidden print:block">
          <SessionNoteDocument
            clientName={clientRecordName}
            dateOfBirth={note.clientDateOfBirth}
            sessionDate={note.sessionDate}
            sessionTime={note.sessionTime}
            therapeuticTarget={
              viewContext.treatmentPlan?.therapeuticTarget ?? null
            }
            btpTargets={viewContext.btpTargets}
            assessments={viewContext.assessments}
            assistResult={viewContext.assistResult}
            mseSentence={viewContext.mseInstance?.sentence ?? null}
            asqResult={viewContext.asqResult}
            crisisPlan={viewContext.crisisPlan}
            practitionerNotes={note.practitionerNotes}
            nextAppointment={viewContext.nextAppointment}
            practitionerName={viewContext.practitionerName}
            practitionerTitle={viewContext.practitionerTitle}
          />
        </div>
      </PageBody>
    </AppShell>
  )
}
