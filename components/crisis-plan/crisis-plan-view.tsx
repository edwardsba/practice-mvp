import { EmergencyContacts } from "@/components/emergency-contacts/emergency-contacts"
import {
  AnswerList,
  DetailLine,
  DetailList,
  EmptyValue,
} from "@/components/shared/details"
import { CardCorner, CardEditLink } from "@/components/shared/card-corner"
import { DocumentMenu } from "@/components/shared/document-menu"
import type { CrisisPlanEmailVariables } from "@/lib/email/crisis-plan-templates"
import { SectionCard } from "@/components/shared/section-card"
import {
  BECOMING_UNWELL_OPTIONS,
  CRISIS_RESPONSE_OPTIONS,
  DOING_WELL_OPTIONS,
  EMERGENCY_NUMBERS_OPTIONS,
  GET_BETTER_OPTIONS,
  STAY_WELL_OPTIONS,
  UNWELL_OPTIONS,
  optionLabel,
} from "@/lib/crisis-plans/fields"
import type {
  CrisisPlanRow,
  EmergencyContactRow,
  MultiSelectSectionJson,
} from "@/lib/crisis-plans/types"

function formatDisplayDate(value: string | null) {
  if (!value) return ""
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function ViewList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <EmptyValue list />
  }
  return <AnswerList items={items} />
}

function sectionLabels(
  options: { key: string; label: string }[],
  section: MultiSelectSectionJson
) {
  return [
    ...section.selected.map((key) => optionLabel(options, key)),
    ...section.other,
  ]
}

export function CrisisPlanView({
  plan,
  contacts,
  clientName,
  editHref,
  clientEmail,
  templateVariables,
  autoOpenSend = false,
}: {
  plan: CrisisPlanRow
  contacts: EmergencyContactRow[]
  clientName: string
  editHref?: string
  clientEmail?: string | null
  templateVariables?: CrisisPlanEmailVariables
  autoOpenSend?: boolean
}) {
  const emptyMulti = { selected: [], other: [] }

  return (
    <div className="space-y-6">
      <SectionCard title="Crisis plan details" corner={<CardCorner>
            {editHref ? <CardEditLink href={editHref} /> : null}
            <DocumentMenu
              label="Crisis plan menu"
              downloadHref={`/api/crisis-plan/${plan.crisisPlanId}/pdf`}
              sendLabel="Send to client"
              sendDisabledReason={clientEmail ? null : "No email on file"}
              send={
                clientEmail && templateVariables
                  ? {
                      kind: "crisis_plan",
                      crisisPlanId: plan.crisisPlanId,
                      to: clientEmail,
                      templateVariables,
                    }
                  : undefined
              }
              autoOpenSend={autoOpenSend}
            />
          </CardCorner>}>
<DetailList>
            <DetailLine label="Client" value={clientName} />
            <DetailLine
              label="Date of plan"
              value={formatDisplayDate(plan.dateOfPlan) || <EmptyValue />}
            />
          </DetailList>
</SectionCard>

      <SectionCard title="Emergency contacts">
{contacts.length === 0 ? (
            <EmptyValue list />
          ) : (
            <EmergencyContacts contacts={contacts} />
          )}
</SectionCard>

      <SectionCard title="Emergency numbers">
<ViewList
            items={sectionLabels(
              EMERGENCY_NUMBERS_OPTIONS,
              plan.emergencyNumbersJson ?? emptyMulti
            )}
          />
</SectionCard>

      <SectionCard title="Doing well / Staying well">
<div>
            <h3 className="mb-2 text-sm font-semibold">
              Signs that I am doing well
            </h3>
            <ViewList
              items={sectionLabels(
                DOING_WELL_OPTIONS,
                plan.doingWellJson ?? emptyMulti
              )}
            />
          </div><div>
            <h3 className="mb-2 text-sm font-semibold">
              Things I need to do to stay well
            </h3>
            <ViewList
              items={sectionLabels(
                STAY_WELL_OPTIONS,
                plan.stayWellJson ?? emptyMulti
              )}
            />
          </div>
</SectionCard>

      <SectionCard title="Becoming unwell / Getting better">
<div>
            <h3 className="mb-2 text-sm font-semibold">
              Signs that I am becoming unwell
            </h3>
            <ViewList
              items={sectionLabels(
                BECOMING_UNWELL_OPTIONS,
                plan.becomingUnwellJson ?? emptyMulti
              )}
            />
          </div><div>
            <h3 className="mb-2 text-sm font-semibold">
              Things I need to do to get better
            </h3>
            <ViewList
              items={sectionLabels(
                GET_BETTER_OPTIONS,
                plan.getBetterJson ?? emptyMulti
              )}
            />
          </div>
</SectionCard>

      <SectionCard title="Unwell / Crisis response">
<div>
            <h3 className="mb-2 text-sm font-semibold">
              Signs that I am unwell or in crisis
            </h3>
            <ViewList
              items={sectionLabels(
                UNWELL_OPTIONS,
                plan.unwellJson ?? emptyMulti
              )}
            />
          </div><div>
            <h3 className="mb-2 text-sm font-semibold">
              Things to do when I am unwell — Crisis response
            </h3>
            <ViewList
              items={sectionLabels(
                CRISIS_RESPONSE_OPTIONS,
                plan.crisisResponseJson ?? emptyMulti
              )}
            />
          </div>
</SectionCard>
    </div>
  )
}
