/**
 * Shared reading and validation for client contact FormData.
 * Used by createClient and updateClientContactDetails.
 */

export type ContactFormValues = {
  firstName: string
  lastName: string
  preferredName: string | null
  email: string | null
  phone: string | null
  dateOfBirth: string | null
  address: string | null
  commsOptOut: boolean
  reminderOptOut: boolean
  preSessionOptOut: boolean
  postSessionOptOut: boolean
  adminCommsOptOut: boolean
  onlineBookingPermitted: boolean
}

export function readContactFormData(
  formData: FormData
): { error: string } | ContactFormValues {
  const firstName = String(formData.get("first_name") ?? "").trim()
  const lastName = String(formData.get("last_name") ?? "").trim()
  const preferredName =
    String(formData.get("preferred_name") ?? "").trim() || null
  const email = String(formData.get("email") ?? "").trim() || null
  const phone = String(formData.get("phone") ?? "").trim() || null
  const dateOfBirth = String(formData.get("date_of_birth") ?? "").trim() || null
  if (formData.get("date_of_birth_partial") === "1") {
    return { error: "Enter the year, month and day." }
  }
  const address = String(formData.get("address") ?? "").trim() || null

  if (!firstName || !lastName) {
    return { error: "First name and last name are required." }
  }

  return {
    firstName,
    lastName,
    preferredName,
    email,
    phone,
    dateOfBirth,
    address,
    commsOptOut: formData.get("comms_opt_out") === "on",
    reminderOptOut: formData.get("reminder_opt_out") === "on",
    preSessionOptOut: formData.get("pre_session_opt_out") === "on",
    postSessionOptOut: formData.get("post_session_opt_out") === "on",
    adminCommsOptOut: formData.get("admin_comms_opt_out") === "on",
    onlineBookingPermitted: formData.get("online_booking_permitted") === "on",
  }
}
