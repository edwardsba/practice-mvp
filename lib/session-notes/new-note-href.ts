/**
 * The page a new session note is written on (DP-12). It has its id from the start, so
 * the first save can be tried again without making a second note. Nothing is created
 * by opening it.
 */
export function newSessionNoteHref(
  clientId: string,
  { appointmentId, id }: { appointmentId?: string | null; id?: string } = {}
): string {
  const query = new URLSearchParams()
  if (appointmentId) query.set("appointment_id", appointmentId)
  if (id) query.set("note_id", id)
  const search = query.toString()
  const path = `/clients/${clientId}/session-notes/new`
  return search ? `${path}?${search}` : path
}
