"use client"

import { SAVING } from "@/lib/ui/message-words"

import { useActionState, useState } from "react"

import {
  saveCrisisPlan,
  type SaveCrisisPlanState,
} from "@/app/clients/[client_id]/crisis-plan/actions"
import {
  EmergencyContactsFormFields,
  MultiSelectSectionFields,
} from "@/components/crisis-plan/form-fields"
import { DateField } from "@/components/shared/date-fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import {
  BECOMING_UNWELL_OPTIONS,
  CRISIS_RESPONSE_OPTIONS,
  DOING_WELL_OPTIONS,
  EMERGENCY_NUMBERS_OPTIONS,
  GET_BETTER_OPTIONS,
  STAY_WELL_OPTIONS,
  UNWELL_OPTIONS,
} from "@/lib/crisis-plans/fields"
import { CRISIS_PLAN_WORDS } from "@/lib/crisis-plans/sections"
import { todayDateInput, practiceDayOf } from "@/lib/dates/practice-time"
import type {
  CrisisPlanRow,
  EmergencyContactInput,
  EmergencyContactRow,
} from "@/lib/crisis-plans/types"
import { SaveForm } from "@/components/shared/save-form"
import { SubHeading } from "@/components/shared/section-card/headings"

const words = CRISIS_PLAN_WORDS
const emptyMulti = { selected: [], other: [] }

export function CrisisPlanForm({
  clientId,
  initialPlan,
  initialContacts,
  cancelHref,
}: {
  clientId: string
  initialPlan?: CrisisPlanRow
  initialContacts: EmergencyContactRow[]
  cancelHref: string
}) {
  const [state, save, saving] = useActionState(
    saveCrisisPlan.bind(
      null,
      clientId,
      initialPlan?.status === "draft"
        ? { id: initialPlan.crisisPlanId, savedAt: initialPlan.updatedAt }
        : null,
    ),
    {} as SaveCrisisPlanState,
  )

  const [emergencyContacts, setEmergencyContacts] = useState<
    EmergencyContactInput[]
  >(
    initialContacts.map((contact) => ({
      contactId: contact.contactId,
      role: contact.role ?? "",
      name: contact.name,
      phone: contact.phone ?? "",
      email: contact.email ?? "",
    })),
  )

  const plan = initialPlan

  return (
    <>
      <SaveForm
        action={save}
        className="space-y-4"
      >
        <input
          type="hidden"
          name="emergency_contacts_json"
          value={JSON.stringify(emergencyContacts)}
        />

        <SectionCards>
          <SectionCard title={words.details}>
            <DateField
              id="date_of_plan"
              name="date_of_plan"
              label={words.dateOfPlan}
              required
              defaultValue={
                practiceDayOf(plan?.dateOfPlan ?? null) || todayDateInput()
              }
            />
          </SectionCard>

          <SectionCard title={words.contacts}>
            <EmergencyContactsFormFields
              initialContacts={initialContacts}
              onChange={setEmergencyContacts}
            />
          </SectionCard>

          <SectionCard title={words.numbers}>
            <MultiSelectSectionFields
              prefix="en"
              options={EMERGENCY_NUMBERS_OPTIONS}
              value={plan?.emergencyNumbersJson ?? emptyMulti}
              includeOther={false}
            />
          </SectionCard>

          <SectionCard title={words.well}>
            <div className="space-y-3">
              <SubHeading>{words.doingWell}</SubHeading>
              <MultiSelectSectionFields
                prefix="dw"
                options={DOING_WELL_OPTIONS}
                value={plan?.doingWellJson ?? emptyMulti}
              />
            </div>
            <div className="space-y-3">
              <SubHeading>{words.stayWell}</SubHeading>
              <MultiSelectSectionFields
                prefix="sw"
                options={STAY_WELL_OPTIONS}
                value={plan?.stayWellJson ?? emptyMulti}
              />
            </div>
          </SectionCard>

          <SectionCard title={words.unwellSoon}>
            <div className="space-y-3">
              <SubHeading>{words.becomingUnwell}</SubHeading>
              <MultiSelectSectionFields
                prefix="bu"
                options={BECOMING_UNWELL_OPTIONS}
                value={plan?.becomingUnwellJson ?? emptyMulti}
              />
            </div>
            <div className="space-y-3">
              <SubHeading>{words.getBetter}</SubHeading>
              <MultiSelectSectionFields
                prefix="gb"
                options={GET_BETTER_OPTIONS}
                value={plan?.getBetterJson ?? emptyMulti}
              />
            </div>
          </SectionCard>

          <SectionCard title={words.crisis}>
            <div className="space-y-3">
              <SubHeading>{words.unwell}</SubHeading>
              <MultiSelectSectionFields
                prefix="uw"
                options={UNWELL_OPTIONS}
                value={plan?.unwellJson ?? emptyMulti}
              />
            </div>
            <div className="space-y-3">
              <SubHeading>{words.crisisResponse}</SubHeading>
              <MultiSelectSectionFields
                prefix="cr"
                options={CRISIS_RESPONSE_OPTIONS}
                value={plan?.crisisResponseJson ?? emptyMulti}
              />
            </div>
          </SectionCard>
        </SectionCards>

        

        <ButtonRow
          error={state.error}
        main={
          <Button kind="main" type="submit" pending={saving} pendingWords={SAVING}>
            Save
          </Button>
        }
        secondary={
          <>
          <Button kind="secondary" href={cancelHref}>
            Cancel
          </Button>
          </>
        }
      />
      </SaveForm>
    </>
  )
}
