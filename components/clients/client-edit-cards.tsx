"use client"

import { useRef, useState } from "react"

import { ContactDetailsForm, COMMUNICATION_PREFERENCE_FIELDS, type ContactDetailsClient } from "@/components/clients/contact-details-form"
import { ClientStatusControl } from "@/components/clients/client-status-control"
import { DemographicsSection } from "@/components/client-background/demographics-section"
import { HistoryTreeSection } from "@/components/client-background/history-tree-section"
import { RelationshipTreeSection } from "@/components/client-background/relationship-tree-section"
import { EmergencyContactsSection } from "@/components/emergency-contacts/emergency-contacts-section"
import { MedicalContactsSection, type MedicalContactListItem } from "@/components/medical-contacts/medical-contacts-section"
import { CardEditButton } from "@/components/shared/card-corner"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
} from "@/components/shared/details"
import { CardGroup, FoldingCard, SectionCards } from "@/components/shared/section-card"
import type {
  Demographics,
  EventRecord,
  HistoryIssue,
  RelationshipBlock,
  RelationshipBlockAnswers,
  RelationshipRecord,
} from "@/lib/client-background/types"
import type { ClientRelationshipStatusValue } from "@/lib/client-background/types"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import type { ScreeningAnswers } from "@/lib/client-background/interview-history"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import {
  editDetailsPanelElementId,
  type EditDetailsPanelId,
} from "@/lib/clients/edit-details-panels"
import { formatAustralianPhone } from "@/lib/format/phone"
import { formatDate } from "@/lib/dates/format"
import { useSectionHighlight } from "@/lib/ui/use-section-highlight"

const PAGE = "/clients/[client_id]/edit"

