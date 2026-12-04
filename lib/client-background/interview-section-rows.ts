/**
 * Round BR.2 two-rule row model, "Still to ask" grouping, and counts
 * ("to answer" & "to check") for interview sections 1–10.
 * Pure — no database, no DOM.
 */

import { IN_PERSON_VALUE } from "@/lib/assessments/form-lists"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import type { BackgroundSelfReportV2, YesNoInPerson } from "@/lib/background-questionnaire/types"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import {
  formatLivingMemberLines,
  formatLivingWhoLine,
} from "@/lib/client-background/interview-facts"
import {
  claimGroupFactLines,
  formatDobWithAge,
  medicareFactLines,
  pickMedicareClaim,
  type InterviewClaimFactInput,
} from "@/lib/client-background/interview-section-1-4-facts"
import type { ClientFieldDecision, ClientFieldKey } from "@/lib/client-background/interview-client-fields"
import type { HeldYesNoFieldKey } from "@/lib/client-background/interview-held-taps"
import { formatMedicationSupervisionValue } from "@/lib/client-background/medication"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import {
  ABORIGINAL_TORRES_STRAIT_LABELS,
  EMPLOYED_WORK_STATUSES,
  SEXUAL_ORIENTATION_LABELS,
  WORK_STATUS_LABELS,
  type Demographics,
  type MedicationSupervisionRecord,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { formatCommunicationPreferenceLines } from "@/lib/clients/communication-summary"
import { formatAustralianPhone } from "@/lib/format/phone"
import { isInsurerClaim, isNdisClaim } from "@/lib/funding/format"

/**
 * Rule (a): how a row compares with the client's self-report answer.
 * - none: not asked on the self-report, or no self-report
 * - skipped: grey note "Client skipped"
 * - in_person: grey note "Client: in person"
 * - empty: purple "Client: …" with Use (or Yes/No buttons with client's outlined)
 * - same: green "Client: …"
 * - different: yellow "Client: … · File: …" with Use client's / Keep (or Yes/No buttons)
 */
export type InterviewRowClientState =
  | { kind: "none" }
  | { kind: "skipped" }
  | { kind: "in_person" }
  | {
      kind: "empty"
      label: string
      /** Client boolean for Yes/No rows (outlines the client's button). */
      clientYesNo?: boolean
    }
  | {
      kind: "same"
      label: string
      clientYesNo?: boolean
    }
  | {
      kind: "different"
      label: string
      fileLabel: string
      clientYesNo?: boolean
    }

export type InterviewSectionRow = {
  id: string
  label: string
  /** Lower-case short label used inside "Still to ask: …". */
  stillToAskLabel: string
  /** Rule (b): recorded text, or null when not recorded (grey italic "Not recorded"). */
  recordedValue: string | null
  /** Rule (a): comparison with client self-report. */
  client: InterviewRowClientState
  /** Self-report field key for Use / Use client's / Keep actions, when applicable. */
  fieldKey?: ClientFieldKey
  /** When set, row renders Yes / No buttons on its client/answer control. */
  yesNo?: {
    fieldKey: HeldYesNoFieldKey
    recorded: boolean | null
  }
  /** Optional direct navigation href (e.g. Funding claims open their claim page). */
  href?: string
  /** Display-only client info line (e.g. living.whoLivesWithLabel). */
  clientInfoLine?: string
  /** True when the practitioner has already settled a purple/yellow mismatch. */
  settled: boolean
  /** True when this row counts as "to check" (unsettled purple or yellow). */
  needsCheck: boolean
  /** True when this row counts as "to answer" (not recorded). */
  needsAnswer: boolean
}

export type StillToAskItem = {
  id: string
  label: string
  note: "skipped" | "in_person" | null
}

export type PartitionedSectionRows = {
  visibleRows: InterviewSectionRow[]
  stillToAsk: StillToAskItem[]
  toAnswer: number
  toCheck: number
  /** Unsettled purple client field keys (accepted all at once by "Accept N client changes and confirm"). */
  purpleFieldKeys: ClientFieldKey[]
  /** FM-11 warnings listing to-answer and to-check items. */
  warnings: string[]
}

/**
 * Compute the 4+2 client states on a Yes / No question row (Rule a).
 * Pure — directly unit-tested.
 */
export function yesNoRowClientState(input: {
  hasSelfReport: boolean
  clientAnswer: YesNoInPerson | null | undefined
  clientLabel?: string
  recorded: boolean | null
  recordedLabel?: string
  settledByPractitioner?: boolean
}): InterviewRowClientState {
  if (!input.hasSelfReport) return { kind: "none" }
  if (input.clientAnswer == null) return { kind: "skipped" }
  if (input.clientAnswer === IN_PERSON_VALUE) return { kind: "in_person" }

  const clientBool = input.clientAnswer === "yes"
  const label = input.clientLabel ?? (clientBool ? "Yes" : "No")
  if (input.recorded === null) {
    return { kind: "empty", label, clientYesNo: clientBool }
  }
  if (input.recorded === clientBool || input.settledByPractitioner) {
    return { kind: "same", label, clientYesNo: clientBool }
  }
  return {
    kind: "different",
    label,
    fileLabel: input.recordedLabel ?? (input.recorded ? "Yes" : "No"),
    clientYesNo: clientBool,
  }
}

/**
 * Partition rows for one of sections 1–10 into visible rows vs "Still to ask",
 * and compute the "to answer" and "to check" counts + FM-11 warnings.
 */
export function partitionSectionRows(
  rows: readonly InterviewSectionRow[]
): PartitionedSectionRows {
  const visibleRows: InterviewSectionRow[] = []
  const stillToAsk: StillToAskItem[] = []
  const purpleFieldKeys: ClientFieldKey[] = []
  const warnings: string[] = []
  let toAnswer = 0
  let toCheck = 0

  for (const row of rows) {
    if (row.needsAnswer) toAnswer += 1
    if (row.needsCheck) toCheck += 1
    if (row.client.kind === "empty" && !row.settled && row.fieldKey) {
      purpleFieldKeys.push(row.fieldKey)
    }

    const goesToStillToAsk =
      row.recordedValue == null &&
      !row.clientInfoLine &&
      (row.client.kind === "none" ||
        row.client.kind === "skipped" ||
        row.client.kind === "in_person")

    if (goesToStillToAsk) {
      stillToAsk.push({
        id: row.id,
        label: row.stillToAskLabel,
        note:
          row.client.kind === "skipped"
            ? "skipped"
            : row.client.kind === "in_person"
              ? "in_person"
              : null,
      })
    } else {
      visibleRows.push(row)
    }

    if (row.needsCheck && row.client.kind === "different") {
      warnings.push(`${row.label}: different from the client`)
    } else if (row.needsAnswer) {
      if (row.client.kind === "in_person") {
        warnings.push(`${row.label}: client wants to talk in person`)
      } else if (row.client.kind !== "empty") {
        warnings.push(`${row.label}: not recorded`)
      }
    }
  }

  return {
    visibleRows,
    stillToAsk,
    toAnswer,
    toCheck,
    purpleFieldKeys,
    warnings,
  }
}

/** Format "Still to ask: country of birth, language, religion (client: in person)". */
export function formatStillToAskItems(items: readonly StillToAskItem[]): string {
  return items
    .map((item) => {
      if (item.note === "in_person") return `${item.label} (client: in person)`
      if (item.note === "skipped") return `${item.label} (client skipped)`
      return item.label
    })
    .join(", ")
}

function textRowClientState(input: {
  hasSelfReport: boolean
  askedOnSelfReport: boolean
  clientText: string | null | undefined
  recordedValue: string | null
  decision: ClientFieldDecision | undefined
  /** For home language: only different when recorded text differs (not on No with empty text). */
  compareTextOnly?: boolean
  recordedTextForCompare?: string
}): InterviewRowClientState {
  if (!input.hasSelfReport || !input.askedOnSelfReport) return { kind: "none" }
  const clientText = (input.clientText ?? "").trim()
  if (!clientText) return { kind: "skipped" }
  if (clientText === IN_PERSON_VALUE) return { kind: "in_person" }

  const fileCompare = (input.recordedTextForCompare ?? input.recordedValue ?? "").trim()
  if (!fileCompare) {
    if (!input.compareTextOnly && input.recordedValue != null) {
      if (input.decision?.choice === "kept") return { kind: "same", label: clientText }
      return { kind: "different", label: clientText, fileLabel: input.recordedValue }
    }
    return { kind: "empty", label: clientText }
  }
  if (fileCompare === clientText || input.decision?.choice === "kept") {
    return { kind: "same", label: clientText }
  }
  return { kind: "different", label: clientText, fileLabel: input.recordedValue ?? fileCompare }
}

function makeRow(input: {
  id: string
  label: string
  stillToAskLabel?: string
  recordedValue: string | null
  client: InterviewRowClientState
  fieldKey?: ClientFieldKey
  yesNo?: InterviewSectionRow["yesNo"]
  href?: string
  clientInfoLine?: string
  decision?: ClientFieldDecision
  /** Set true for optional / follow-up rows that don't count as "to answer" when empty. */
  optionalWhenEmpty?: boolean
}): InterviewSectionRow {
  const settled = Boolean(input.decision) || input.client.kind === "same"
  const needsCheck =
    (input.client.kind === "empty" || input.client.kind === "different") && !settled
  const needsAnswer = input.recordedValue == null && !input.optionalWhenEmpty
  return {
    id: input.id,
    label: input.label,
    stillToAskLabel: input.stillToAskLabel ?? input.label.toLowerCase(),
    recordedValue: input.recordedValue,
    client: input.client,
    fieldKey: input.fieldKey,
    yesNo: input.yesNo,
    href: input.href,
    clientInfoLine: input.clientInfoLine,
    settled,
    needsCheck,
    needsAnswer,
  }
}

function yesNoText(flag: boolean | null, detail?: string): string | null {
  if (flag === null) return null
  if (!flag) return "No"
  const extra = detail?.trim()
  return extra ? `Yes — ${extra}` : "Yes"
}

export type BuildInterviewSections1To10Input = {
  contact: ContactDetailsClient
  clientDisplayName: string
  ageLabel: string
  claims: readonly InterviewClaimFactInput[]
  emergencyContactCount: number
  medicalContactCount: number
  medication: MedicationSupervisionRecord
  professionals: readonly ProfessionalOption[]
  demographics: Demographics
  relationships: readonly RelationshipRecord[]
  selfReport: BackgroundSelfReportV2 | null
  suggestions: ClientBackgroundSuggestions | null
  decisions: Readonly<Record<string, ClientFieldDecision>>
}

/** Build partitioned rows + counts for each of sections 1–10. */
export function buildInterviewSections1To10(
  input: BuildInterviewSections1To10Input
): Record<number, PartitionedSectionRows> {
  const hasSr = Boolean(input.selfReport)
  const sr = input.selfReport
  const decisions = input.decisions
  const id = input.demographics.identity
  const edu = input.demographics.education
  const occ = input.demographics.occupation
  const living = input.demographics.livingSituation

  // Section 1: Contact details
  const commsLines = formatCommunicationPreferenceLines({
    commsOptOut: input.contact.commsOptOut,
    reminderOptOut: input.contact.reminderOptOut,
    preSessionOptOut: input.contact.preSessionOptOut,
    postSessionOptOut: input.contact.postSessionOptOut,
    adminCommsOptOut: input.contact.adminCommsOptOut,
    onlineBookingPermitted: input.contact.onlineBookingPermitted,
  })
  const dobText = formatDobWithAge(input.contact.dateOfBirth, input.ageLabel)
  const section1Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s1_name",
      label: "Name",
      recordedValue: input.clientDisplayName.trim() || null,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s1_preferred_name",
      label: "Preferred name",
      recordedValue: input.contact.preferredName?.trim() || null,
      client: { kind: "none" },
      optionalWhenEmpty: true,
    }),
    makeRow({
      id: "s1_dob",
      label: "Date of birth",
      recordedValue: dobText === "Not recorded" ? null : dobText,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s1_phone",
      label: "Phone",
      recordedValue: formatAustralianPhone(input.contact.phone) || null,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s1_email",
      label: "Email",
      recordedValue: input.contact.email?.trim() || null,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s1_address",
      label: "Address",
      recordedValue: input.contact.address?.trim() || null,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s1_comms",
      label: "Communication preferences",
      recordedValue: commsLines.length > 0 ? commsLines.join("\n") : null,
      client: { kind: "none" },
    }),
  ]

  // Section 2: Funding
  const medicare = pickMedicareClaim([...input.claims])
  const ndisClaims = input.claims.filter((c) => isNdisClaim(c.claimTypeCode))
  const insurerClaims = input.claims.filter((c) => isInsurerClaim(c.claimTypeCode))
  const section2Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s2_medicare",
      label: "Medicare",
      recordedValue: medicare ? medicareFactLines(medicare).join(" · ") : null,
      href: medicare ? `/funding/claims/${medicare.claimId}` : undefined,
      client: { kind: "none" },
      optionalWhenEmpty: true,
    }),
    ...(ndisClaims.length > 0
      ? ndisClaims.map((claim) =>
          makeRow({
            id: `s2_ndis_${claim.claimId}`,
            label: "NDIS",
            recordedValue: claimGroupFactLines([claim], "ndis").join(" · ") || claim.claimTypeName,
            href: `/funding/claims/${claim.claimId}`,
            client: { kind: "none" },
          })
        )
      : [
          makeRow({
            id: "s2_ndis",
            label: "NDIS",
            recordedValue: null,
            client: { kind: "none" },
            optionalWhenEmpty: true,
          }),
        ]),
    ...(insurerClaims.length > 0
      ? insurerClaims.map((claim) =>
          makeRow({
            id: `s2_insurer_${claim.claimId}`,
            label: "Insurance or WorkCover",
            recordedValue:
              claimGroupFactLines([claim], "insurer").join(" · ") || claim.claimTypeName,
            href: `/funding/claims/${claim.claimId}`,
            client: { kind: "none" },
          })
        )
      : [
          makeRow({
            id: "s2_insurance",
            label: "Insurance or WorkCover",
            stillToAskLabel: "insurance or WorkCover",
            recordedValue: null,
            client: { kind: "none" },
            optionalWhenEmpty: true,
          }),
        ]),
  ]

  // Section 3: Emergency contacts (list section — empty list shows "No emergency contacts · ⊕ Add")
  const section3Rows: InterviewSectionRow[] =
    input.emergencyContactCount > 0
      ? []
      : [
          makeRow({
            id: "s3_emergency_missing",
            label: "Emergency contact",
            recordedValue: null,
            client: { kind: "none" },
          }),
        ]

  // Section 4: Treating professionals and medical supervision
  const medicationValue = formatMedicationSupervisionValue(
    input.medication,
    input.professionals
  )
  const section4Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s4_medication",
      label: "Medication",
      recordedValue: medicationValue,
      client: { kind: "none" },
    }),
  ]

  // Section 5: Gender and sexuality
  const orientationVal = !id.sexualOrientation
    ? null
    : id.sexualOrientation === "another"
      ? id.sexualOrientationOther.trim() || SEXUAL_ORIENTATION_LABELS.another
      : SEXUAL_ORIENTATION_LABELS[id.sexualOrientation]
  const pronounsVal =
    id.pronouns === "Other" ? id.pronounsOther.trim() || "Other" : id.pronouns.trim() || null
  const genderVal = id.genderIdentity.trim() || null
  const section5Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s5_sex",
      label: "Sex",
      recordedValue: id.sex.trim() || null,
      fieldKey: "identity.sex",
      decision: decisions["identity.sex"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.sex,
        recordedValue: id.sex.trim() || null,
        decision: decisions["identity.sex"],
      }),
    }),
    makeRow({
      id: "s5_gender",
      label: "Gender",
      recordedValue: genderVal,
      fieldKey: "identity.genderIdentity",
      decision: decisions["identity.genderIdentity"],
      optionalWhenEmpty: !sr || sr.genderDiffers !== "yes",
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: sr?.genderDiffers === "yes",
        clientText: sr?.genderDiffers === "yes" ? sr.genderIdentity : null,
        recordedValue: genderVal,
        decision: decisions["identity.genderIdentity"],
      }),
    }),
    makeRow({
      id: "s5_pronouns",
      label: "Pronouns",
      recordedValue: pronounsVal,
      fieldKey: "identity.pronouns",
      decision: decisions["identity.pronouns"],
      optionalWhenEmpty: !sr || sr.genderDiffers !== "yes",
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: sr?.genderDiffers === "yes",
        clientText: sr?.genderDiffers === "yes" ? sr.pronouns : null,
        recordedValue: pronounsVal,
        decision: decisions["identity.pronouns"],
      }),
    }),
    makeRow({
      id: "s5_orientation",
      label: "Sexual orientation",
      recordedValue: orientationVal,
      fieldKey: "identity.sexualOrientation",
      decision: decisions["identity.sexualOrientation"],
      client: { kind: "none" },
    }),
  ]

  // Section 6: Ethnicity and religion
  const bornVal =
    id.bornInAustralia === true ? "Yes" : id.bornInAustralia === false ? "No" : null
  const atsiVal = id.aboriginalTorresStrait
    ? ABORIGINAL_TORRES_STRAIT_LABELS[id.aboriginalTorresStrait]
    : null
  const culturalVal = id.raceEthnicity.trim()
    ? id.raceEthnicity.trim()
    : id.culturalBackgroundYesNo === true
      ? "Yes"
      : id.culturalBackgroundYesNo === false
        ? "No"
        : null
  const languageVal = id.primaryLanguage.trim()
    ? id.primaryLanguage.trim()
    : id.languageOtherThanEnglish === true
      ? "Yes"
      : id.languageOtherThanEnglish === false
        ? "No"
        : null
  const religionVal = id.religion.trim()
    ? id.religion.trim()
    : id.religionYesNo === true
      ? "Yes"
      : id.religionYesNo === false
        ? "No"
        : null

  const section6Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s6_born_in_australia",
      label: "Born in Australia",
      recordedValue: bornVal,
      client: { kind: "none" },
    }),
    ...(id.bornInAustralia === false
      ? [
          makeRow({
            id: "s6_country_of_birth",
            label: "Country of birth",
            recordedValue: id.countryOfBirth.trim() || null,
            client: { kind: "none" },
          }),
          makeRow({
            id: "s6_age_on_arrival",
            label: "Age on arrival in Australia",
            stillToAskLabel: "age on arrival",
            recordedValue: id.ageOnArrival != null ? String(id.ageOnArrival) : null,
            client: { kind: "none" },
          }),
        ]
      : []),
    makeRow({
      id: "s6_atsi",
      label: "Aboriginal or Torres Strait Islander",
      stillToAskLabel: "Aboriginal or Torres Strait Islander",
      recordedValue: atsiVal,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s6_cultural_background",
      label: "Cultural or ethnic background",
      stillToAskLabel: "cultural background",
      recordedValue: culturalVal,
      fieldKey: "identity.raceEthnicity",
      decision: decisions["identity.raceEthnicity"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.culturalBackground,
        recordedValue: culturalVal,
        recordedTextForCompare: id.raceEthnicity,
        decision: decisions["identity.raceEthnicity"],
      }),
    }),
    makeRow({
      id: "s6_language",
      label: "Language other than English at home",
      stillToAskLabel: "language",
      recordedValue: languageVal,
      fieldKey: "identity.primaryLanguage",
      decision: decisions["identity.primaryLanguage"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.language,
        recordedValue: languageVal,
        recordedTextForCompare: id.primaryLanguage,
        compareTextOnly: true,
        decision: decisions["identity.primaryLanguage"],
      }),
    }),
    makeRow({
      id: "s6_religion",
      label: "Religion or spiritual practice",
      stillToAskLabel: "religion",
      recordedValue: religionVal,
      fieldKey: "identity.religion",
      decision: decisions["identity.religion"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.religion,
        recordedValue: religionVal,
        recordedTextForCompare: id.religion,
        decision: decisions["identity.religion"],
      }),
    }),
  ]

  // Section 7: Disability
  const disabilityVal = yesNoText(id.disability, id.disabilityDetail)
  const section7Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s7_disability",
      label: "Disability",
      recordedValue: disabilityVal,
      fieldKey: "identity.disability",
      yesNo: { fieldKey: "identity.disability", recorded: id.disability },
      decision: decisions["identity.disability"],
      client: yesNoRowClientState({
        hasSelfReport: hasSr,
        clientAnswer: sr?.disability,
        clientLabel: input.suggestions?.identity.disability?.label,
        recorded: id.disability,
        recordedLabel: disabilityVal ?? undefined,
        settledByPractitioner: Boolean(decisions["identity.disability"]),
      }),
    }),
    makeRow({
      id: "s7_access_needs",
      label: "Access needs",
      recordedValue: id.accessibilityNeeds.trim() || null,
      fieldKey: "identity.accessibilityNeeds",
      decision: decisions["identity.accessibilityNeeds"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.accessNeeds,
        recordedValue: id.accessibilityNeeds.trim() || null,
        decision: decisions["identity.accessibilityNeeds"],
      }),
    }),
  ]

  // Section 8: Education
  const studyingVal = yesNoText(edu.currentlyStudying, edu.currentlyStudyingDetail)
  const disruptionVal = yesNoText(edu.disruption, edu.disruptionDetail)
  const section8Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s8_edu_level",
      label: "Highest level",
      recordedValue: edu.level.trim() || null,
      fieldKey: "education.level",
      decision: decisions["education.level"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.educationLevel,
        recordedValue: edu.level.trim() || null,
        decision: decisions["education.level"],
      }),
    }),
    makeRow({
      id: "s8_edu_field",
      label: "Field of study",
      recordedValue: edu.fieldOfStudy.trim() || null,
      fieldKey: "education.fieldOfStudy",
      decision: decisions["education.fieldOfStudy"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.fieldOfStudy,
        recordedValue: edu.fieldOfStudy.trim() || null,
        decision: decisions["education.fieldOfStudy"],
      }),
    }),
    makeRow({
      id: "s8_edu_studying",
      label: "Currently studying",
      recordedValue: studyingVal,
      fieldKey: "education.currentlyStudying",
      yesNo: { fieldKey: "education.currentlyStudying", recorded: edu.currentlyStudying },
      decision: decisions["education.currentlyStudying"],
      client: yesNoRowClientState({
        hasSelfReport: hasSr,
        clientAnswer: sr?.currentlyStudying,
        clientLabel: input.suggestions?.education.currentlyStudying?.label,
        recorded: edu.currentlyStudying,
        recordedLabel: studyingVal ?? undefined,
        settledByPractitioner: Boolean(decisions["education.currentlyStudying"]),
      }),
    }),
    makeRow({
      id: "s8_edu_disruption",
      label: "Study interrupted",
      recordedValue: disruptionVal,
      fieldKey: "education.disruption",
      yesNo: { fieldKey: "education.disruption", recorded: edu.disruption },
      decision: decisions["education.disruption"],
      client: yesNoRowClientState({
        hasSelfReport: hasSr,
        clientAnswer: sr?.studyInterrupted,
        clientLabel: input.suggestions?.education.disruption?.label,
        recorded: edu.disruption,
        recordedLabel: disruptionVal ?? undefined,
        settledByPractitioner: Boolean(decisions["education.disruption"]),
      }),
    }),
  ]

  // Section 9: Occupation and finance
  const workStatusVal = !occ.workStatus
    ? null
    : occ.workStatus === "other"
      ? occ.workStatusOther.trim() || WORK_STATUS_LABELS.other
      : WORK_STATUS_LABELS[occ.workStatus]
  const isEmployed =
    occ.workStatus !== "" && (EMPLOYED_WORK_STATUSES as readonly string[]).includes(occ.workStatus)
  const previousJobsVal =
    occ.previousJobs
      .map((job) => job.role.trim())
      .filter(Boolean)
      .join("; ") || null
  const financialVal = yesNoText(occ.financialConcerns)
  const section9Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s9_work_status",
      label: "Work status",
      recordedValue: workStatusVal,
      fieldKey: "occupation.workStatus",
      decision: decisions["occupation.workStatus"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: input.suggestions?.occupation.workStatus?.label,
        recordedValue: workStatusVal,
        decision: decisions["occupation.workStatus"],
      }),
    }),
    makeRow({
      id: "s9_role",
      label: "Role",
      recordedValue: occ.role.trim() || null,
      fieldKey: "occupation.role",
      decision: decisions["occupation.role"],
      optionalWhenEmpty: !isEmployed,
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: Boolean(input.suggestions?.occupation.role),
        clientText: input.suggestions?.occupation.role?.label,
        recordedValue: occ.role.trim() || null,
        decision: decisions["occupation.role"],
      }),
    }),
    makeRow({
      id: "s9_previous_jobs",
      label: "Previous jobs",
      recordedValue: previousJobsVal,
      fieldKey: "occupation.previousJob",
      decision: decisions["occupation.previousJob"],
      optionalWhenEmpty: !input.suggestions?.occupation.previousJob,
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: Boolean(input.suggestions?.occupation.previousJob),
        clientText: input.suggestions?.occupation.previousJob?.label,
        recordedValue: previousJobsVal,
        recordedTextForCompare:
          input.suggestions?.occupation.previousJob &&
          occ.previousJobs.some(
            (job) => job.role.trim() === input.suggestions!.occupation.previousJob!.apply.role.trim()
          )
            ? input.suggestions.occupation.previousJob.label
            : previousJobsVal ?? "",
        decision: decisions["occupation.previousJob"],
      }),
    }),
    makeRow({
      id: "s9_financial",
      label: "Financial hardship",
      recordedValue: financialVal,
      fieldKey: "occupation.financialConcerns",
      yesNo: { fieldKey: "occupation.financialConcerns", recorded: occ.financialConcerns },
      decision: decisions["occupation.financialConcerns"],
      client: yesNoRowClientState({
        hasSelfReport: hasSr,
        clientAnswer: sr?.hardToAfford,
        recorded: occ.financialConcerns,
        recordedLabel: financialVal ?? undefined,
        settledByPractitioner: Boolean(decisions["occupation.financialConcerns"]),
      }),
    }),
  ]

  // Section 10: Living situation
  const householdLabel = formatLivingWhoLine(living)
  const memberLines = formatLivingMemberLines(living, [...input.relationships])
  const whoVal = [householdLabel, ...memberLines].filter(Boolean).join("\n") || null
  const section10Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s10_who",
      label: "Who lives in the home",
      recordedValue: whoVal,
      client: { kind: "none" },
      clientInfoLine: input.suggestions?.living.whoLivesWithLabel,
    }),
    makeRow({
      id: "s10_housing_type",
      label: "Housing type",
      recordedValue: living.housingType.trim() || null,
      fieldKey: "living.housingType",
      decision: decisions["living.housingType"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.housingType,
        recordedValue: living.housingType.trim() || null,
        decision: decisions["living.housingType"],
      }),
    }),
    makeRow({
      id: "s10_housing_security",
      label: "Housing security",
      recordedValue: living.housingStability.trim() || null,
      fieldKey: "living.housingStability",
      decision: decisions["living.housingStability"],
      client: textRowClientState({
        hasSelfReport: hasSr,
        askedOnSelfReport: true,
        clientText: sr?.housingSecurity,
        recordedValue: living.housingStability.trim() || null,
        decision: decisions["living.housingStability"],
      }),
    }),
  ]

  return {
    1: partitionSectionRows(section1Rows),
    2: partitionSectionRows(section2Rows),
    3: partitionSectionRows(section3Rows),
    4: partitionSectionRows(section4Rows),
    5: partitionSectionRows(section5Rows),
    6: partitionSectionRows(section6Rows),
    7: partitionSectionRows(section7Rows),
    8: partitionSectionRows(section8Rows),
    9: partitionSectionRows(section9Rows),
    10: partitionSectionRows(section10Rows),
  }
}
