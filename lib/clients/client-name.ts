/**
 * Every client name is written here (TX-6).
 * preferredName is required: a value, or null. Callers never guess a missing one.
 */

export type ClientNameFields = {
  firstName: string
  preferredName: string | null
  lastName: string
}

function trimName(value: string | null): string {
  return value?.trim() ?? ""
}

function preferredDiffers(firstName: string, preferredName: string): boolean {
  return preferredName !== "" && preferredName !== firstName
}

/** First name, with a different preferred name in brackets. For the Clients first-name column. */
export function clientFirstNameOnScreen(
  client: Pick<ClientNameFields, "firstName" | "preferredName">
): string {
  const first = trimName(client.firstName)
  const preferred = trimName(client.preferredName)
  if (preferredDiffers(first, preferred)) return `${first} (${preferred})`.trim()
  return first
}

/** The practitioner, on any screen: Alexandra (Alex) Sample. */
export function clientNameOnScreen(client: ClientNameFields): string {
  const given = clientFirstNameOnScreen(client)
  const last = trimName(client.lastName)
  return [given, last].filter(Boolean).join(" ")
}

/** The client, greeted in an email or a form: Alex, or Alexandra, or "there". */
export function clientNameToGreet(
  client: Pick<ClientNameFields, "firstName" | "preferredName">
): string {
  const preferred = trimName(client.preferredName)
  if (preferred) return preferred
  const first = trimName(client.firstName)
  return first || "there"
}

/** Someone else, or the record: Alexandra Sample. Never the preferred name. */
export function clientNameOnRecord(
  client: Pick<ClientNameFields, "firstName" | "lastName">
): string {
  const first = trimName(client.firstName)
  const last = trimName(client.lastName)
  return [first, last].filter(Boolean).join(" ")
}