export function ClientEditCards({
  clientId,
  clientName,
  firstName,
  clientStatus,
  contact: initialContact,
  openPanel,
  demographics,
  relationships,
  blocks,
  blockAnswers,
  relationshipStatus,
  dateOfBirth,
  events,
  screening,
  professionals,
  medicalContacts,
  medicalContactItems,
  medication,
  issues,
  emergencyContacts,
  communicationSummary,
}: {
  clientId: string
  clientName: string
  firstName: string
  clientStatus: string
  contact: ContactDetailsClient
  openPanel: EditDetailsPanelId | null
  demographics: Demographics
  relationships: RelationshipRecord[]
  blocks: RelationshipBlock[]
  blockAnswers: RelationshipBlockAnswers
  relationshipStatus: ClientRelationshipStatusValue
  dateOfBirth: string | null
  events: EventRecord[]
  screening: ScreeningAnswers
  professionals: ProfessionalOption[]
  medicalContacts: ProfessionalOption[]
  medicalContactItems: MedicalContactListItem[]
  medication: MedicationSupervisionRecord | null
  issues: HistoryIssue[]
  emergencyContacts: EmergencyContactRow[]
  communicationSummary: string
}) {
  const [contactOverride, setContactOverride] = useState<{
    basis: ContactDetailsClient
    value: ContactDetailsClient
  } | null>(null)
  const contact =
    contactOverride?.basis === initialContact
      ? contactOverride.value
      : initialContact
  const [contactOpen, setContactOpen] = useState<"contact" | "communication" | null>(
    null,
  )
  const contactButtonRef = useRef<HTMLButtonElement>(null)
  const communicationButtonRef = useRef<HTMLButtonElement>(null)
  const { isHighlighted, triggerHighlight } = useSectionHighlight()

  return (
    <>
      <SectionCards>
      <FoldingCard
        page={PAGE}
        id={editDetailsPanelElementId("details")}
        title="Details"
        summary="Account status · Contact information"
        defaultOpen={openPanel === "details"}
      >
        <CardGroup title="Account status">
          <ClientStatusControl clientId={clientId} currentStatus={clientStatus} />
        </CardGroup>
          <CardGroup
            title="Contact information"
            highlighted={isHighlighted("contact")}
            corner={
              <CardEditButton
                buttonRef={contactButtonRef}
                onClick={() => setContactOpen("contact")}
              />
            }
          >
            <DetailList>
              <DetailLine
                label="First name"
                value={contact.firstName.trim() ? contact.firstName : <EmptyValue />}
              />
              <DetailLine
                label="Last name"
                value={contact.lastName.trim() ? contact.lastName : <EmptyValue />}
              />
              <DetailLine
                label="Preferred name"
                value={
                  contact.preferredName?.trim() ? (
                    contact.preferredName
                  ) : (
                    <EmptyValue />
                  )
                }
              />
              <DetailLine
                label="Date of birth"
                value={
                  contact.dateOfBirth ? (
                    formatDate(contact.dateOfBirth)
                  ) : (
                    <EmptyValue />
                  )
                }
              />
              <DetailLine
                label="Phone"
                value={
                  contact.phone?.trim() ? (
                    formatAustralianPhone(contact.phone)
                  ) : (
                    <EmptyValue />
                  )
                }
              />
              <DetailLine
                label="Email"
                value={contact.email?.trim() || <EmptyValue />}
              />
              <DetailLine
                label="Address"
                value={contact.address?.trim() || <EmptyValue />}
              />
            </DetailList>
            <LongTextValue label="Notes">{contact.notes}</LongTextValue>
          </CardGroup>
      </FoldingCard>

      <FoldingCard
        page={PAGE}
        id={editDetailsPanelElementId("demographics")}
        title="Demographics"
        summary="Demographics · Living situation"
        defaultOpen={openPanel === "demographics"}
      >
        <DemographicsSection
          clientId={clientId}
          demographics={demographics}
          contactClient={contact}
          relationships={relationships}
        />
      </FoldingCard>

      <FoldingCard
        page={PAGE}
        id={editDetailsPanelElementId("relationships")}
        title="Relationships"
        summary="Intimate relationships and children · Primary caregivers and siblings"
        defaultOpen={openPanel === "relationships"}
      >
        <RelationshipTreeSection
          clientId={clientId}
          clientName={firstName || clientName}
          relationships={relationships}
          blocks={blocks}
          blockAnswers={blockAnswers}
          relationshipStatus={relationshipStatus}
          dateOfBirth={dateOfBirth}
          events={events}
          treePlace="grouped"
        />
      </FoldingCard>

      <FoldingCard
        page={PAGE}
        id={editDetailsPanelElementId("history")}
        title="History"
        summary="Client history · Significant other history"
        defaultOpen={openPanel === "history"}
      >
        <HistoryTreeSection
          clientId={clientId}
          clientName={firstName || clientName}
          dateOfBirth={dateOfBirth}
          events={events}
          relationships={relationships}
          screening={screening}
          professionals={professionals}
          medicalContacts={medicalContacts}
          issues={issues}
          treePlace="grouped"
        />
      </FoldingCard>

      <FoldingCard
        page={PAGE}
        id={editDetailsPanelElementId("emergency")}
        title="Emergency"
        summary="Emergency contacts · Medical contacts"
        defaultOpen={openPanel === "emergency"}
      >
        <CardGroup title="Emergency contacts">
          <div className="-mx-4">
            <EmergencyContactsSection
              clientId={clientId}
              contacts={emergencyContacts}
            />
          </div>
        </CardGroup>
        <CardGroup title="Medical contacts">
          <MedicalContactsSection
            clientId={clientId}
            contacts={medicalContactItems}
            professionals={professionals}
            medication={medication}
          />
        </CardGroup>
      </FoldingCard>

      <FoldingCard
        page={PAGE}
        id={editDetailsPanelElementId("communication")}
        title="Communication preferences"
        summary={communicationSummary}
        defaultOpen={openPanel === "communication"}
      >
          <CardGroup
            title="Emails and online booking"
            highlighted={isHighlighted("communication")}
            corner={
              <CardEditButton
                buttonRef={communicationButtonRef}
                onClick={() => setContactOpen("communication")}
              />
            }
          >
            <DetailList>
              {COMMUNICATION_PREFERENCE_FIELDS.map((field) => (
                <DetailLine
                  key={field.key}
                  label={field.label}
                  value={contact[field.key] ? "Yes" : "No"}
                />
              ))}
            </DetailList>
          </CardGroup>
      </FoldingCard>
      </SectionCards>

      {contactOpen ? (
        <ContactDetailsForm
          clientId={clientId}
          client={contact}
          showNotes={contactOpen === "contact"}
          initialSection={contactOpen}
          returnFocusRef={
            contactOpen === "communication"
              ? communicationButtonRef
              : contactButtonRef
          }
          onSaved={(updated) => {
            setContactOverride({
              basis: initialContact,
              value: {
                ...updated,
                notes: contactOpen === "contact" ? updated.notes : contact.notes,
              },
            })
            triggerHighlight(
              contactOpen === "communication" ? "communication" : "contact",
            )
          }}
          onClose={() => setContactOpen(null)}
        />
      ) : null}
    </>
  )
}
