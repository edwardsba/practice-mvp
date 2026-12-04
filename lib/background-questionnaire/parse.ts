/**
 * Pure parser: shared-form response rows → BackgroundSelfReportV2 (v5, Round BR.6).
 */

import {
  IN_PERSON_VALUE,
  parseHistoryListEntry,
  type HistoryListEntry,
} from "@/lib/assessments/form-lists"
import {
  BACKGROUND_SR_ELEMENTS,
  BACKGROUND_SR_V5_ADDED_KEYS,
  BACKGROUND_SR_V5_REMOVED_KEYS,
  BACKGROUND_SR_V6_RETIRED_KEYS,
} from "@/lib/assessments/definitions/background-sr"
import {
  CLIENT_RELATIONSHIP_STATUSES,
  EDUCATION_LEVEL_OPTIONS,
  HOUSING_STABILITY_OPTIONS,
  HOUSING_TYPE_OPTIONS,
  WORK_STATUSES,
  type ClientRelationshipStatus,
  type WorkStatus,
} from "@/lib/client-background/types"
import {
  LIVES_WITH_SELF_REPORT_VALUES,
  type BackgroundResponseRow,
  type BackgroundSelfReportV2,
  type FamHistoryAnswer,
  type LivesWithSelfReportValue,
  type YesNoInPerson,
} from "@/lib/background-questionnaire/types"

const KNOWN_KEYS = new Set(BACKGROUND_SR_ELEMENTS.map((el) => el.elementKey))
const V5_ADDED_KEYS = new Set<string>(BACKGROUND_SR_V5_ADDED_KEYS)
const V4_REMOVED_KEYS = new Set<string>(BACKGROUND_SR_V5_REMOVED_KEYS)
const V6_RETIRED_KEYS = new Set<string>(BACKGROUND_SR_V6_RETIRED_KEYS)

const FAM_HISTORY_VALUES = ["yes", "no", "not_sure", IN_PERSON_VALUE] as const

export type ParseBackgroundSelfReportResult = {
  report: BackgroundSelfReportV2
  /** Element keys present in rows but not part of BACKGROUND_SR v5. */
  droppedUnknownKeys: string[]
  /** Values dropped as blank, invalid, or unparseable. */
  droppedValues: Array<{ elementKey: string; responseValue: string; reason: string }>
}

export function emptyBackgroundSelfReportV2(): BackgroundSelfReportV2 {
  return {
    version: 2,
    sourceVersion: 6,
    bornInAustralia: null,
    countryOfBirth: "",
    ageOnArrival: null,
    aboriginalTorresStrait: null,
    culturalBackgroundYesNo: null,
    culturalBackground: "",
    languageOtherThanEnglish: null,
    language: "",
    religionYesNo: null,
    religion: "",
    disability: null,
    disabilityDetail: "",
    accessNeedsYesNo: null,
    accessNeeds: "",
    educationLevel: null,
    fieldOfStudy: "",
    currentlyStudying: null,
    studyingDetail: "",
    studyInterrupted: null,
    interruptedDetail: "",
    workStatus: null,
    jobRole: "",
    employer: "",
    recentJob: "",
    workOther: "",
    hardToAfford: null,
    relationshipStatus: null,
    marriedBefore: null,
    otherPastRelationships: null,
    hasChildren: null,
    livesWith: [],
    livesWithOthers: "",
    housingType: null,
    housingSecurity: null,
    histPhysical: null,
    histPhysicalList: [],
    histSubstance: null,
    histMental: null,
    histMentalList: [],
    histSelfharm: null,
    histTrauma: null,
    famPhysical: null,
    famSubstance: null,
    famMental: null,
    famOtherEvents: null,
  }
}

function isOneOf<T extends string>(value: string, allowed: readonly T[]): value is T {
  return (allowed as readonly string[]).includes(value)
}

function asTrimmed(value: string): string {
  return value.trim()
}

function parseYesNoInPerson(
  raw: string,
  dropped: ParseBackgroundSelfReportResult["droppedValues"],
  elementKey: string
): YesNoInPerson | null {
  const value = asTrimmed(raw)
  if (!value) {
    dropped.push({ elementKey, responseValue: raw, reason: "blank" })
    return null
  }
  if (value === "yes" || value === "no" || value === IN_PERSON_VALUE) return value
  dropped.push({ elementKey, responseValue: raw, reason: "invalid_yes_no" })
  return null
}

