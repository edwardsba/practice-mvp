"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"

import {
  BackgroundSectionsView,
  type BackgroundMedicalContactLine,
} from "@/components/client-background/background-sections-view"
import { BackgroundStressorsSection } from "@/components/client-background/medication-stressors"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import type { MedicalContactListItem } from "@/components/medical-contacts/medical-contacts-section"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { assessAge, displayedAge } from "@/lib/client-background/age"
import {
  backgroundAnchorToSection,
  buildSections1To10ForMode,
} from "@/lib/client-background/background-page-model"
import type { ScreeningAnswers } from "@/lib/client-background/interview-history"
import type { InterviewClaimFactInput } from "@/lib/client-background/interview-section-1-4-facts"
import type { ReasonSupport } from "@/lib/client-background/load"
import { parsePartialDate } from "@/lib/client-background/partial-date"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import {
  emptyBlockAnswers,
  emptyMedicationSupervision,
  type ClientBackgroundData,
  type Demographics,
  type EventRecord,
  type HistoryIssue,
  type MedicationSupervisionRecord,
  type RelationshipBlock,
  type RelationshipBlockAnswers,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { formatClientDisplayName } from "@/lib/clients/display-name"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import { todayDateString } from "@/lib/dates/practice-time"
import type { ReferralFundingCardFormOptions } from "@/lib/funding/referral-funding-card-props"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

function clientAge(dateOfBirth: string | null) {
  if (!dateOfBirth) return ""
  return displayedAge(
    assessAge(parsePartialDate(dateOfBirth), parsePartialDate(todayDateString()), "person")
  )
}

/**
 * Client Background page body in record mode (IV-10, Round BR.4):
 * - Optional one-line in-progress interview banner with counts and Resume link
 * - Shared 14-section BackgroundSectionsView in "record" mode (closed by default)
 * - Stressors card at the end (unchanged inside)
 */
export function ClientBackgroundPage({
  clientId,
  clientName = "Client",
  practiceId,
  data,
  contactClient,
  inProgressCounts = null,
  screening = {},
  reasonSupport,
  medicalContacts = [],
  medicalContactItems = [],
  medicalContactLines = [],
  emergencyContactRows = [],
  interviewClaims = [],
  referralFormOptions,
}: {
  clientId: string
  clientName?: string
  practiceId: string
  data: ClientBackgroundData
  contactClient: ContactDetailsClient
  /** Non-null only when a background interview is currently in progress. */
  inProgressCounts?: { toAnswer: number; toCheck: number } | null
  screening?: ScreeningAnswers
  reasonSupport: ReasonSupport
  medicalContacts?: ProfessionalOption[]
  medicalContactItems?: MedicalContactListItem[]
  medicalContactLines?: BackgroundMedicalContactLine[]
  emergencyContactRows?: EmergencyContactRow[]
  interviewClaims?: InterviewClaimFactInput[]
  referralFormOptions: ReferralFundingCardFormOptions
}) {
  const [sectionOpen, setSectionOpen] = useState<Record<string, boolean>>({})
  const [stressorsOpen, setStressorsOpen] = useState(false)

  const [contactOverride, setContactOverride] = useState<{
    basis: ContactDetailsClient
    value: ContactDetailsClient
  } | null>(null)
  const contact =
    contactOverride?.basis === contactClient ? contactOverride.value : contactClient

  const [demographicsOverride, setDemographicsOverride] = useState<{
    basis: Demographics
    value: Demographics
  } | null>(null)
  const demographics =
    demographicsOverride?.basis === data.demographics
      ? demographicsOverride.value
      : data.demographics

  const initialMedication = data.medication ?? emptyMedicationSupervision()
  const [medicationOverride, setMedicationOverride] = useState<{
    basis: MedicationSupervisionRecord | undefined
    value: MedicationSupervisionRecord
  } | null>(null)
  const medication =
    medicationOverride && medicationOverride.basis === data.medication
      ? medicationOverride.value
      : initialMedication

  const [relationships, setRelationships] = useState<RelationshipRecord[]>(data.relationships)
  const [blocks, setBlocks] = useState<RelationshipBlock[]>(data.relationshipBlocks ?? [])
  const [blockAnswers, setBlockAnswers] = useState<RelationshipBlockAnswers>(
    data.blockAnswers ?? emptyBlockAnswers()
  )
  const [relationshipStatus, setRelationshipStatus] = useState(data.relationshipStatus)
  const [events, setEvents] = useState<EventRecord[]>(data.events)
  const [issues, setIssues] = useState<HistoryIssue[]>(data.issues ?? [])

  // Support `#check-…` links (treatment plan, background report worth-checking links).
  useEffect(() => {
    const rawHash = window.location.hash
    const target = backgroundAnchorToSection(rawHash)
    if (target == null) return
    const frame = requestAnimationFrame(() => {
      if (target === "stressors") {
        setStressorsOpen(true)
        window.setTimeout(() => {
          document
            .getElementById("check-stressors")
            ?.scrollIntoView({ behavior: "smooth", block: "start" })
        }, 50)
        return
      }
      setSectionOpen((current) => ({ ...current, [String(target)]: true }))
      window.setTimeout(() => {
        const hashId = rawHash.replace(/^#/, "")
        const el =
          document.getElementById(hashId) ??
          document.getElementById(`background-section-${target}`)
        el?.scrollIntoView({ behavior: "smooth", block: "start" })
      }, 50)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const liveClientName =
    formatClientDisplayName(contact.firstName, contact.preferredName, contact.lastName) ||
    clientName
  const clientFirstName = liveClientName.split(/\s+/)[0] || liveClientName
  const age = clientAge(contact.dateOfBirth ?? data.dateOfBirth)

  const sections1To10 = useMemo(
    () =>
      buildSections1To10ForMode("record", {
        contact,
        clientDisplayName: liveClientName,
        ageLabel: age,
        claims: interviewClaims,
        emergencyContactCount: emergencyContactRows.length,
        medicalContactCount: medicalContactLines.length,
        medication,
        professionals: reasonSupport.professionals,
        demographics,
        relationships,
        selfReport: null,
        suggestions: null,
        decisions: {},
      }),
    [
      contact,
      liveClientName,
      age,
      interviewClaims,
      emergencyContactRows.length,
      medicalContactLines.length,
      medication,
      reasonSupport.professionals,
      demographics,
      relationships,
    ]
  )

  function toggleSection(sectionNumber: number) {
    const key = String(sectionNumber)
    setSectionOpen((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <div className="min-w-0 max-w-full space-y-6 max-lg:[&_input]:text-base max-lg:[&_select]:text-base max-lg:[&_textarea]:text-base">
      {inProgressCounts ? (
        <p className={cn("text-sm", statusColours.attention.text)}>
          Interview in progress · {inProgressCounts.toAnswer} to answer ·{" "}
          {inProgressCounts.toCheck} to check ·{" "}
          <Link
            href={`/clients/${clientId}/background/interview`}
            className="font-semibold underline"
          >
            Resume
          </Link>
        </p>
      ) : null}

      <BackgroundSectionsView
        mode="record"
        clientId={clientId}
        practiceId={practiceId}
        clientFirstName={clientFirstName}
        dateOfBirth={contact.dateOfBirth ?? data.dateOfBirth}
        contact={contact}
        demographics={demographics}
        medication={medication}
        relationshipStatus={relationshipStatus}
        relationships={relationships}
        blocks={blocks}
        blockAnswers={blockAnswers}
        events={events}
        issues={issues}
        screening={screening}
        medicalContacts={medicalContacts}
        medicalContactItems={medicalContactItems}
        medicalContactLines={medicalContactLines}
        emergencyContactRows={emergencyContactRows}
        professionals={reasonSupport.professionals}
        claims={interviewClaims}
        referralFormOptions={referralFormOptions}
        sections1To10={sections1To10}
        sectionOpen={sectionOpen}
        onToggleSection={toggleSection}
        onContactSaved={(nextContact, nextIdentity) => {
          setContactOverride({ basis: contactClient, value: nextContact })
          setDemographicsOverride({
            basis: data.demographics,
            value: { ...demographics, identity: nextIdentity },
          })
        }}
        onDemographicsSaved={(patch) =>
          setDemographicsOverride({
            basis: data.demographics,
            value: { ...demographics, ...patch },
          })
        }
        onMedicationSaved={(updated) =>
          setMedicationOverride({ basis: data.medication, value: updated })
        }
        onRelationshipsChange={setRelationships}
        onBlocksChange={setBlocks}
        onBlockAnswersChange={setBlockAnswers}
        onRelationshipStatusChange={setRelationshipStatus}
        onEventsChange={setEvents}
        onIssuesChange={setIssues}
      />

      {/* Stressors card at the end — unchanged inside until it becomes its own assessment */}
      <Card id="check-stressors" className="scroll-mt-24">
        <CardHeader>
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
            aria-expanded={stressorsOpen}
            onClick={() => setStressorsOpen((open) => !open)}
          >
            <CardTitle className="text-base">Stressors</CardTitle>
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform",
                stressorsOpen && "rotate-180"
              )}
              aria-hidden
            />
          </button>
        </CardHeader>
        <CardContent className={cn("min-w-0", !stressorsOpen && "hidden")}>
          <BackgroundStressorsSection clientId={clientId} stressors={data.stressors} />
        </CardContent>
      </Card>
    </div>
  )
}
