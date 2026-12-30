import { DetailLine, DetailList } from "@/components/shared/details"
import { RecordList } from "@/components/shared/record-list"
import { formatTime } from "@/lib/dates/format"
import { formatAvailabilityMode, formatDayOfWeek } from "@/lib/practitioner/format"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import type { loadMembership } from "@/lib/record-panels/load"
import { emptyList } from "@/lib/ui/message-words"

/** A practice membership's role, provider number and hours, on the profile and in the panel. */
export function MembershipDetails({
  membership,
  page,
}: {
  page: PageRegistryKey
  membership: NonNullable<Awaited<ReturnType<typeof loadMembership>>>
}) {
  return (
    <>
          <DetailList>
            <DetailLine label="Role" value={membership.role ?? null} />
            <DetailLine
              label="Medicare provider number"
              value={membership.medicareProviderNumber ?? null}
            />
          </DetailList>

      <RecordList
        page={page}
        empty={emptyList("availability blocks configured", { yet: false })}
        columns={[
          { id: "day", label: "Day", part: "name" },
          {
            id: "start",
            label: "Start time",
            part: "fact",
            labelled: true,
          },
          {
            id: "end",
            label: "End time",
            part: "fact",
            labelled: true,
          },
          { id: "mode", label: "Mode", part: "fact" },
        ]}
        items={membership.availabilityBlocks.map((block) => ({
          key: block.blockId,
          cells: {
            day: formatDayOfWeek(block.dayOfWeek),
            start: formatTime(block.startTime),
            end: formatTime(block.endTime),
            mode: formatAvailabilityMode(block.mode),
          },
        }))}
      />
    </>
  )
}
