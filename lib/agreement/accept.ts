import { and, eq } from "drizzle-orm"

import {
  agreementAcceptances,
  agreementVersions,
  auditEvents,
  clients,
} from "@/db/schema"
import { db } from "@/lib/db"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { UserMessage } from "@/lib/ui/user-message"

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

export type RecordAgreementAcceptanceParams = {
  practiceId: string
  clientId: string
  assessmentInstanceId: string
  agreementVersionId: string
  acceptedAt: Date
}

export type RecordAgreementAcceptanceResult = {
  agreementAcceptanceId: string
  versionNumber: number
  bodySha256: string
  acceptedName: string
}

/**
 * Insert an agreement acceptance in the caller's transaction.
 * Name, version fingerprint and time come from the server, never the browser.
 */
export async function recordAgreementAcceptance(
  tx: DbTransaction,
  params: RecordAgreementAcceptanceParams
): Promise<RecordAgreementAcceptanceResult> {
  const [version] = await tx
    .select({
      agreementVersionId: agreementVersions.agreementVersionId,
      versionNumber: agreementVersions.versionNumber,
      bodySha256: agreementVersions.bodySha256,
      isCurrent: agreementVersions.isCurrent,
    })
    .from(agreementVersions)
    .where(
      and(
        eq(agreementVersions.agreementVersionId, params.agreementVersionId),
        eq(agreementVersions.practiceId, params.practiceId)
      )
    )
    .limit(1)

  if (!version || !version.isCurrent) {
    throw new AgreementStaleError()
  }

  const [client] = await tx
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName, preferredName: clients.preferredName,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, params.clientId),
        eq(clients.practiceId, params.practiceId)
      )
    )
    .limit(1)

  if (!client) {
    throw new UserMessage("Client not found for agreement acceptance.")
  }

  const acceptedName = clientNameOnRecord({
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
  })

  const [row] = await tx
    .insert(agreementAcceptances)
    .values({
      practiceId: params.practiceId,
      clientId: params.clientId,
      agreementVersionId: version.agreementVersionId,
      assessmentInstanceId: params.assessmentInstanceId,
      acceptedName,
      acceptedAt: params.acceptedAt,
      bodySha256: version.bodySha256,
    })
    .returning({
      agreementAcceptanceId: agreementAcceptances.agreementAcceptanceId,
    })

  await tx.insert(auditEvents).values({
    practiceId: params.practiceId,
    clientId: params.clientId,
    eventType: "agreement.accepted",
    entityType: "agreement_acceptance",
    entityId: row.agreementAcceptanceId,
    actorMetadataJson: { versionNumber: version.versionNumber },
  })

  return {
    agreementAcceptanceId: row.agreementAcceptanceId,
    versionNumber: version.versionNumber,
    bodySha256: version.bodySha256,
    acceptedName,
  }
}

export class AgreementStaleError extends UserMessage {
  readonly reload = true as const
  constructor() {
    super("This agreement has been updated. Please read the new version.")
    this.name = "AgreementStaleError"
  }
}
