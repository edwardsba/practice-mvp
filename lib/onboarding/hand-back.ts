/**
 * Where the practitioner goes after the client has used their device (CP-14). Kept in a
 * cookie only the server reads, and gone once it is used.
 */
export const HAND_BACK_COOKIE = "__Host-hand_back"

/** A day's work. After that, signing in goes to Home as usual. */
export const HAND_BACK_SECONDS = 12 * 60 * 60

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
const PLACES = new RegExp(`^/(appointments|clients)/${UUID}$`, "i")

/** An appointment's or a client's own page, and nowhere else. */
export function handBackPlace(value: string | null | undefined): string | null {
  return value && PLACES.test(value) ? value : null
}

export const handBackCookie = (value: string, maxAge: number) => ({
  name: HAND_BACK_COOKIE,
  value,
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge,
})
