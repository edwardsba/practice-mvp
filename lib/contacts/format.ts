export function formatOrganisationAddress(
  streetAddress: string | null,
  postalAddress: string | null
): string {
  const street = streetAddress?.trim()
  const postal = postalAddress?.trim()
  if (street && postal && street !== postal) {
    return `${street} · ${postal}`
  }
  return street || postal || "—"
}
