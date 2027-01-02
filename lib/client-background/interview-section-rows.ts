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
  emptyMedicationSupervision,
} from "@/lib/client-background/types"
import { formatCommunicationPreferenceLines } from "@/lib/clients/communication-summary"
import { formatAustralianPhone } from "@/lib/format/phone"
import { isInsurerClaim, isNdisClaim } from "@/lib/funding/format"

/**
 * Rule (a): how a row compares with the client's self-report answer.
 * - none: not asked on the self-report, or no self-report
 * - skipped: the client left the question blank
 * - in_person: the client chose to talk about it in person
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
  /** Optional muted note under a Yes line (e.g. Current stressors, Round ST.2). */
  note?: string | null
  /** Rule (a): comparison with client self-report. */
  client: InterviewRowClientState
  /** Self-report field key for Use / Use client's / Keep actions, when applicable. */
  fieldKey?: ClientFieldKey
  /** When set, row renders Yes / No buttons on its client/answer control. */
  yesNo?: {
    fieldKey: HeldYesNoFieldKey
    recorded: boolean | null
  }
  /** Always-shown inline Yes / No buttons (e.g. Current stressors), ready for client colours. */
  inlineYesNo?: {
    key: string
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
  clientDetail?: string
  recorded: boolean | null
  recordedLabel?: string
  recordedDetail?: string
  settledByPractitioner?: boolean
}): InterviewRowClientState {
  if (!input.hasSelfReport) return { kind: "none" }
  if (input.clientAnswer == null) return { kind: "skipped" }
  if (input.clientAnswer === IN_PERSON_VALUE) return { kind: "in_person" }

  const clientBool = input.clientAnswer === "yes"
  const clientDetail = (input.clientDetail ?? "").trim()
  const label =
    input.clientLabel ??
    (clientBool ? (clientDetail ? `Yes — ${clientDetail}` : "Yes") : "No")
  if (input.recorded === null) {
    return { kind: "empty", label, clientYesNo: clientBool }
  }
  const detailMatches =
    !clientBool ||
    !clientDetail ||
    (input.recordedDetail ?? "").trim() === clientDetail
  if ((input.recorded === clientBool && detailMatches) || input.settledByPractitioner) {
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
    stillToAskLabel: input.stillToAskLabel ?? input.label.charAt(0).toLowerCase() + input.label.slice(1),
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
  contact: Omit<ContactDetailsClient, "notes">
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

/** Background's Life now: sections 5 to 10 as recorded, with no client lines (IV-10). */
export function buildLifeNowRows(
  input: Pick<BuildInterviewSections1To10Input, "demographics" | "relationships">
): Record<number, PartitionedSectionRows> {
  return buildInterviewSections1To10({
    ...input,
    contact: NO_CONTACT,
    clientDisplayName: "",
    ageLabel: "",
    claims: [],
    emergencyContactCount: 0,
    medicalContactCount: 0,
    medication: emptyMedicationSupervision(),
    professionals: [],
    selfReport: null,
    suggestions: null,
    decisions: {},
  })
}

const NO_CONTACT: BuildInterviewSections1To10Input["contact"] = {
  firstName: "",
  preferredName: null,
  lastName: "",
  dateOfBirth: null,
  email: null,
  phone: null,
  address: null,
  commsOptOut: false,
  reminderOptOut: false,
  preSessionOptOut: false,
  postSessionOptOut: false,
  adminCommsOptOut: false,
  onlineBookingPermitted: false,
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

  // Section 5: Gender and sexuality (no self-report answers in v5 — plain rows, no colour)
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
      client: { kind: "none" },
    }),
    makeRow({
      id: "s5_gender",
      label: "Gender",
      recordedValue: genderVal,
      optionalWhenEmpty: true,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s5_pronouns",
      label: "Pronouns",
      recordedValue: pronounsVal,
      optionalWhenEmpty: true,
      client: { kind: "none" },
    }),
    makeRow({
      id: "s5_orientation",
      label: "Sexual orientation",
      recordedValue: orientationVal,
      client: { kind: "none" },
    }),
  ]

  // Section 6: Ethnicity and religion
  const isV5Sr = hasSr && sr?.sourceVersion !== 4
  const bornVal =
    id.bornInAustralia === true ? "Yes" : id.bornInAustralia === false ? "No" : null
  const atsiVal = id.aboriginalTorresStrait
    ? ABORIGINAL_TORRES_STRAIT_LABELS[id.aboriginalTorresStrait]
    : null
  const culturalRecordedFlag =
    id.culturalBackgroundYesNo ?? (id.raceEthnicity.trim() ? true : null)
  const culturalVal = yesNoText(culturalRecordedFlag, id.raceEthnicity)
  const languageRecordedFlag =
    id.languageOtherThanEnglish ?? (id.primaryLanguage.trim() ? true : null)
  const languageVal = yesNoText(languageRecordedFlag, id.primaryLanguage)
  const religionRecordedFlag =
    id.religionYesNo ?? (id.religion.trim() ? true : null)
  const religionVal = yesNoText(religionRecordedFlag, id.religion)

  const showBornOverseasRows =
    id.bornInAustralia === false || (isV5Sr && sr?.bornInAustralia === "no")

  const atsiClientState: InterviewRowClientState = !isV5Sr
    ? { kind: "none" }
    : sr?.aboriginalTorresStrait == null
      ? { kind: "skipped" }
      : sr.aboriginalTorresStrait === IN_PERSON_VALUE
        ? { kind: "in_person" }
        : (() => {
            const clientVal = sr.aboriginalTorresStrait
            const label = clientVal === "yes" ? "Yes" : "No"
            if (id.aboriginalTorresStrait === null) return { kind: "empty", label }
            if (
              id.aboriginalTorresStrait === clientVal ||
              decisions["identity.aboriginalTorresStrait"]?.choice === "kept"
            ) {
              return { kind: "same", label }
            }
            return { kind: "different", label, fileLabel: atsiVal ?? "" }
          })()

  const section6Rows: InterviewSectionRow[] = [
    makeRow({
      id: "s6_born_in_australia",
      label: "Born in Australia",
      recordedValue: bornVal,
      fieldKey: "identity.bornInAustralia",
      yesNo: { fieldKey: "identity.bornInAustralia", recorded: id.bornInAustralia },
      decision: decisions["identity.bornInAustralia"],
      client: isV5Sr
        ? yesNoRowClientState({
            hasSelfReport: true,
            clientAnswer: sr?.bornInAustralia,
            recorded: id.bornInAustralia,
            settledByPractitioner: Boolean(decisions["identity.bornInAustralia"]),
          })
        : { kind: "none" },
    }),
    ...(showBornOverseasRows
      ? [
          makeRow({
            id: "s6_country_of_birth",
            label: "Country of birth",
            recordedValue: id.countryOfBirth.trim() || null,
            fieldKey: "identity.countryOfBirth",
            decision: decisions["identity.countryOfBirth"],
            client: textRowClientState({
              hasSelfReport: hasSr,
              askedOnSelfReport: isV5Sr && sr?.bornInAustralia === "no",
              clientText: sr?.countryOfBirth,
              recordedValue: id.countryOfBirth.trim() || null,
              decision: decisions["identity.countryOfBirth"],
            }),
          }),
          makeRow({
            id: "s6_age_on_arrival",
            label: "Age on arrival in Australia",
            stillToAskLabel: "age on arrival",
            recordedValue: id.ageOnArrival != null ? String(id.ageOnArrival) : null,
            fieldKey: "identity.ageOnArrival",
            decision: decisions["identity.ageOnArrival"],
            client: textRowClientState({
              hasSelfReport: hasSr,
              askedOnSelfReport: isV5Sr && sr?.bornInAustralia === "no",
              clientText: sr?.ageOnArrival != null ? String(sr.ageOnArrival) : null,
              recordedValue: id.ageOnArrival != null ? String(id.ageOnArrival) : null,
              decision: decisions["identity.ageOnArrival"],
            }),
          }),
        ]
      : []),
    makeRow({
      id: "s6_atsi",
      label: "Aboriginal or Torres Strait Islander",
      stillToAskLabel: "Aboriginal or Torres Strait Islander",
      recordedValue: atsiVal,
      fieldKey: "identity.aboriginalTorresStrait",
      decision: decisions["identity.aboriginalTorresStrait"],
      client: atsiClientState,
    }),
    makeRow({
      id: "s6_cultural_background",
      label: "Cultural or ethnic background",
      stillToAskLabel: "cultural background",
      recordedValue: culturalVal,
      fieldKey: "identity.raceEthnicity",
      decision: decisions["identity.raceEthnicity"],
      client: isV5Sr
        ? yesNoRowClientState({
            hasSelfReport: true,
            clientAnswer: sr?.culturalBackgroundYesNo,
            clientLabel: input.suggestions?.identity.raceEthnicity?.label,
            clientDetail:
              sr?.culturalBackgroundYesNo === "yes" ? sr.culturalBackground : "",
            recorded: culturalRecordedFlag,
            recordedLabel: culturalVal ?? undefined,
            recordedDetail: id.raceEthnicity,
            settledByPractitioner: Boolean(decisions["identity.raceEthnicity"]),
          })
        : { kind: "none" },
    }),
    makeRow({
      id: "s6_language",
      label: "Language other than English at home",
      stillToAskLabel: "language",
      recordedValue: languageVal,
      fieldKey: "identity.primaryLanguage",
      decision: decisions["identity.primaryLanguage"],
      client: isV5Sr
        ? yesNoRowClientState({
            hasSelfReport: true,
            clientAnswer: sr?.languageOtherThanEnglish,
            clientLabel: input.suggestions?.identity.primaryLanguage?.label,
            clientDetail:
              sr?.languageOtherThanEnglish === "yes" ? sr.language : "",
            recorded: languageRecordedFlag,
            recordedLabel: languageVal ?? undefined,
            recordedDetail: id.primaryLanguage,
            settledByPractitioner: Boolean(decisions["identity.primaryLanguage"]),
          })
        : { kind: "none" },
    }),
    makeRow({
      id: "s6_religion",
      label: "Religion or spiritual practice",
      stillToAskLabel: "religion",
      recordedValue: religionVal,
      fieldKey: "identity.religion",
      decision: decisions["identity.religion"],
      client: isV5Sr
        ? yesNoRowClientState({
            hasSelfReport: true,
            clientAnswer: sr?.religionYesNo,
            clientLabel: input.suggestions?.identity.religion?.label,
            clientDetail: sr?.religionYesNo === "yes" ? sr.religion : "",
            recorded: religionRecordedFlag,
            recordedLabel: religionVal ?? undefined,
            recordedDetail: id.religion,
            settledByPractitioner: Boolean(decisions["identity.religion"]),
          })
        : textRowClientState({
            hasSelfReport: hasSr,
            askedOnSelfReport: Boolean(sr?.religion.trim()),
            clientText: sr?.religion,
            recordedValue: religionVal,
            recordedTextForCompare: id.religion,
            decision: decisions["identity.religion"],
          }),
    }),
  ]

  // Section 7: Disability
  const disabilityVal = yesNoText(id.disability, id.disabilityDetail)
  const accessNeedsRecorded = id.accessibilityNeeds.trim() || null
  const accessNeedsClient: InterviewRowClientState = !hasSr
    ? { kind: "none" }
    : isV5Sr
      ? sr?.accessNeedsYesNo == null
        ? { kind: "skipped" }
        : sr.accessNeedsYesNo === IN_PERSON_VALUE
          ? { kind: "in_person" }
          : sr.accessNeedsYesNo === "no"
            ? (() => {
                if (!accessNeedsRecorded) return { kind: "empty", label: "No" }
                const lower = accessNeedsRecorded.toLowerCase()
                if (
                  lower === "none" ||
                  lower === "no" ||
                  decisions["identity.accessibilityNeeds"]?.choice === "kept"
                ) {
                  return { kind: "same", label: "No" }
                }
                return { kind: "different", label: "No", fileLabel: accessNeedsRecorded }
              })()
            : (() => {
                const detail = sr.accessNeeds.trim()
                const label = detail ? `Yes — ${detail}` : "Yes"
                const expected = detail || "Yes"
                if (!accessNeedsRecorded) return { kind: "empty", label }
                if (
                  accessNeedsRecorded === expected ||
                  decisions["identity.accessibilityNeeds"]?.choice === "kept"
                ) {
                  return { kind: "same", label }
                }
                return { kind: "different", label, fileLabel: accessNeedsRecorded }
              })()
      : textRowClientState({
          hasSelfReport: hasSr,
          askedOnSelfReport: Boolean(sr?.accessNeeds.trim()),
          clientText: sr?.accessNeeds,
          recordedValue: accessNeedsRecorded,
          decision: decisions["identity.accessibilityNeeds"],
        })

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
        clientDetail: sr?.disability === "yes" ? sr.disabilityDetail : "",
        recorded: id.disability,
        recordedLabel: disabilityVal ?? undefined,
        recordedDetail: id.disabilityDetail,
        settledByPractitioner: Boolean(decisions["identity.disability"]),
      }),
    }),
    makeRow({
      id: "s7_access_needs",
      label: "Access needs",
      recordedValue: accessNeedsRecorded,
      fieldKey: "identity.accessibilityNeeds",
      decision: decisions["identity.accessibilityNeeds"],
      client: accessNeedsClient,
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
