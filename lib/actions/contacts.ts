"use server"

import { recordAudit } from "@/lib/audit/record"
import { UserMessage, messageForUser } from "@/lib/ui/user-message"
import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { couldNot, enter } from "@/lib/ui/message-words"
import {
  claimTypes,
  claims,
  clients,
  fundingApprovalTypes,
  fundingApprovals,
  professionalOrganisationLinks,
  professionalOrganisations,
  professionals,
  professions,
} from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { runDelete } from "@/lib/delete/run-delete"
import { rowsAsked, rowsInAll, searchIn, type ListAsk } from "@/lib/lists/search"
import { missingFromPractice } from "@/lib/practice/in-practice"

export type ContactsFormState = {
  error?: string
  professionalId?: string
  organisationId?: string
}

export type OrganisationLinkInput = {
  linkId?: string
  organisationId: string
  medicareProviderNumber?: string | null
  directPhone?: string | null
  directEmail?: string | null
  directSecureMessaging?: string | null
}

function trimOrNull(value: FormDataEntryValue | null | undefined): string | null {
  const text = String(value ?? "").trim()
  return text || null
}

async function verifyPracticeId(practiceId: string) {
  const context = await requirePractitionerContext()
  if (context.practiceId !== practiceId) {
    throw new UserMessage("Unauthorized practice access.")
  }
  return context
}

export async function getProfessions(practiceId: string) {
  await verifyPracticeId(practiceId)

  return db
    .select({
      professionId: professions.professionId,
      professionName: professions.professionName,
    })
    .from(professions)
    .where(
      and(
        eq(professions.practiceId, practiceId),
        eq(professions.isActive, true)
      )
    )
    .orderBy(asc(professions.professionName))
}

export async function upsertProfession(
  practiceId: string,
  data: { professionId?: string; professionName: string }
) {
  const context = await verifyPracticeId(practiceId)

  const professionName = data.professionName.trim()
  if (!professionName) {
    return { error: enter("a profession name") }
  }

  const now = new Date()

  await db.transaction(async (tx) => {
    const [saved] = data.professionId
      ? await tx
          .update(professions)
          .set({ professionName, updatedAt: now })
          .where(
            and(
              eq(professions.professionId, data.professionId),
              eq(professions.practiceId, practiceId)
            )
          )
          .returning({ professionId: professions.professionId })
      : await tx
          .insert(professions)
          .values({ practiceId, professionName, updatedAt: now })
          .returning({ professionId: professions.professionId })
    if (!saved) return
    await recordAudit(tx, {
      practiceId,
      userId: context.userId,
      clientId: null,
      eventType: data.professionId ? "profession.updated" : "profession.created",
      entityType: "profession",
      entityId: saved.professionId,
    })
  })

  revalidatePath("/settings/professions")
  return { success: true as const }
}

export async function getProfessionalOrganisations(practiceId: string, ask?: ListAsk) {
  await verifyPracticeId(practiceId)

  return db
    .select({
      rowsInAll,
      organisationId: professionalOrganisations.organisationId,
      organisationName: professionalOrganisations.organisationName,
      streetAddress: professionalOrganisations.streetAddress,
      postalAddress: professionalOrganisations.postalAddress,
      organisationType: professionalOrganisations.organisationType,
    })
    .from(professionalOrganisations)
    .where(
      and(
        eq(professionalOrganisations.practiceId, practiceId),
        eq(professionalOrganisations.isActive, true),
        searchIn(
          ask?.search,
          professionalOrganisations.organisationName,
          professionalOrganisations.organisationType,
          professionalOrganisations.streetAddress,
          professionalOrganisations.postalAddress
        )
      )
    )
    .orderBy(asc(professionalOrganisations.organisationName), professionalOrganisations.organisationId)
    .limit(rowsAsked(ask))
}

export async function getProfessionalOrganisationById(organisationId: string) {
  const context = await requirePractitionerContext()

  const [organisation] = await db
    .select()
    .from(professionalOrganisations)
    .where(
      and(
        eq(professionalOrganisations.organisationId, organisationId),
        eq(professionalOrganisations.practiceId, context.practiceId),
        eq(professionalOrganisations.isActive, true)
      )
    )
    .limit(1)

  if (!organisation) {
    return null
  }

  const linkedProfessionals = await db
    .select({
      professionalId: professionals.professionalId,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      title: professionals.title,
      directPhone: professionalOrganisationLinks.directPhone,
      directEmail: professionalOrganisationLinks.directEmail,
    })
    .from(professionalOrganisationLinks)
    .innerJoin(
      professionals,
      eq(
        professionalOrganisationLinks.professionalId,
        professionals.professionalId
      )
    )
    .where(
      and(
        eq(professionalOrganisationLinks.organisationId, organisationId),
        eq(professionalOrganisationLinks.isActive, true),
        eq(professionals.isActive, true)
      )
    )
    .orderBy(asc(professionals.lastName), asc(professionals.firstName))

  return { organisation, linkedProfessionals }
}

