import { eq } from "drizzle-orm"

import { practices } from "@/db/schema"
import { db } from "@/lib/db"
import { InternalError } from "@/lib/ui/user-message"

/** The practice's name, for the top of a document. */
export async function loadPracticeName(practiceId: string): Promise<string> {
  const [practice] = await db
    .select({ practiceName: practices.practiceName })
    .from(practices)
    .where(eq(practices.practiceId, practiceId))
    .limit(1)
  if (!practice) throw new InternalError("Practice not found")
  return practice.practiceName
}
