import type { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import type { loadSessionNoteViewContext } from "@/lib/session-notes/load-context"
import type { SessionNotePdfData } from "@/lib/session-notes/generate-pdf"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { loadPracticeName } from "@/lib/practice/practice-name"

export async function buildSessionNotePdfData(
  note: NonNullable<Awaited<ReturnType<typeof loadSessionNoteForPractice>>>,
  viewContext: Awaited<ReturnType<typeof loadSessionNoteViewContext>>
): Promise<SessionNotePdfData> {
  return {
    practiceName: await loadPracticeName(note.practiceId),
    clientId: note.clientId,
    clientName: clientNameOnRecord({ firstName: note.clientFirstName, lastName: note.clientLastName  }),
    dateOfBirth: note.clientDateOfBirth,
    sessionDate: note.sessionDate,
    sessionTime: note.sessionTime,
    therapeuticTarget: viewContext.treatmentPlan?.therapeuticTarget ?? null,
    btpTargets: viewContext.btpTargets,
    assessments: viewContext.assessments,
    assistResult: viewContext.assistResult,
    mseSentence: viewContext.mseInstance?.sentence ?? null,
    asqResult: viewContext.asqResult,
    crisisPlan: viewContext.crisisPlan,
    practitionerNotes: note.practitionerNotes,
    nextAppointment: viewContext.nextAppointment,
    practitionerName: viewContext.practitionerName,
    practitionerTitle: viewContext.practitionerTitle,
    practitionerDisplayName: viewContext.practitionerDisplayName,
  }
}
