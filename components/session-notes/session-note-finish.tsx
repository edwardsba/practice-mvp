import { ReferralFundingQuickView } from "@/components/clients/referral-funding-quick-view"
import { AddButton } from "@/components/shared/buttons"
import { ValueLink } from "@/components/shared/details"
import { EmptyLine } from "@/components/shared/messages"
import { CardGroup, SectionCard } from "@/components/shared/section-card"
import { buildReferralFundingQuickView } from "@/lib/funding/claims-page"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import type { SessionNoteNextAppointment } from "@/lib/session-notes/load-context"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"

/** The end of a session: the next appointment, and where the client's funding is up to. */
export async function SessionNoteFinish({
  clientId,
  address,
  next,
  addAppointmentHref,
}: {
  clientId: string
  /** This page, for a side panel to open over. */
  address: string
  next: SessionNoteNextAppointment
  addAppointmentHref: string
}) {
  const claims = await loadClaimsPageForClient(clientId)
  return (
    <SectionCard title={SESSION_NOTE_WORDS.finish}>
      <CardGroup title={SESSION_NOTE_WORDS.next}>
        {next ? (
          <p className="text-sm">
            <ValueLink href={`/appointments/${next.appointmentId}`}>{next.label}</ValueLink>
          </p>
        ) : (
          <>
            <EmptyLine>{SESSION_NOTE_WORDS.noNext}</EmptyLine>
            <AddButton href={addAppointmentHref}>+ Add appointment</AddButton>
          </>
        )}
      </CardGroup>
      {claims ? (
        <CardGroup title={SESSION_NOTE_WORDS.funding}>
          <ReferralFundingQuickView
            clientId={clientId}
            address={address}
            lines={buildReferralFundingQuickView(claims.model)}
          />
        </CardGroup>
      ) : null}
    </SectionCard>
  )
}