function parseFamHistory(
  raw: string,
  dropped: ParseBackgroundSelfReportResult["droppedValues"],
  elementKey: string
): FamHistoryAnswer | null {
  const value = asTrimmed(raw)
  if (!value) {
    dropped.push({ elementKey, responseValue: raw, reason: "blank" })
    return null
  }
  if (isOneOf(value, FAM_HISTORY_VALUES)) return value
  dropped.push({ elementKey, responseValue: raw, reason: "invalid_choice" })
  return null
}

function parseSingleChoice<T extends string>(
  raw: string,
  allowed: readonly T[],
  dropped: ParseBackgroundSelfReportResult["droppedValues"],
  elementKey: string
): T | null {
  const value = asTrimmed(raw)
  if (!value) {
    dropped.push({ elementKey, responseValue: raw, reason: "blank" })
    return null
  }
  if (isOneOf(value, allowed)) return value
  dropped.push({ elementKey, responseValue: raw, reason: "invalid_choice" })
  return null
}

function parseText(
  raw: string,
  dropped: ParseBackgroundSelfReportResult["droppedValues"],
  elementKey: string
): string {
  const value = asTrimmed(raw)
  if (!value) {
    dropped.push({ elementKey, responseValue: raw, reason: "blank" })
    return ""
  }
  return value
}

function parseWholeAge(
  raw: string,
  dropped: ParseBackgroundSelfReportResult["droppedValues"],
  elementKey: string
): number | null {
  const value = asTrimmed(raw)
  if (!value) {
    dropped.push({ elementKey, responseValue: raw, reason: "blank" })
    return null
  }
  if (!/^\d+$/.test(value)) {
    dropped.push({ elementKey, responseValue: raw, reason: "invalid_whole_number" })
    return null
  }
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 130) {
    dropped.push({ elementKey, responseValue: raw, reason: "invalid_whole_number" })
    return null
  }
  return parsed
}

function valuesForKey(rows: BackgroundResponseRow[], elementKey: string): string[] {
  return rows
    .filter((row) => row.elementKey === elementKey)
    .sort((a, b) => (a.responseOrder ?? 0) - (b.responseOrder ?? 0))
    .map((row) => row.responseValue)
}

function parseHistoryList(
  values: string[],
  elementKey: string,
  dropped: ParseBackgroundSelfReportResult["droppedValues"]
): HistoryListEntry[] {
  const out: HistoryListEntry[] = []
  for (const raw of values) {
    if (typeof raw !== "string" || !raw.trim()) {
      dropped.push({ elementKey, responseValue: raw ?? "", reason: "blank_list_entry" })
      continue
    }
    const entry = parseHistoryListEntry(raw)
    if (!entry) {
      dropped.push({ elementKey, responseValue: raw, reason: "invalid_history_list" })
      continue
    }
    out.push(entry)
  }
  return out
}

function firstOrNull(values: string[]): string | null {
  return values.length > 0 ? values[0]! : null
}

/**
 * Parse stored assessment response rows into a typed self-report.
 * Unknown or removed keys (including v4 sex, gender, pronouns, people lists,
 * caregivers, language, cultural_background) are dropped cleanly and never
 * produce client lines.
 */
