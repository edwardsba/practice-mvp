import { clients } from "@/db/schema"

/** What the Contact details form edits. Every page that opens it loads exactly this. */
export const CONTACT_DETAILS_COLUMNS = {
  firstName: clients.firstName,
  preferredName: clients.preferredName,
  lastName: clients.lastName,
  dateOfBirth: clients.dateOfBirth,
  email: clients.email,
  phone: clients.phone,
  address: clients.address,
  notes: clients.notes,
  commsOptOut: clients.commsOptOut,
  reminderOptOut: clients.reminderOptOut,
  preSessionOptOut: clients.preSessionOptOut,
  postSessionOptOut: clients.postSessionOptOut,
  adminCommsOptOut: clients.adminCommsOptOut,
  onlineBookingPermitted: clients.onlineBookingPermitted,
}

type Contact = { [Key in keyof typeof CONTACT_DETAILS_COLUMNS]: (typeof clients.$inferSelect)[Key] }

/** The same, from a whole client row, so nothing else about them goes to the browser. */
export function contactOf(client: Contact): Contact {
  const keys = Object.keys(CONTACT_DETAILS_COLUMNS) as (keyof Contact)[]
  return Object.fromEntries(keys.map((key) => [key, client[key]])) as Contact
}
