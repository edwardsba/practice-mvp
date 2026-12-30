import { and, eq } from "drizzle-orm"

import {
  fundingApprovals,
  professionalOrganisationLinks,
  professionalOrganisations,
  professionals,
} from "@/db/schema"
import { db } from "@/lib/db"

/** Every address the referrer's practice has on file. The first is the one to use. */
export async function getReferrerAddresses(
  fundingApprovalId: string,
  practiceId: string
): Promise<{ label: string; value: string }[]> {
  const [row] = await db
    .select({
      email: professionalOrganisations.email,
      claimsEmail: professionalOrganisations.claimsEmail,
      secureMessaging: professionalOrganisations.secureMessaging,
      faxEmail: professionalOrganisations.faxEmail,
    })
    .from(fundingApprovals)
    .leftJoin(
      professionals,
      eq(fundingApprovals.referrerId, professionals.professionalId)
    )
    .leftJoin(
      professionalOrganisationLinks,
      and(
        eq(professionalOrganisationLinks.professionalId, professionals.professionalId),
        eq(professionalOrganisationLinks.isActive, true)
      )
    )
    .leftJoin(
      professionalOrganisations,
      eq(
        professionalOrganisationLinks.organisationId,
        professionalOrganisations.organisationId
      )
    )
    .where(
      and(
        eq(fundingApprovals.fundingApprovalId, fundingApprovalId),
        eq(fundingApprovals.practiceId, practiceId)
      )
    )
    .limit(1)

  return [
    { label: "Fax email", value: row?.faxEmail },
    { label: "Claims email", value: row?.claimsEmail },
    { label: "Secure messaging", value: row?.secureMessaging },
    { label: "General email", value: row?.email },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : []))
}