export async function getProfessionals(practiceId: string, ask?: ListAsk) {
  await verifyPracticeId(practiceId)

  const rows = await db
    .select({
      rowsInAll,
      professionalId: professionals.professionalId,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      title: professionals.title,
      professionName: professions.professionName,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .where(
      and(
        eq(professionals.practiceId, practiceId),
        eq(professionals.isActive, true),
        searchIn(
          ask?.search,
          professionals.title,
          professionals.firstName,
          professionals.lastName,
          professions.professionName,
          sql`(
            select string_agg(o.organisation_name, ' ')
            from ${professionalOrganisationLinks} l
            join ${professionalOrganisations} o on o.organisation_id = l.organisation_id
            where l.professional_id = ${professionals.professionalId} and l.is_active
          )`
        )
      )
    )
    .orderBy(asc(professionals.lastName), asc(professionals.firstName), professionals.professionalId)
    .limit(rowsAsked(ask))
  if (rows.length === 0) return []

  const links = await db
    .select({
      professionalId: professionalOrganisationLinks.professionalId,
      name: professionalOrganisations.organisationName,
      streetAddress: professionalOrganisations.streetAddress,
      postalAddress: professionalOrganisations.postalAddress,
    })
    .from(professionalOrganisationLinks)
    .innerJoin(
      professionalOrganisations,
      eq(professionalOrganisationLinks.organisationId, professionalOrganisations.organisationId)
    )
    .where(
      and(
        inArray(
          professionalOrganisationLinks.professionalId,
          rows.map((row) => row.professionalId)
        ),
        eq(professionalOrganisationLinks.isActive, true)
      )
    )
    .orderBy(asc(professionalOrganisations.organisationName))

  return rows.map((row) => ({
    ...row,
    // One line for a clinic, however many times they are linked to it.
    organisations: links.filter(
      (link, index) =>
        link.professionalId === row.professionalId &&
        links.findIndex((other) => other.professionalId === link.professionalId && other.name === link.name) === index
    ),
  }))
}

export async function getProfessionalById(professionalId: string) {
  const context = await requirePractitionerContext()

  const [professional] = await db
    .select({
      professionalId: professionals.professionalId,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      title: professionals.title,
      professionId: professionals.professionId,
      professionName: professions.professionName,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .where(
      and(
        eq(professionals.professionalId, professionalId),
        eq(professionals.practiceId, context.practiceId),
        eq(professionals.isActive, true)
      )
    )
    .limit(1)

  if (!professional) {
    return null
  }

  const organisationLinks = await db
    .select({
      linkId: professionalOrganisationLinks.linkId,
      organisationId: professionalOrganisations.organisationId,
      organisationName: professionalOrganisations.organisationName,
      streetAddress: professionalOrganisations.streetAddress,
      postalAddress: professionalOrganisations.postalAddress,
      medicareProviderNumber:
        professionalOrganisationLinks.medicareProviderNumber,
      directPhone: professionalOrganisationLinks.directPhone,
      directEmail: professionalOrganisationLinks.directEmail,
      directSecureMessaging:
        professionalOrganisationLinks.directSecureMessaging,
    })
    .from(professionalOrganisationLinks)
    .innerJoin(
      professionalOrganisations,
      eq(
        professionalOrganisationLinks.organisationId,
        professionalOrganisations.organisationId
      )
    )
    .where(
      and(
        eq(professionalOrganisationLinks.professionalId, professionalId),
        eq(professionalOrganisationLinks.isActive, true)
      )
    )
    .orderBy(asc(professionalOrganisations.organisationName))

  const referrals = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      clientId: clients.clientId,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
       clientPreferredName: clients.preferredName,
      dateStart: fundingApprovals.startDate,
      approvalTypeName: fundingApprovalTypes.name,
      claimType: claimTypes.claimTypeName,
    })
    .from(fundingApprovals)
    .innerJoin(clients, eq(fundingApprovals.clientId, clients.clientId))
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId
      )
    )
    .leftJoin(claims, eq(fundingApprovals.claimId, claims.claimId))
    .leftJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .where(
      and(
        eq(fundingApprovals.referrerId, professionalId),
        eq(fundingApprovals.practiceId, context.practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .orderBy(desc(fundingApprovals.startDate), asc(clients.lastName))

  return {
    professional,
    organisationLinks,
    referrals,
  }
}

function parseOrganisationLinksFromForm(formData: FormData): OrganisationLinkInput[] {
  const raw = String(formData.get("organisation_links_json") ?? "").trim()
  if (!raw) {
    return []
  }

  const parsed = JSON.parse(raw) as OrganisationLinkInput[]
  return parsed.filter((link) => link.organisationId)
}

export async function upsertProfessionalOrganisation(
  practiceId: string,
  data: {
    organisationId?: string
    organisationName: string
    organisationType?: string | null
    streetAddress?: string | null
    postalAddress?: string | null
    phone?: string | null
    fax?: string | null
    faxEmail?: string | null
    email?: string | null
    claimsEmail?: string | null
    secureMessaging?: string | null
    website?: string | null
  }
) {
  const context = await verifyPracticeId(practiceId)

  const organisationName = data.organisationName.trim()
  if (!organisationName) {
    return { error: enter("an organisation name") }
  }

  const now = new Date()
  const values = {
    organisationName,
    organisationType: data.organisationType?.trim() || null,
    streetAddress: data.streetAddress?.trim() || null,
    postalAddress: data.postalAddress?.trim() || null,
    phone: data.phone?.trim() || null,
    fax: data.fax?.trim() || null,
    faxEmail: data.faxEmail?.trim() || null,
    email: data.email?.trim() || null,
    claimsEmail: data.claimsEmail?.trim() || null,
    secureMessaging: data.secureMessaging?.trim() || null,
    website: data.website?.trim() || null,
    updatedAt: now,
  }

  const organisationId = await db.transaction(async (tx) => {
    const [saved] = data.organisationId
      ? await tx
          .update(professionalOrganisations)
          .set(values)
          .where(
            and(
              eq(professionalOrganisations.organisationId, data.organisationId),
              eq(professionalOrganisations.practiceId, practiceId)
            )
          )
          .returning({ organisationId: professionalOrganisations.organisationId })
      : await tx
          .insert(professionalOrganisations)
          .values({ practiceId, ...values })
          .returning({ organisationId: professionalOrganisations.organisationId })
    if (!saved) throw new UserMessage("Organisation not found.")
    await recordAudit(tx, {
      practiceId,
      userId: context.userId,
      clientId: null,
      eventType: data.organisationId ? "organisation.updated" : "organisation.created",
      entityType: "organisation",
      entityId: saved.organisationId,
    })
    return saved.organisationId
  })

  revalidatePath("/contacts/organisations")
  revalidatePath(`/contacts/organisations/${organisationId}`)
  return { organisationId }
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** Part of saving a professional, which is what the audit log records. */
async function syncOrganisationLinks(
  tx: DbTransaction,
  professionalId: string,
  links: OrganisationLinkInput[]
) {
  const now = new Date()
  const keptLinkIds = links
    .map((link) => link.linkId)
    .filter((id): id is string => Boolean(id))

  if (keptLinkIds.length > 0) {
    await tx
      .delete(professionalOrganisationLinks)
      .where(
        and(
          eq(professionalOrganisationLinks.professionalId, professionalId),
          notInArray(professionalOrganisationLinks.linkId, keptLinkIds)
        )
      )
  } else {
    await tx
      .delete(professionalOrganisationLinks)
      .where(eq(professionalOrganisationLinks.professionalId, professionalId))
  }

  for (const link of links) {
    const linkValues = {
      organisationId: link.organisationId,
      medicareProviderNumber: link.medicareProviderNumber?.trim() || null,
      directPhone: link.directPhone?.trim() || null,
      directEmail: link.directEmail?.trim() || null,
      directSecureMessaging: link.directSecureMessaging?.trim() || null,
      updatedAt: now,
    }

    if (link.linkId) {
      await tx
        .update(professionalOrganisationLinks)
        .set(linkValues)
        .where(
          and(
            eq(professionalOrganisationLinks.linkId, link.linkId),
            eq(professionalOrganisationLinks.professionalId, professionalId)
          )
        )
    } else {
      await tx.insert(professionalOrganisationLinks).values({
        professionalId,
        ...linkValues,
      })
    }
  }
}

export async function upsertProfessional(
  practiceId: string,
  data: {
    professionalId?: string
    firstName: string
    lastName: string
    title?: string | null
    professionId?: string | null
    organisationLinks: OrganisationLinkInput[]
  }
) {
  const context = await verifyPracticeId(practiceId)

  const firstName = data.firstName.trim()
  const lastName = data.lastName.trim()
  if (!firstName || !lastName) {
    return { error: "First name and last name are required." }
  }

  const missing = await missingFromPractice(practiceId, {
    profession: data.professionId,
    organisation: data.organisationLinks.map((link) => link.organisationId),
  })
  if (missing) return { error: missing }

  const now = new Date()
  const values = {
    firstName,
    lastName,
    title: data.title?.trim() || null,
    professionId: data.professionId || null,
    updatedAt: now,
  }

  const professionalId = await db.transaction(async (tx) => {
    const [saved] = data.professionalId
      ? await tx
          .update(professionals)
          .set(values)
          .where(
            and(
              eq(professionals.professionalId, data.professionalId),
              eq(professionals.practiceId, practiceId)
            )
          )
          .returning({ professionalId: professionals.professionalId })
      : await tx
          .insert(professionals)
          .values({ practiceId, ...values })
          .returning({ professionalId: professionals.professionalId })
    if (!saved) throw new UserMessage("Professional not found.")
    await syncOrganisationLinks(tx, saved.professionalId, data.organisationLinks)
    await recordAudit(tx, {
      practiceId,
      userId: context.userId,
      clientId: null,
      eventType: data.professionalId ? "professional.updated" : "professional.created",
      entityType: "professional",
      entityId: saved.professionalId,
    })
    return saved.professionalId
  })

  revalidatePath("/contacts/professionals")
  revalidatePath(`/contacts/professionals/${professionalId}`)
  return { professionalId }
}

export async function saveProfessionalOrganisationAction(
  practiceId: string,
  organisationId: string | undefined,
  _prevState: ContactsFormState,
  formData: FormData
): Promise<ContactsFormState> {
  let savedOrganisationId: string | undefined

  try {
    const result = await upsertProfessionalOrganisation(practiceId, {
      organisationId: organisationId || undefined,
      organisationName: String(formData.get("organisation_name") ?? ""),
      organisationType: trimOrNull(formData.get("organisation_type")),
      streetAddress: trimOrNull(formData.get("street_address")),
      postalAddress: trimOrNull(formData.get("postal_address")),
      phone: trimOrNull(formData.get("phone")),
      fax: trimOrNull(formData.get("fax")),
      faxEmail: trimOrNull(formData.get("fax_email")),
      email: trimOrNull(formData.get("email")),
      claimsEmail: trimOrNull(formData.get("claims_email")),
      secureMessaging: trimOrNull(formData.get("secure_messaging")),
      website: trimOrNull(formData.get("website")),
    })

    if ("error" in result && result.error) {
      return { error: result.error }
    }

    savedOrganisationId = result.organisationId
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the organisation")) }
  }

  revalidatePath("/contacts/organisations")
  revalidatePath(`/contacts/organisations/${savedOrganisationId}`)
  return { organisationId: savedOrganisationId }
}

export async function saveProfessionalAction(
  practiceId: string,
  professionalId: string | undefined,
  _prevState: ContactsFormState,
  formData: FormData
): Promise<ContactsFormState> {
  let savedProfessionalId: string | undefined

  try {
    const professionId = trimOrNull(formData.get("profession_id"))
    const links = parseOrganisationLinksFromForm(formData)

    const result = await upsertProfessional(practiceId, {
      professionalId: professionalId || undefined,
      firstName: String(formData.get("first_name") ?? ""),
      lastName: String(formData.get("last_name") ?? ""),
      title: trimOrNull(formData.get("title")),
      professionId,
      organisationLinks: links,
    })

    if ("error" in result && result.error) {
      return { error: result.error }
    }

    savedProfessionalId = result.professionalId
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the professional")) }
  }

  return { professionalId: savedProfessionalId }
}

export async function saveProfessionAction(
  practiceId: string,
  professionId: string | undefined,
  _prevState: ContactsFormState,
  formData: FormData
): Promise<ContactsFormState> {
  const result = await upsertProfession(practiceId, {
    professionId: professionId || undefined,
    professionName: String(formData.get("profession_name") ?? ""),
  })

  if ("error" in result && result.error) {
    return { error: result.error }
  }

  revalidatePath("/settings/professions")
  return {}
}

export async function deleteProfessional(
  professionalId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "professional",
    id: professionalId,
    practiceId,
    unable: couldNot("delete", "the professional"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) return { error: result.error ?? couldNot("delete", "the professional") }

  revalidatePath("/contacts/professionals")
  revalidatePath(`/contacts/professionals/${professionalId}`)
  return { success: true }
}

export async function deleteOrganisation(
  organisationId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "organisation",
    id: organisationId,
    practiceId,
    unable: couldNot("delete", "the organisation"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) return { error: result.error ?? couldNot("delete", "the organisation") }

  revalidatePath("/contacts/organisations")
  revalidatePath(`/contacts/organisations/${organisationId}`)
  return { success: true }
}
