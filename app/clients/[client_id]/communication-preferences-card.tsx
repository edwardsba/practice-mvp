import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { CardGroup, SectionCard } from "@/components/shared/section-card"
import { DetailLine, DetailList } from "@/components/shared/details"
import { RecordList } from "@/components/shared/record-list"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

function formatOptOut(value: boolean) {
  return value ? "Yes" : "No"
}

export function CommunicationPreferencesCard({
  clientId,
  preferences,
}: {
  clientId: string
  preferences: {
    commsOptOut: boolean
    reminderOptOut: boolean
    preSessionOptOut: boolean
    postSessionOptOut: boolean
    adminCommsOptOut: boolean
    onlineBookingPermitted: boolean
  }
}) {
  const communicationRows = [
    {
      type: "Appointment Reminder",
      modality: "Email",
      optedOut: preferences.reminderOptOut,
    },
    {
      type: "Pre-Session Questionnaire",
      modality: "Email",
      optedOut: preferences.preSessionOptOut,
    },
    {
      type: "Post-Session Feedback",
      modality: "Email",
      optedOut: preferences.postSessionOptOut,
    },
    {
      type: "Admin Communication",
      modality: "Email",
      optedOut: preferences.adminCommsOptOut,
    },
  ]

  return (
    <SectionCard
      title="Communication Preferences"
      corner={
        <CardCorner>
          <CardEditLink href={`/clients/${clientId}/edit?open=communication`} />
        </CardCorner>
      }
    >
      <div className="space-y-4">
        <CardGroup>
          <DetailList>
            <DetailLine
              label="Global contact opt-out"
              value={
                <span
                  className={cn(
                    preferences.commsOptOut && statusColours.problem.text
                  )}
                >
                  {formatOptOut(preferences.commsOptOut)}
                </span>
              }
            />
          </DetailList>
          {preferences.commsOptOut ? (
            <p
              className={cn("mt-3 px-3 py-2 text-sm", statusColours.problem.soft)}
              role="status"
            >
              This client has opted out of all communications
            </p>
          ) : null}
        </CardGroup>

        <RecordList
          page="/clients/[client_id]/communications"
          empty="No communication preferences."
          columns={[
            { id: "type", label: "Type", part: "name" },
            { id: "modality", label: "Modality", part: "fact" },
            { id: "opted", label: "Opted Out", part: "fact" },
          ]}
          items={communicationRows.map((row) => ({
            key: row.type,
            cells: {
              type: row.type,
              modality: row.modality,
              opted: formatOptOut(row.optedOut),
            },
          }))}
        />

        <CardGroup>
          <DetailList>
            <DetailLine
              label="Online booking permitted"
              value={preferences.onlineBookingPermitted ? "Yes" : "No"}
            />
          </DetailList>
          <p className="text-sm text-muted-foreground">
            Practice permission for client to use online booking
          </p>
        </CardGroup>
      </div>
    </SectionCard>
  )
}