export function parseBackgroundSelfReport(
  rows: readonly BackgroundResponseRow[]
): ParseBackgroundSelfReportResult {
  const droppedUnknownKeys: string[] = []
  const droppedValues: ParseBackgroundSelfReportResult["droppedValues"] = []
  const seenUnknown = new Set<string>()

  let hasV5OnlyKey = false
  let hasRemovedV4Key = false
  let hasRetiredV6Key = false

  for (const row of rows) {
    if (V5_ADDED_KEYS.has(row.elementKey)) hasV5OnlyKey = true
    if (V4_REMOVED_KEYS.has(row.elementKey)) hasRemovedV4Key = true
    if (V6_RETIRED_KEYS.has(row.elementKey)) hasRetiredV6Key = true
    if (
      !KNOWN_KEYS.has(row.elementKey) &&
      !V6_RETIRED_KEYS.has(row.elementKey) &&
      !seenUnknown.has(row.elementKey)
    ) {
      seenUnknown.add(row.elementKey)
      droppedUnknownKeys.push(row.elementKey)
    }
  }

  const report = emptyBackgroundSelfReportV2()
  if (hasRemovedV4Key && !hasV5OnlyKey) {
    report.sourceVersion = 4
  } else if (hasRetiredV6Key) {
    report.sourceVersion = 5
  }
  const list = [...rows]

  // --- 1. Ethnicity and religion ---
  const bornRaw = firstOrNull(valuesForKey(list, "bsr_born_in_australia"))
  if (bornRaw != null) {
    report.bornInAustralia = parseYesNoInPerson(
      bornRaw,
      droppedValues,
      "bsr_born_in_australia"
    )
  }
  for (const raw of valuesForKey(list, "bsr_country_of_birth")) {
    const text = parseText(raw, droppedValues, "bsr_country_of_birth")
    if (text) report.countryOfBirth = text
  }
  const ageOnArrivalRaw = firstOrNull(valuesForKey(list, "bsr_age_on_arrival"))
  if (ageOnArrivalRaw != null) {
    report.ageOnArrival = parseWholeAge(
      ageOnArrivalRaw,
      droppedValues,
      "bsr_age_on_arrival"
    )
  }
  const atsiRaw = firstOrNull(valuesForKey(list, "bsr_atsi"))
  if (atsiRaw != null) {
    report.aboriginalTorresStrait = parseYesNoInPerson(
      atsiRaw,
      droppedValues,
      "bsr_atsi"
    )
  }
  const culturalYnRaw = firstOrNull(valuesForKey(list, "bsr_cultural_background_yn"))
  if (culturalYnRaw != null) {
    report.culturalBackgroundYesNo = parseYesNoInPerson(
      culturalYnRaw,
      droppedValues,
      "bsr_cultural_background_yn"
    )
  }
  for (const raw of valuesForKey(list, "bsr_cultural_background")) {
    const text = parseText(raw, droppedValues, "bsr_cultural_background")
    if (text) report.culturalBackground = text
  }
  const languageOtherRaw = firstOrNull(valuesForKey(list, "bsr_language_other"))
  if (languageOtherRaw != null) {
    report.languageOtherThanEnglish = parseYesNoInPerson(
      languageOtherRaw,
      droppedValues,
      "bsr_language_other"
    )
  }
  for (const raw of valuesForKey(list, "bsr_language")) {
    const text = parseText(raw, droppedValues, "bsr_language")
    if (text) report.language = text
  }
  const religionYnRaw = firstOrNull(valuesForKey(list, "bsr_religion_yn"))
  if (religionYnRaw != null) {
    report.religionYesNo = parseYesNoInPerson(
      religionYnRaw,
      droppedValues,
      "bsr_religion_yn"
    )
  }
  for (const raw of valuesForKey(list, "religion")) {
    const text = parseText(raw, droppedValues, "religion")
    if (text) report.religion = text
  }

  // --- 2. Disability ---
  const disabilityRaw = firstOrNull(valuesForKey(list, "disability"))
  if (disabilityRaw != null) {
    report.disability = parseYesNoInPerson(disabilityRaw, droppedValues, "disability")
  }
  for (const raw of valuesForKey(list, "bsr_disability_detail")) {
    const text = parseText(raw, droppedValues, "bsr_disability_detail")
    if (text) report.disabilityDetail = text
  }
  const accessNeedsYnRaw = firstOrNull(valuesForKey(list, "bsr_access_needs_yn"))
  if (accessNeedsYnRaw != null) {
    report.accessNeedsYesNo = parseYesNoInPerson(
      accessNeedsYnRaw,
      droppedValues,
      "bsr_access_needs_yn"
    )
  }
  for (const raw of valuesForKey(list, "access_needs")) {
    const text = parseText(raw, droppedValues, "access_needs")
    if (text) report.accessNeeds = text
  }

  // --- 3. Education ---
  const educationRaw = firstOrNull(valuesForKey(list, "education_level"))
  if (educationRaw != null) {
    report.educationLevel = parseSingleChoice(
      educationRaw,
      EDUCATION_LEVEL_OPTIONS as readonly string[],
      droppedValues,
      "education_level"
    )
  }
  for (const raw of valuesForKey(list, "field_of_study")) {
    const text = parseText(raw, droppedValues, "field_of_study")
    if (text) report.fieldOfStudy = text
  }
  const studyingRaw = firstOrNull(valuesForKey(list, "currently_studying"))
  if (studyingRaw != null) {
    report.currentlyStudying = parseYesNoInPerson(
      studyingRaw,
      droppedValues,
      "currently_studying"
    )
  }
  for (const raw of valuesForKey(list, "studying_detail")) {
    const text = parseText(raw, droppedValues, "studying_detail")
    if (text) report.studyingDetail = text
  }
  const interruptedRaw = firstOrNull(valuesForKey(list, "study_interrupted"))
  if (interruptedRaw != null) {
    report.studyInterrupted = parseYesNoInPerson(
      interruptedRaw,
      droppedValues,
      "study_interrupted"
    )
  }
  report.interruptedDetail = ""

  // --- 4. Occupation and finance ---
  const workRaw = firstOrNull(valuesForKey(list, "work_status"))
  if (workRaw != null) {
    report.workStatus = parseSingleChoice(
      workRaw,
      WORK_STATUSES as readonly WorkStatus[],
      droppedValues,
      "work_status"
    )
  }
  for (const raw of valuesForKey(list, "job_role")) {
    const text = parseText(raw, droppedValues, "job_role")
    if (text) report.jobRole = text
  }
  report.employer = ""
  for (const raw of valuesForKey(list, "recent_job")) {
    const text = parseText(raw, droppedValues, "recent_job")
    if (text) report.recentJob = text
  }
  for (const raw of valuesForKey(list, "work_other")) {
    const text = parseText(raw, droppedValues, "work_other")
    if (text) report.workOther = text
  }
  const hardRaw = firstOrNull(valuesForKey(list, "hard_to_afford"))
  if (hardRaw != null) {
    report.hardToAfford = parseYesNoInPerson(hardRaw, droppedValues, "hard_to_afford")
  }

  // --- 5. Relationships ---
  const relRaw = firstOrNull(valuesForKey(list, "relationship_status"))
  if (relRaw != null) {
    if (asTrimmed(relRaw) === IN_PERSON_VALUE) {
      report.relationshipStatus = IN_PERSON_VALUE
    } else {
      report.relationshipStatus = parseSingleChoice(
        relRaw,
        CLIENT_RELATIONSHIP_STATUSES as readonly ClientRelationshipStatus[],
        droppedValues,
        "relationship_status"
      )
    }
  }
  const marriedBeforeRaw = firstOrNull(valuesForKey(list, "bsr_married_before"))
  if (marriedBeforeRaw != null) {
    report.marriedBefore = parseYesNoInPerson(
      marriedBeforeRaw,
      droppedValues,
      "bsr_married_before"
    )
  }
  const otherPastRaw = firstOrNull(valuesForKey(list, "bsr_other_past_relationships"))
  if (otherPastRaw != null) {
    report.otherPastRelationships = parseYesNoInPerson(
      otherPastRaw,
      droppedValues,
      "bsr_other_past_relationships"
    )
  }
  const hasChildrenRaw = firstOrNull(valuesForKey(list, "bsr_has_children"))
  if (hasChildrenRaw != null) {
    report.hasChildren = parseYesNoInPerson(
      hasChildrenRaw,
      droppedValues,
      "bsr_has_children"
    )
  }

  // --- 6. Living situation ---
  const livesSeen = new Set<LivesWithSelfReportValue>()
  for (const raw of valuesForKey(list, "lives_with")) {
    const value = asTrimmed(raw)
    if (!value) {
      droppedValues.push({ elementKey: "lives_with", responseValue: raw, reason: "blank" })
      continue
    }
    if (isOneOf(value, LIVES_WITH_SELF_REPORT_VALUES)) {
      livesSeen.add(value)
      continue
    }
    droppedValues.push({ elementKey: "lives_with", responseValue: raw, reason: "invalid_choice" })
  }
  report.livesWith = LIVES_WITH_SELF_REPORT_VALUES.filter((key) => livesSeen.has(key))
  report.livesWithOthers = ""

  const housingTypeRaw = firstOrNull(valuesForKey(list, "housing_type"))
  if (housingTypeRaw != null) {
    report.housingType = parseSingleChoice(
      housingTypeRaw,
      HOUSING_TYPE_OPTIONS as readonly string[],
      droppedValues,
      "housing_type"
    )
  }
  const housingSecurityRaw = firstOrNull(valuesForKey(list, "housing_security"))
  if (housingSecurityRaw != null) {
    report.housingSecurity = parseSingleChoice(
      housingSecurityRaw,
      HOUSING_STABILITY_OPTIONS as readonly string[],
      droppedValues,
      "housing_security"
    )
  }

  // --- 7. Your history ---
  const histPhysicalRaw = firstOrNull(valuesForKey(list, "hist_physical"))
  if (histPhysicalRaw != null) {
    report.histPhysical = parseYesNoInPerson(
      histPhysicalRaw,
      droppedValues,
      "hist_physical"
    )
  }
  report.histPhysicalList = parseHistoryList(
    valuesForKey(list, "hist_physical_list"),
    "hist_physical_list",
    droppedValues
  )
  const histSubstanceRaw = firstOrNull(valuesForKey(list, "hist_substance"))
  if (histSubstanceRaw != null) {
    report.histSubstance = parseYesNoInPerson(
      histSubstanceRaw,
      droppedValues,
      "hist_substance"
    )
  }
  const histMentalRaw = firstOrNull(valuesForKey(list, "hist_mental"))
  if (histMentalRaw != null) {
    report.histMental = parseYesNoInPerson(histMentalRaw, droppedValues, "hist_mental")
  }
  report.histMentalList = parseHistoryList(
    valuesForKey(list, "hist_mental_list"),
    "hist_mental_list",
    droppedValues
  )
  const histSelfharmRaw = firstOrNull(valuesForKey(list, "hist_selfharm"))
  if (histSelfharmRaw != null) {
    report.histSelfharm = parseYesNoInPerson(
      histSelfharmRaw,
      droppedValues,
      "hist_selfharm"
    )
  }
  const histTraumaRaw = firstOrNull(valuesForKey(list, "hist_trauma"))
  if (histTraumaRaw != null) {
    report.histTrauma = parseYesNoInPerson(histTraumaRaw, droppedValues, "hist_trauma")
  }

  // --- 8. Family history ---
  const famPhysicalRaw = firstOrNull(valuesForKey(list, "bsr_fam_physical"))
  if (famPhysicalRaw != null) {
    report.famPhysical = parseFamHistory(
      famPhysicalRaw,
      droppedValues,
      "bsr_fam_physical"
    )
  }
  const famSubstanceRaw = firstOrNull(valuesForKey(list, "fam_substance"))
  if (famSubstanceRaw != null) {
    report.famSubstance = parseFamHistory(
      famSubstanceRaw,
      droppedValues,
      "fam_substance"
    )
  }
  const famMentalRaw = firstOrNull(valuesForKey(list, "fam_mental"))
  if (famMentalRaw != null) {
    report.famMental = parseFamHistory(famMentalRaw, droppedValues, "fam_mental")
  }
  const famOtherRaw = firstOrNull(valuesForKey(list, "bsr_fam_other_events"))
  if (famOtherRaw != null) {
    report.famOtherEvents = parseFamHistory(
      famOtherRaw,
      droppedValues,
      "bsr_fam_other_events"
    )
  }

  return { report, droppedUnknownKeys, droppedValues }
}

/** True when the rows look like a BACKGROUND_SR shared-form submission (v4, v5 or v6). */
export function hasBackgroundSelfReportV2Rows(
  rows: readonly BackgroundResponseRow[]
): boolean {
  return rows.some(
    (row) =>
      KNOWN_KEYS.has(row.elementKey) ||
      V6_RETIRED_KEYS.has(row.elementKey) ||
      V4_REMOVED_KEYS.has(row.elementKey)
  )
}
