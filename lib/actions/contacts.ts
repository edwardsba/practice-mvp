"use server"

import { recordAudit } from "@/lib/audit/record"
import { UserMessage, messageForUser } from "@/lib/ui/user-message"
import { and, asc, desc, eq, notInArray } from "drizzle-orm"
import { redirect } from "next/navigation"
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
import type { ProfessionalOption } from "@/lib/client-background/professionals"

export type SavedOrganisationSummary = {
  organisationId: string
  organisationName: string
  organisationType: string | null
  streetAddress: string | null
  postalAddress: string | null
  phone: string | null
  fax: string | null
  faxEmail: string | null
  email: string | null
  claimsEmail: string | null
  secureMessaging: string | null
  website: string | null
}

export type ContactsFormState = {
  error?: string
  professional?: ProfessionalOption
  /** Returned when OrganisationForm posts stay_on_page=1 (panel embed). */
  organisation?: SavedOrganisationSummary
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

export async function getProfessionalOrganisations(practiceId: string) {
  await verifyPracticeId(practiceId)

  return db
    .select({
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
        eq(professionalOrganisations.isActive, true)
      )
    )
    .orderBy(asc(professionalOrganisations.organisationName))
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

export async function getProfessionals(practiceId: string) {
  await verifyPracticeId(practiceId)

  const rows = await db
    .select({
      professionalId: professionals.professionalId,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      title: professionals.title,
      professionName: professions.professionName,
      organisationName: professionalOrganisations.organisationName,
      streetAddress: professionalOrganisations.streetAddress,
      postalAddress: professionalOrganisations.postalAddress,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .leftJoin(
      professionalOrganisationLinks,
      and(
        eq(
          professionalOrganisationLinks.professionalId,
          professionals.professionalId
        ),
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
        eq(professionals.practiceId, practiceId),
        eq(professionals.isActive, true)
      )
    )
    .orderBy(asc(professionals.lastName), asc(professionals.firstName))

  const byProfessional = new Map<
    string,
    {
      professionalId: string
      firstName: string
      lastName: string
      title: string | null
      professionName: string | null
      organisations: Array<{
        name: string
        streetAddress: string | null
        postalAddress: string | null
      }>
    }
  >()

  for (const row of rows) {
    const existing = byProfessional.get(row.professionalId) ?? {
      professionalId: row.professionalId,
      firstName: row.firstName,
      lastName: row.lastName,
      title: row.title,
      professionName: row.professionName,
      organisations: [],
    }

    if (
      row.organisationName &&
      !existing.organisations.some((org) => org.name === row.organisationName)
    ) {
      existing.organisations.push({
        name: row.organisationName,
        streetAddress: row.streetAddress,
        postalAddress: row.postalAddress,
      })
    }

    byProfessional.set(row.professionalId, existing)
  }

  return Array.from(byProfessional.values())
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
        .where(eq(professionalOrganisationLinks.linkId, link.linkId))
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
  returnTo: string | null,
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

  if (formData.get("stay_on_page") === "1") {
    if (!savedOrganisationId) {
      return { error: couldNot("save", "the organisation") }
    }
    const [organisation] = await db
      .select({
        organisationId: professionalOrganisations.organisationId,
        organisationName: professionalOrganisations.organisationName,
        organisationType: professionalOrganisations.organisationType,
        streetAddress: professionalOrganisations.streetAddress,
        postalAddress: professionalOrganisations.postalAddress,
        phone: professionalOrganisations.phone,
        fax: professionalOrganisations.fax,
        faxEmail: professionalOrganisations.faxEmail,
        email: professionalOrganisations.email,
        claimsEmail: professionalOrganisations.claimsEmail,
        secureMessaging: professionalOrganisations.secureMessaging,
        website: professionalOrganisations.website,
      })
      .from(professionalOrganisations)
      .where(
        and(
          eq(professionalOrganisations.organisationId, savedOrganisationId),
          eq(professionalOrganisations.practiceId, practiceId)
        )
      )
      .limit(1)
    if (!organisation) {
      return { error: couldNot("save", "the organisation") }
    }
    revalidatePath("/contacts/organisations")
    revalidatePath(`/contacts/organisations/${savedOrganisationId}`)
    return { organisation }
  }

  if (returnTo) {
    const separator = returnTo.includes("?") ? "&" : "?"
    redirect(`${returnTo}${separator}created_organisation_id=${savedOrganisationId}`)
  }

  redirect(`/contacts/organisations/${savedOrganisationId}`)
}

export async function saveProfessionalAction(
  practiceId: string,
  professionalId: string | undefined,
  returnTo: string | null,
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

  if (formData.get("stay_on_page") === "1") {
    if (!savedProfessionalId) return { error: couldNot("save", "the professional") }
    const [professional] = await db
      .select({
        professionalId: professionals.professionalId,
        title: professionals.title,
        firstName: professionals.firstName,
        lastName: professionals.lastName,
        professionName: professions.professionName,
      })
      .from(professionals)
      .leftJoin(professions, eq(professionals.professionId, professions.professionId))
      .where(
        and(
          eq(professionals.professionalId, savedProfessionalId),
          eq(professionals.practiceId, practiceId)
        )
      )
      .limit(1)
    if (!professional) return { error: couldNot("save", "the professional") }
    return { professional }
  }

  if (returnTo) {
    const separator = returnTo.includes("?") ? "&" : "?"
    redirect(`${returnTo}${separator}created_referrer_id=${savedProfessionalId}`)
  }

  redirect(`/contacts/professionals/${savedProfessionalId}`)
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
  redirect(`/contacts/professionals`)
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
  redirect(`/contacts/organisations`)
}
