"use client"

import { createPortal } from "react-dom"

import {
  DisabilityPanel,
  EducationPanel,
  GenderSexualityPanel,
  LivingSituationPanel,
  OccupationFinancePanel,
} from "@/components/client-background/demographics-section-panels"
import { EthnicityPanel } from "@/components/client-background/ethnicity-panel"
import { InterviewMedicareEditor } from "@/components/client-background/interview-item-editors"
import { MedicalSupervisionPanel } from "@/components/client-background/medical-supervision-panel"
import { ContactDetailsForm, type ContactDetailsClient } from "@/components/clients/contact-details-form"
import { usePageMove } from "@/components/shared/leaving"
import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"
import type { LifeNowEditor } from "@/lib/client-background/background-parts"
import { pickMedicareClaim, type InterviewClaimFactInput } from "@/lib/client-background/interview-section-1-4-facts"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import type { Demographics, MedicationSupervisionRecord, RelationshipRecord } from "@/lib/client-background/types"

/** The side-panel form for each group of a client's details (FM-12). */
export type BackgroundEditorKey = "contact" | "medicare" | "funding" | "medication" | LifeNowEditor

/**
 * The one open form, for the Background page and the interview alike (FM-12, FM-13).
 * The interview also passes the client's own answers, shown as "Client:" lines.
 */
export function BackgroundEditors({
  editor,
  clientId,
  contact,
  demographics,
  medication,
  medicalContacts,
  relationships,
  claims,
  selfReport = null,
  suggestions = null,
  onContactSaved,
  onDemographicsSaved,
  onMedicationSaved,
  onRelationshipsChange,
  onSaved,
  onClose,
}: {
  editor: BackgroundEditorKey | null
  clientId: string
  /** The interview only: Background holds no contact details. */
  contact?: ContactDetailsClient
  demographics: Demographics
  medication: MedicationSupervisionRecord
  medicalContacts: ProfessionalOption[]
  relationships: RelationshipRecord[]
  claims?: InterviewClaimFactInput[]
  selfReport?: BackgroundSelfReportV2 | null
  suggestions?: ClientBackgroundSuggestions | null
  onContactSaved?: (contact: ContactDetailsClient) => void
  onDemographicsSaved?: (patch: Partial<Demographics>) => void
  onMedicationSaved?: (medication: MedicationSupervisionRecord) => void
  onRelationshipsChange?: (next: RelationshipRecord[]) => void
  /** Which group was saved, so its place on the page can show it. */
  onSaved: (editor: BackgroundEditorKey) => void
  onClose: () => void
}) {
  const move = usePageMove()
  const medicareClaim = editor === "medicare" ? pickMedicareClaim(claims ?? []) : null

  return (
    <>
      {editor === "contact" && contact ? (
        <ContactDetailsForm
          clientId={clientId}
          client={contact}
          onSaved={(updated) => {
            onContactSaved?.(updated)
            onSaved("contact")
          }}
          onClose={onClose}
        />
      ) : null}

      {editor === "ethnicity" ? (
        <EthnicityPanel
          clientId={clientId}
          identity={demographics.identity}
          selfReport={selfReport}
          onSaved={(identity) => {
            onDemographicsSaved?.({ identity })
            onSaved("ethnicity")
          }}
          onClose={onClose}
        />
      ) : null}

      {editor === "medicare" ? (
        <InterviewMedicareEditor
          clientId={clientId}
          medicareCardNumber={medicareClaim?.medicareCardNumber}
          medicareIrn={medicareClaim?.medicareIrn}
          medicareExpiry={medicareClaim?.medicareExpiry}
          onClose={onClose}
        />
      ) : null}

      {editor === "funding"
        ? createPortal(
            <RecordPanel
              mode="add"
              recordType="funding_approval"
              prefill={{ client_id: clientId }}
              onAdded={() => {
                onClose()
                move.refresh()
              }}
              onClose={onClose}
            />,
            document.body
          )
        : null}

      {editor === "medication" ? (
        <MedicalSupervisionPanel
          clientId={clientId}
          medication={medication}
          medicalContacts={medicalContacts}
          onSaved={(updated) => {
            onMedicationSaved?.(updated)
            onSaved("medication")
          }}
          onClose={onClose}
        />
      ) : null}

      {editor === "gender_sexuality" ? (
        <GenderSexualityPanel
          clientId={clientId}
          identity={demographics.identity}
          onSaved={(identity) => {
            onDemographicsSaved?.({ identity })
            onSaved("gender_sexuality")
          }}
          onClose={onClose}
        />
      ) : null}

      {editor === "disability" ? (
        <DisabilityPanel
          clientId={clientId}
          identity={demographics.identity}
          client={suggestions?.identity}
          onSaved={(identity) => {
            onDemographicsSaved?.({ identity })
            onSaved("disability")
          }}
          onClose={onClose}
        />
      ) : null}

      {editor === "education" ? (
        <EducationPanel
          clientId={clientId}
          education={demographics.education}
          client={suggestions?.education}
          onSaved={(education) => {
            onDemographicsSaved?.({ education })
            onSaved("education")
          }}
          onClose={onClose}
        />
      ) : null}

      {editor === "occupation" ? (
        <OccupationFinancePanel
          clientId={clientId}
          occupation={demographics.occupation}
          client={suggestions?.occupation}
          onSaved={(occupation) => {
            onDemographicsSaved?.({ occupation })
            onSaved("occupation")
          }}
          onClose={onClose}
        />
      ) : null}

      {editor === "living" ? (
        <LivingSituationPanel
          clientId={clientId}
          livingSituation={demographics.livingSituation}
          relationships={relationships}
          client={suggestions?.living}
          onSaved={(updated) => {
            onRelationshipsChange?.(updated.relationships)
            onDemographicsSaved?.({ livingSituation: updated.livingSituation })
            onSaved("living")
          }}
          onClose={onClose}
        />
      ) : null}
    </>
  )
}
