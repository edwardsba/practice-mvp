import { cookies } from "next/headers"

import { HandBack } from "@/components/onboarding/hand-back"
import { HAND_BACK_COOKIE, handBackPlace } from "@/lib/onboarding/hand-back"

/** The client's page. On the practitioner's own device it ends with a way back for them (CP-14). */
export default async function ClientPageLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies()
  const here = handBackPlace(jar.get(HAND_BACK_COOKIE)?.value) !== null
  return here ? <HandBack>{children}</HandBack> : children
}
