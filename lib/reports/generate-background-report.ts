import { clientNameOnRecord } from "@/lib/clients/client-name"
import { compareEventsChronologically } from "@/lib/client-background/age"
import { assessAge } from "@/lib/dates/age"
import { backgroundChecks, type BackgroundCheckTarget } from "@/lib/client-background/checks"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import {
  HISTORY_QUESTIONS,
  eventsForQuestion,
  historyQuestionCheckLabel,
  type HistoryQuestionKey,
  type ScreeningAnswers,
} from "@/lib/client-background/interview-history"

/**
 * Report history paragraph order — pinned to the pre-Round-AN interview order
 * (without the retired other_treatment screening key). Display order for the
 * interview/UI lives in HISTORY_QUESTION_GROUPS and may differ.
 */
/** Exported for self-tests — keep in sync with historyItems(). */
export const REPORT_CLIENT_HISTORY_KEYS = [
  "emotional_problems",
  "substance_use",
  "illness_injury",
  "self_harm",
  "traumatic_events",
  "other_significant_events",
] as const satisfies readonly HistoryQuestionKey[]

/** Exported for self-tests — keep in sync with historyItems(). */
export const REPORT_FAMILY_HISTORY_KEYS = [
  "family_emotional_problems",
  "family_substance_use",
  "family_illness",
  "family_self_harm",
  "family_significant_events",
] as const satisfies readonly HistoryQuestionKey[]
import { STRESSORS_CATEGORIES } from "@/lib/assessments/definitions/stressors"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import { parsePartialDate } from "@/lib/dates/partial-date"
import { personRoleLabel } from "@/lib/client-background/tree"
import {
  NECESSITY_KEYS,
  NECESSITY_LABELS,
  type ClientBackgroundData,
  type EventRecord,
  type RelationshipRecord,
  type RelationshipToClient,
} from "@/lib/client-background/types"
import { formatReportLivesWithClause } from "@/lib/clients/background-summary"
import { significantOtherParagraphs } from "@/lib/reports/background-family-paragraphs"
import {
  childrenFromBlocks,
  parentsFromBlocks,
  parentsSeparationMissingFromBlocks,
  partnersFromBlocks,
  siblingsFromBlocks,
} from "@/lib/reports/relationship-block-report"
import {
  conditionParagraph,
  currentMedicationParagraph,
  lowerKeepingTypedCase,
  lowerLeadingWord,
  reportProfession,
  unlinkedTreatmentsParagraph,
  type ReportVoice,
} from "@/lib/reports/background-report-prose"
import type { LetterBodyDoc, LetterBodyNode } from "@/lib/reports/letter-body-types"

export { lowerKeepingTypedCase }

export type BackgroundReportOmissionTarget =
  | "reason"
  | "demographics"
  | "relationships"
  | "history"
  | "stressors"
  | "identity"
  | "occupation"
  | "living"
  | "medication"
  | "practitioner"
  | "interview"

export type BackgroundReportOmission = {
  id: string
  message: string
  target: BackgroundReportOmissionTarget
}

function omissionTargetForCheck(target: BackgroundCheckTarget): BackgroundReportOmissionTarget {
  if (target === "relationships-intimate" || target === "relationships-caregivers") return "relationships"
  return target
}

export type BackgroundReportReferralPerson = {
  title: string | null
  firstName: string
  lastName: string
  profession: string | null
}

export type BackgroundReportReferralInfo = {
  referrer: BackgroundReportReferralPerson | null
  referralDate: string | null
  referrerComments: string
  referralSource: "self" | "family_or_friend" | "other" | ""
  referrerRelationshipId: string | null
  referrerOther: string
}

/** @deprecated Prefer BackgroundReportReferralPerson; kept for less churn. */
export type BackgroundReportReferral = BackgroundReportReferralPerson

export type BackgroundReportInterview = {
  /** YYYY-MM-DD. Completed date, or the interview date when it is not completed. */
  date: string
}

/** One interview row, already dated in practice time, before the report chooses which to use. */
export type ReportInterviewCandidate = {
  status: string
  /** ISO time the interview was started. Used to decide which row is latest. */
  startedAt: string
  /** ISO time it was completed, or null. */
  completedAt: string | null
  /** YYYY-MM-DD shown on the source line. */
  date: string
}

export type ChosenReportInterviews = {
  /** Index of the row whose screening answers the report uses. */
  answerIndex: number | null
  /** One entry per distinct date. Completed interviews, plus the in-progress fallback. */
  dates: string[]
  writtenFromIncomplete: boolean
}

/**
 * Screening answers come from the latest completed interview. An in-progress
 * interview is used only when nothing has been completed, and only that
 * interview is then listed as a source. Completed interviews on the same date
 * produce one source line.
 */
export function chooseReportInterviews(rows: ReportInterviewCandidate[]): ChosenReportInterviews {
  const indexed = rows.map((row, index) => ({ row, index }))
  const completed = indexed.filter((item) => item.row.status === "completed" && item.row.date.trim())
  const inProgress = indexed.filter((item) => item.row.status === "in_progress" && item.row.date.trim())
  const latestKey = (item: { row: ReportInterviewCandidate }) =>
    item.row.completedAt?.trim() || item.row.startedAt.trim()

  if (completed.length > 0) {
    const latest = [...completed].sort((a, b) => latestKey(a).localeCompare(latestKey(b))).at(-1)
    const dates = [...new Set(completed.map((item) => item.row.date.trim()))].sort()
    return { answerIndex: latest?.index ?? null, dates, writtenFromIncomplete: false }
  }
  if (inProgress.length > 0) {
    const latest = [...inProgress].sort((a, b) => a.row.startedAt.localeCompare(b.row.startedAt)).at(-1)
    return {
      answerIndex: latest?.index ?? null,
      dates: latest ? [latest.row.date.trim()] : [],
      writtenFromIncomplete: true,
    }
  }
  return { answerIndex: null, dates: [], writtenFromIncomplete: false }
}

/**
 * Everything the letter is written from. Frozen on the report snapshot when the
 * draft is first generated.
 */
export type BackgroundReportSource = {
  /** Report date. Ages are calculated at this date. YYYY-MM-DD. */
  reportDate: string
  clientFirstName: string
  clientLastName: string
  dateOfBirth: string | null
  /** First and last name, without a title. */
  practitionerName: string
  /** Saved as written. Empty lines are dropped only when the letter is written. */
  practitionerReportIntroduction: string | null
  data: ClientBackgroundData
  screening: ScreeningAnswers | null
  /** True when no interview is completed and the letter used an in-progress one. */
  screeningFromIncomplete?: boolean
  interviews: BackgroundReportInterview[]
  /** Latest background self-report date. It is not a source line. */
  selfReportDate: string | null
  /** Self-report children count, for the existing consistency checks. */
  numberOfChildren: number | null
  referral: BackgroundReportReferralInfo | null
  /** Latest STRESSORS assessment result (Round ST.1). */
  latestStressors?: {
    assessmentDate: string
    answers: FormAnswers
  } | null
  /** Professionals named on medication entries. */
  professionals?: ProfessionalOption[]
}

export type BackgroundReportDraft = {
  document: LetterBodyDoc
  omitted: BackgroundReportOmission[]
}

/** Housing labels as they read after "in". Own home is built from the client's voice. */
const HOUSING_PHRASES: Record<string, string> = {
  "Private rental": "a private rental",
  "Social or community housing": "social or community housing",
  "Parent's home": "a parent's home",
  "Shared housing": "shared housing",
  "Temporary housing": "temporary housing",
  Other: "other housing",
}

type VoiceKind = "he" | "she" | "they" | "name"

type Voice = {
  kind: VoiceKind
  subject: string
  Subject: string
  possessive: string
  Possessive: string
  object: string
}

type Speaker = { text: string; plural: boolean }

function voiceFor(pronouns: string, sex: string, firstName: string): Voice {
  const recorded = pronouns.trim().toLowerCase()
  const fromSex = sex.trim().toLowerCase()
  const value = recorded || (fromSex === "male" ? "he" : fromSex === "female" ? "she" : "")
  const name = firstName.trim() || "the client"
  if (value.startsWith("he")) {
    return { kind: "he", subject: "he", Subject: "He", possessive: "his", Possessive: "His", object: "him" }
  }
  if (value.startsWith("she")) {
    return { kind: "she", subject: "she", Subject: "She", possessive: "her", Possessive: "Her", object: "her" }
  }
  if (value.startsWith("they")) {
    return { kind: "they", subject: "they", Subject: "They", possessive: "their", Possessive: "Their", object: "them" }
  }
  return { kind: "name", subject: name, Subject: name, possessive: `${name}'s`, Possessive: `${name}'s`, object: name }
}

/** Picks the verb that agrees with they/them. A name or he/she uses the first form. */
function verb(plural: boolean, singular: string, pluralForm: string): string {
  return plural ? pluralForm : singular
}

function speaker(voice: Voice, firstName: string, lead: boolean): Speaker {
  if (lead) return { text: firstName, plural: false }
  return { text: voice.Subject, plural: voice.kind === "they" }
}

function joinList(items: string[], conjunction: "and" | "or"): string {
  if (items.length <= 1) return items[0] ?? ""
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`
  return `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`
}

function lowerFirst(value: string): string {
  return lowerLeadingWord(value.trim())
}

/** "a Certificate IV…" — a or an from the first letter, and no extra article when one is already there. */
function studyDetail(value: string): string {
  const text = value.trim()
  if (!text) return ""
  if (/^(a|an|the)\b/i.test(text)) return text
  return `${/^[aeiou]/i.test(text) ? "an" : "a"} ${text}`
}

function withArticle(value: string): string {
  const text = lowerFirst(value)
  if (!text) return ""
  if (/^(a|an)\s/i.test(text)) return text
  return `${/^[aeiou]/i.test(text) ? "an" : "a"} ${text}`
}

function longDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) return value.trim()
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return date.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })
}

function monthYear(value: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(value.trim())
  if (!match) return value.trim()
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1)
  return date.toLocaleDateString("en-AU", { month: "long", year: "numeric" })
}

function displayDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return longDate(value)
  if (/^\d{4}-\d{2}$/.test(value)) return monthYear(value)
  return value.trim()
}

function ageYears(dateOfBirth: string, asOf: string): number | null {
  const reading = assessAge(parsePartialDate(dateOfBirth), parsePartialDate(asOf), "person")
  if (reading.kind === "exact" || reading.kind === "approximate") return reading.years
  if (reading.kind === "ambiguous") return reading.high
  return null
}

function textNode(text: string): LetterBodyNode {
  return { type: "text", text }
}

function paragraph(text: string): LetterBodyNode {
  if (!text) return { type: "paragraph" }
  return { type: "paragraph", content: [textNode(text)] }
}

function numberedHeading(text: string): LetterBodyNode {
  return { type: "heading", attrs: { level: 2, numbered: true }, content: [textNode(text)] }
}

function orderedList(items: string[]): LetterBodyNode {
  return {
    type: "orderedList",
    content: items.filter(Boolean).map((text) => ({
      type: "listItem",
      content: [paragraph(text)],
    })),
  }
}

function nodeText(node: LetterBodyNode): string {
  if (node.text) return node.text
  if (!node.content) return ""
  return node.content.map(nodeText).join("")
}

/** Section and paragraph numbers as they display. A paragraph between lists does not restart the count. */
export function numberedLetterOutline(doc: LetterBodyDoc): string[] {
  let section = 0
  let item = 0
  const lines: string[] = []
  for (const node of doc.content) {
    if (node.type === "heading" && node.attrs?.numbered) {
      section += 1
      item = 0
      lines.push(`${section} ${nodeText(node)}`)
      continue
    }
    if (node.type === "paragraph") {
      const text = nodeText(node)
      if (text) lines.push(text)
      continue
    }
    if (node.type !== "orderedList") continue
    for (const child of node.content ?? []) {
      if (child.type !== "listItem") continue
      item += 1
      const label = section > 0 ? `${section}.${item}.` : `${item}.`
      lines.push(`${label} ${nodeText(child)}`)
    }
  }
  return lines
}

function answerFor(source: BackgroundReportSource, key: HistoryQuestionKey): "yes" | "no" | "not_asked" | null {
  return source.screening?.[key] ?? null
}

function familyHistoryLine(
  key: HistoryQuestionKey,
  events: EventRecord[],
  relationships: RelationshipRecord[],
  voice: Voice,
  leadName: string | null
): string {
  const sorted = [...events].sort((a, b) => compareEventsChronologically(a, b, null))
  return sorted
    .map((event, index) => {
      let role = ""
      if (event.relationshipRecordId) {
        const person = relationships.find((row) => row.relationshipRecordId === event.relationshipRecordId)
        if (person) role = lowerKeepingTypedCase(personRoleLabel(person))
      }
      if (!role) role = lowerKeepingTypedCase(event.aboutOther.trim())
      if (!role) role = "family member"
      const owner = index === 0 && leadName ? `${leadName}'s` : voice.Possessive
      const title = event.title.trim()
      if (/^(died|was|has|had)\b/i.test(title)) return `${owner} ${role} ${title.replace(/\.$/, "")}.`
      if (key === "family_substance_use") {
        return `${owner} ${role} had problems with ${lowerKeepingTypedCase(title) || "alcohol or drugs"}.`
      }
      const topic =
        lowerKeepingTypedCase(title) || lowerKeepingTypedCase(HISTORY_QUESTIONS[key].label.replace(/^family\s+/i, ""))
      return `${owner} ${role} has a history of ${topic}.`
    })
    .join(" ")
}

function historyItems(
  source: BackgroundReportSource,
  voice: Voice,
  first: string,
  omitted: BackgroundReportOmission[],
  family: boolean,
  named: { value: boolean }
): string[] {
  const keys = family ? REPORT_FAMILY_HISTORY_KEYS : REPORT_CLIENT_HISTORY_KEYS
  const items: string[] = []
  let answered = false
  for (const key of keys) {
    const entries = eventsForQuestion(source.data.events, key, source.data.dateOfBirth)
    const recorded = answerFor(source, key)
    const answer = entries.length > 0 ? "yes" : recorded
    const label = historyQuestionCheckLabel(key)
    if (answer === "yes" && entries.length > 0) {
      answered = true
      if (family) {
        const lead = !named.value
        named.value = true
        items.push(familyHistoryLine(key, entries, source.data.relationships, voice, lead ? first : null))
      }
    } else if (answer === "yes") {
      answered = true
      omitted.push({ id: `history-${key}`, message: `${label} is Yes, with no entries.`, target: "history" })
    } else if (answer === "no") {
      answered = true
    } else if (answer === "not_asked") {
      omitted.push({ id: `history-${key}`, message: `${label} not asked`, target: "history" })
    } else {
      omitted.push({ id: `history-${key}`, message: `${label} not recorded`, target: "history" })
    }
  }
  if (family && !answered) {
    for (const key of keys) {
      const index = omitted.findIndex((row) => row.id === `history-${key}`)
      if (index >= 0) omitted.splice(index, 1)
    }
    omitted.push({ id: "family-history", message: "Family and significant others not assessed", target: "history" })
  }
  return items
}

function referralName(referral: BackgroundReportReferralPerson): string {
  return [referral.title?.trim(), referral.firstName.trim(), referral.lastName.trim()].filter(Boolean).join(" ")
}

function referralRecorded(referral: BackgroundReportReferralInfo | null): boolean {
  return Boolean(referral?.referrer || referral?.referralSource?.trim())
}

function introductionLines(source: BackgroundReportSource, omitted: BackgroundReportOmission[]): string[] {
  const lines = (source.practitionerReportIntroduction ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length > 0) return lines
  omitted.push({
    id: "report-introduction",
    message: "Your report introduction is empty — add it in your practitioner profile",
    target: "practitioner",
  })
  const name = source.practitionerName.trim() || "the practitioner"
  return [`I am ${name}.`]
}

function sourceLines(source: BackgroundReportSource): string[] {
  const rows: { sort: string; text: string }[] = []
  const seenDates = new Set<string>()
  for (const interview of source.interviews ?? []) {
    const date = interview.date?.trim()
    if (!date || seenDates.has(date)) continue
    seenDates.add(date)
    rows.push({
      sort: date,
      text: `Clinical interview, ${displayDate(date)}.`,
    })
  }
  const referral = source.referral
  if (referral?.referrer && referralName(referral.referrer)) {
    const name = referralName(referral.referrer)
    const profession = reportProfession(referral.referrer.profession)
    const date = referral.referralDate?.trim() ?? ""
    const parts = [name, profession, date ? displayDate(date) : ""].filter(Boolean)
    rows.push({ sort: date || "9999-99-99", text: `Referral from ${parts.join(", ")}.` })
  }
  rows.sort((a, b) => a.sort.localeCompare(b.sort))
  return rows.map((row) => row.text)
}

function presentingItems(
  source: BackgroundReportSource,
  voice: Voice,
  first: string,
  omitted: BackgroundReportOmission[]
): string[] {
  const referral = source.referral
  const items: string[] = []
  if (referral?.referrer && referralName(referral.referrer)) {
    const profession = reportProfession(referral.referrer.profession)
    const name = referralName(referral.referrer)
    const by = profession ? `${voice.possessive} ${profession}, ${name}` : name
    let line = `${first} was referred by ${by}`
    if (referral.referralDate?.trim()) line += `, on ${displayDate(referral.referralDate)}`
    if (referral.referrerComments.trim()) line += `, with concerns about ${referral.referrerComments.trim()}`
    else {
      omitted.push({ id: "referrer-concerns", message: "Referrer's concerns not recorded", target: "reason" })
    }
    items.push(`${line}.`)
  } else if (referral?.referralSource === "family_or_friend") {
    const person = referral.referrerRelationshipId
      ? source.data.relationships.find((row) => row.relationshipRecordId === referral.referrerRelationshipId)
      : undefined
    const otherDescribe = referral.referrerOther.trim()
    const other = !person && otherDescribe ? lowerLeadingWord(otherDescribe) : ""
    const by = person
      ? referrerPerson(person, voice, source.data.relationshipStatus.relationshipStatus)
      : other
    if (by) {
      const concerns = referral.referrerComments.trim().replace(/\.+$/, "")
      items.push(
        concerns
          ? `${first} was referred by ${by}, who was concerned about ${concerns}.`
          : `${first} was referred by ${by}.`
      )
    } else {
      omitted.push({ id: "referrer-who", message: "Referral: who referred the client not recorded", target: "reason" })
    }
  } else if (referral?.referralSource === "self") {
    items.push(`${first} self-referred.`)
  } else if (referral?.referralSource === "other") {
    const who = lowerLeadingWord(referral.referrerOther)
    if (who) {
      const concerns = referral.referrerComments.trim().replace(/\.+$/, "")
      items.push(
        concerns
          ? `${first} was referred by ${who}, who was concerned about ${concerns}.`
          : `${first} was referred by ${who}.`
      )
    } else {
      omitted.push({ id: "referrer-who", message: "Referral: who referred the client not recorded", target: "reason" })
    }
  } else {
    omitted.push({ id: "referral", message: "Referral not recorded", target: "reason" })
  }

  const yesStressors: string[] = []
  let stressorAnswered = false
  const stressorAnswers = source.latestStressors?.answers ?? null
  if (stressorAnswers) {
    for (const category of STRESSORS_CATEGORIES) {
      const answer = stressorAnswers[category.key]?.[0]
      if (answer === "yes" || answer === "no") stressorAnswered = true
      if (answer === "yes") {
        const phrase =
          category.key === "st_own_health"
            ? `${voice.possessive} own health`
            : category.label.toLowerCase()
        yesStressors.push(phrase)
      }
    }
  }
  if (!stressorAnswered) {
    omitted.push({ id: "stressors", message: "Current stressors not assessed", target: "stressors" })
  } else if (yesStressors.length > 0) {
    items.push(`${first} reported current difficulties with ${joinList(yesStressors, "and")}.`)
  }

  if (source.data.stressors.mainReason.trim()) {
    items.push(
      `${voice.Subject} described the main problem as "${source.data.stressors.mainReason.trim()}".`
    )
  } else {
    omitted.push({
      id: "main-reason",
      message: "Client's own description of the problem not recorded",
      target: "stressors",
    })
  }

  return items
}

function referrerPerson(person: RelationshipRecord, voice: Voice, clientStatus: string): string {
  const name = person.givenName.trim()
  const sex = person.sex.trim().toLowerCase()
  const female = sex === "female"
  const male = sex === "male"
  const partner =
    person.blockRole === "partner" ||
    person.relationshipToClient === "current_partner" ||
    person.relationshipToClient === "prior_partner"
  let role = "relative"
  if (partner) {
    const married = clientStatus === "married"
    role = married ? (female ? "wife" : male ? "husband" : "partner") : female ? "female partner" : male ? "male partner" : "partner"
  } else if (person.relationshipToClient === "mother" || person.blockRoleType === "mother") role = "mother"
  else if (person.relationshipToClient === "father" || person.blockRoleType === "father") role = "father"
  else if (person.blockRole === "child" || person.relationshipToClient.startsWith("child_")) {
    role = female ? "daughter" : male ? "son" : "child"
  } else if (person.blockRole === "sibling" || person.relationshipToClient.startsWith("sibling_")) {
    role = female ? "sister" : male ? "brother" : "sibling"
  } else if (person.blockRole === "caregiver" || person.relationshipToClient === "other_caregiver") {
    role = lowerLeadingWord(person.caregiverRelationshipDetail.trim() || "caregiver")
  }
  return `${voice.possessive} ${role}${name ? ` (${name})` : ""}`
}


function people(records: RelationshipRecord[], roles: readonly RelationshipToClient[]): RelationshipRecord[] {
  return records.filter((row) => roles.includes(row.relationshipToClient))
}

function cultureItem(source: BackgroundReportSource, voice: Voice): string | null {
  const identity = source.data.demographics.identity
  const culture = identity.raceEthnicity.trim()
  const language = identity.primaryLanguage.trim()
  const religion = identity.religion.trim()
  const described: string[] = []
  if (culture) described.push(`${voice.possessive} cultural background as ${culture}`)
  if (religion) described.push(`${voice.possessive} religion as ${religion}`)
  const speaks = language
    ? `${voice.subject} mainly ${verb(voice.kind === "they", "speaks", "speak")} ${language} at home`
    : ""
  const describes = verb(voice.kind === "they", "describes", "describe")
  if (described.length > 0 && speaks) return `${voice.Subject} ${describes} ${joinList(described, "and")}, and ${speaks}.`
  if (described.length > 0) return `${voice.Subject} ${describes} ${joinList(described, "and")}.`
  if (speaks) return `${voice.Subject} mainly ${verb(voice.kind === "they", "speaks", "speak")} ${language} at home.`
  return null
}

function ageItem(source: BackgroundReportSource): string | null {
  const identity = source.data.demographics.identity
  const years = source.dateOfBirth ? ageYears(source.dateOfBirth, source.reportDate) : null
  const sex = identity.sex.trim().toLowerCase()
  const sexWord = sex === "male" || sex === "female" ? sex : ""
  const gender = identity.genderIdentity.trim()
  const pronouns = identity.pronouns.trim()
  const first = source.clientFirstName.trim() || "the client"
  if (years == null) return null
  const pronounBit = pronouns ? ` (${pronouns})` : ""
  const orientation = orientationPhrase(identity)
  if (gender) {
    const who = orientation ? `${orientation} and ${lowerFirst(gender)}` : lowerFirst(gender)
    return `${first} is ${years} years old and identifies as ${who}${pronounBit}.`
  }
  if (!sexWord) return null
  if (orientation) return `${first} is a ${years}-year-old ${sexWord}${pronounBit} who identifies as ${orientation}.`
  return `${first} is a ${years}-year-old ${sexWord}${pronounBit}.`
}

function orientationPhrase(identity: BackgroundReportSource["data"]["demographics"]["identity"]): string {
  const value = identity.sexualOrientation
  if (!value || value === "prefer_not_to_say") return ""
  if (value === "another") return identity.sexualOrientationOther.trim()
  return value
}

function livingItem(source: BackgroundReportSource, voice: Voice, who: Speaker): string | null {
  const living = source.data.demographics.livingSituation
  const household = living.household
  const lives = verb(who.plural, "lives", "live")
  const has = verb(who.plural, "has", "have")
  const othersInHome = living.othersInHome ?? []
  const whoClause = formatReportLivesWithClause(
    source.data.relationships,
    source.data.relationshipBlocks ?? [],
    othersInHome,
    source.data.relationshipStatus.relationshipStatus
  )
  const alone = household === "alone"
  const noFixed = household === "no_fixed_address"
  let home = ""
  if (alone) {
    home = `${who.text} ${lives} alone`
  } else if (noFixed) {
    home = `${who.text} ${has} no fixed address`
  } else if (whoClause) {
    home = `${who.text} ${lives} with ${voice.possessive} ${whoClause}`
  }
  const housingLabel = living.housingType.trim()
  const housing =
    housingLabel === "Own home"
      ? `${voice.possessive} own home`
      : housingLabel
        ? (HOUSING_PHRASES[housingLabel] ?? withArticle(housingLabel))
        : ""
  const stability =
    living.housingStability === "Stable"
      ? "stable"
      : living.housingStability === "Some concern"
        ? "having some concern"
        : living.housingStability === "Unstable"
          ? "unstable"
          : ""
  const describes = stability
    ? `${verb(who.plural, "describes", "describe")} ${voice.possessive} housing as ${stability}`
    : ""
  if (home && housing && describes) return `${home} in ${housing} and ${describes}.`
  if (home && describes) return `${home} and ${describes}.`
  if (home && housing) return `${home} in ${housing}.`
  if (home) return `${home}.`
  if (housing && describes) return `${who.text} ${lives} in ${housing} and ${describes}.`
  if (housing) return `${who.text} ${lives} in ${housing}.`
  if (describes) return `${who.text} ${describes}.`
  return null
}

function educationItem(source: BackgroundReportSource, voice: Voice, who: Speaker): string | null {
  const education = source.data.demographics.education
  const parts: string[] = []
  if (education.level.trim()) {
    const field = education.fieldOfStudy.trim()
    parts.push(
      `${voice.Possessive} highest level of education is ${withArticle(education.level)}${field ? ` in ${lowerFirst(field)}` : ""}.`
    )
  }
  if (education.currentlyStudying === true) {
    const detail = education.currentlyStudyingDetail.trim()
    parts.push(
      detail
        ? `${who.text} ${verb(who.plural, "is", "are")} currently studying ${studyDetail(detail)}.`
        : `${who.text} ${verb(who.plural, "is", "are")} currently studying.`
    )
  }
  if (education.disruption === true) {
    const detail = education.disruptionDetail.trim()
    parts.push(
      detail
        ? `${voice.Possessive} schooling was disrupted: ${lowerLeadingWord(detail).replace(/\.+$/, "")}.`
        : `${voice.Possessive} schooling was disrupted.`
    )
  }
  return parts.length > 0 ? parts.join(" ") : null
}

function previousJobsSentence(source: BackgroundReportSource, who: Speaker): string {
  const jobs = source.data.demographics.occupation.previousJobs.filter((job) => job.role.trim())
  const sorted = [...jobs].sort((a, b) => (b.ended || b.started).localeCompare(a.ended || a.started))
  if (sorted.length === 0) return ""
  const bits = sorted.map((job) => {
    const start = /^\d{4}/.exec(job.started)?.[0] ?? ""
    const end = /^\d{4}/.exec(job.ended)?.[0] ?? ""
    const years = start && end ? ` (${start}–${end})` : start || end ? ` (${start || end})` : ""
    return `${withArticle(job.role)}${years}`
  })
  return ` ${who.text} previously worked as ${joinList(bits, "and")}.`
}

function workItem(source: BackgroundReportSource, who: Speaker): string | null {
  const occupation = source.data.demographics.occupation
  const is = verb(who.plural, "is", "are")
  const works = verb(who.plural, "works", "work")
  const role = occupation.role.trim()
  const asRole = role ? ` as ${withArticle(role)}` : ""
  let status = ""
  switch (occupation.workStatus) {
    case "full_time":
      status = `${who.text} ${works} full-time${asRole}.`
      break
    case "part_time":
      status = `${who.text} ${works} part-time${asRole}.`
      break
    case "casual":
      status = `${who.text} ${works} casually${asRole}.`
      break
    case "self_employed":
      status = `${who.text} ${is} self-employed${asRole}.`
      break
    case "student":
      status = `${who.text} ${is} studying.`
      break
    case "retired":
      status = `${who.text} ${is} retired.`
      break
    case "home_duties_or_carer":
      status = `${who.text} ${verb(who.plural, "has", "have")} home duties or caring responsibilities.`
      break
    case "unable_to_work":
      status = `${who.text} ${is} unable to work.`
      break
    case "unemployed":
      status = `${who.text} ${is} currently unemployed.`
      break
    case "other": {
      const other = lowerFirst(occupation.workStatusOther.trim())
      if (other && role) status = `${who.text} ${is} ${other} and ${works}${asRole}.`
      else if (other) status = `${who.text} ${is} ${other}.`
      else if (role) status = `${who.text} ${works}${asRole}.`
      else status = `${who.text} ${is} in other work.`
      break
    }
    default:
      status = ""
  }
  const previous = previousJobsSentence(source, who).trim()
  const line = [status, previous].filter(Boolean).join(" ")
  return line || null
}

function necessitiesKnown(source: BackgroundReportSource): boolean {
  const occupation = source.data.demographics.occupation
  if (occupation.workStatus || occupation.role.trim() || occupation.previousJobs.length > 0) return true
  if (occupation.financialConcerns !== null) return true
  if (source.selfReportDate) return true
  return NECESSITY_KEYS.some((key) => occupation.necessities[key])
}

function necessitiesItem(source: BackgroundReportSource, who: Speaker): string | null {
  if (!necessitiesKnown(source)) return null
  const occupation = source.data.demographics.occupation
  const ticked = NECESSITY_KEYS.filter((key) => occupation.necessities[key]).map((key) =>
    lowerKeepingTypedCase(NECESSITY_LABELS[key])
  )
  // Legacy ticks: keep listing them as before. financialConcerns true with no ticks
  // uses the everyday-things sentence (AZ.1).
  if (occupation.financialConcerns === true || ticked.length > 0) {
    if (ticked.length > 0) {
      return `${who.text} reported difficulty affording ${joinList(ticked, "and")}.`
    }
    return `${who.text} reported difficulty affording everyday things such as food, medicine, transport or bills.`
  }
  return `${who.text} reported no difficulty affording basic necessities.`
}

function disabilityItem(source: BackgroundReportSource, voice: Voice, name: string): string | null {
  const identity = source.data.demographics.identity
  const detail = identity.disabilityDetail.trim()
  const access = identity.accessibilityNeeds.trim()
  const lines: string[] = []
  if (identity.disability === true) {
    lines.push(
      detail
        ? `${name} reported a disability (${lowerLeadingWord(detail).replace(/\.+$/, "")}).`
        : `${name} reported a disability.`
    )
  }
  if (access) lines.push(`${voice.Possessive} accessibility needs are: ${lowerLeadingWord(access).replace(/\.+$/, "")}.`)
  return lines.length > 0 ? lines.join(" ") : null
}

function medicationItem(source: BackgroundReportSource, name: string): string | null {
  return currentMedicationParagraph(source.data.events, name, source.professionals ?? [])
}

function demographicItems(
  source: BackgroundReportSource,
  voice: Voice,
  omitted: BackgroundReportOmission[]
): string[] {
  const first = source.clientFirstName.trim() || "the client"
  const items: string[] = []
  let named = false
  const next = (build: (who: Speaker) => string | null, forceLead = false): void => {
    const who = speaker(voice, first, forceLead || !named)
    const text = build(who)
    if (!text) return
    named = true
    items.push(text)
  }

  const age = ageItem(source)
  const culture = cultureItem(source, voice)
  const identity = [age, culture].filter(Boolean).join(" ")
  if (identity) {
    named = true
    items.push(identity)
  }
  const disability = disabilityItem(source, voice, first)
  if (disability) {
    named = true
    items.push(disability)
  }
  const blocks = source.data.relationshipBlocks ?? []
  const relationships =
    blocks.length > 0
      ? partnersFromBlocks(
          first,
          voice as ReportVoice,
          source.data.relationshipStatus.relationshipStatus,
          blocks,
          source.data.relationships,
          source.reportDate
        )
      : null
  if (relationships) {
    named = true
    items.push(relationships)
  }
  const childrenTotal =
    blocks.length > 0 ? childrenFromBlocks(first, blocks, source.data.relationships, source.reportDate) : null
  if (childrenTotal) {
    named = true
    items.push(childrenTotal)
  }
  for (const parent of people(source.data.relationships, ["mother", "father", "parent"])) {
    if ((parent.healthStatus === "deceased" || parent.deceased) && !parent.dateOfDeath.trim() && !parent.notKnown) {
      omitted.push({
        id: `death-${parent.relationshipRecordId}`,
        message: `${parent.relationshipToClient === "mother" ? "Mother" : parent.relationshipToClient === "father" ? "Father" : "Parent"}'s year of death not recorded`,
        target: "relationships",
      })
    }
  }
  if (blocks.length > 0 && parentsSeparationMissingFromBlocks(blocks)) {
    omitted.push({
      id: "parents-ended",
      message: `When ${voice.possessive} parents separated not recorded`,
      target: "relationships",
    })
  }
  const family =
    blocks.length > 0
      ? parentsFromBlocks(
          first,
          voice as ReportVoice,
          source.dateOfBirth,
          blocks,
          source.data.relationships,
          source.data.blockAnswers,
          source.reportDate
        )
      : null
  if (family) {
    named = true
    items.push(family)
  }
  const siblings =
    blocks.length > 0
      ? siblingsFromBlocks(
          first,
          voice as ReportVoice,
          source.dateOfBirth,
          blocks,
          source.data.relationships,
          source.reportDate
        )
      : null
  if (siblings) {
    named = true
    items.push(siblings)
  }
  next((who) => livingItem(source, voice, who))
  next((who) => educationItem(source, voice, who))
  next((who) => workItem(source, who))
  const medication = medicationItem(source, first)
  if (medication) {
    named = true
    items.push(medication)
  }
  next((who) => necessitiesItem(source, who))
  return items
}

function pushNumberedSection(
  content: LetterBodyNode[],
  title: string,
  blocks: { heading?: string; items: string[] }[],
  placeholder?: string
) {
  content.push(numberedHeading(title))
  let wrote = false
  for (const block of blocks) {
    if (block.items.length === 0) continue
    wrote = true
    if (block.heading) content.push(paragraph(block.heading))
    content.push(orderedList(block.items))
  }
  if (!wrote && placeholder) content.push(orderedList([placeholder]))
}

export function generateBackgroundReport(source: BackgroundReportSource): BackgroundReportDraft {
  const first = source.clientFirstName.trim() || "the client"
  const full = clientNameOnRecord({
    firstName: source.clientFirstName,
    preferredName: null,
    lastName: source.clientLastName,
  })
  const voice = voiceFor(
    source.data.demographics.identity.pronouns,
    source.data.demographics.identity.sex,
    first
  )
  const omitted: BackgroundReportOmission[] = []
  if (source.screeningFromIncomplete) {
    omitted.push({
      id: "interview-incomplete",
      message: "Report written from an interview that is not yet completed",
      target: "interview",
    })
  }
  const named = { value: false }
  historyItems(source, voice, first, omitted, false, named)
  historyItems(source, voice, first, omitted, true, named)
  const clientHistory = [
    conditionParagraph("illness_injury", source.data.events, first, voice as ReportVoice, source.dateOfBirth),
    conditionParagraph("emotional_problems", source.data.events, first, voice as ReportVoice, source.dateOfBirth),
    conditionParagraph("substance_use", source.data.events, first, voice as ReportVoice, source.dateOfBirth),
    conditionParagraph("self_harm", source.data.events, first, voice as ReportVoice, source.dateOfBirth),
    conditionParagraph("traumatic_event", source.data.events, first, voice as ReportVoice, source.dateOfBirth),
    conditionParagraph("significant_history", source.data.events, first, voice as ReportVoice, source.dateOfBirth),
    unlinkedTreatmentsParagraph(source.data.events, first, source.dateOfBirth),
  ].filter((item): item is string => Boolean(item))
  const seen = new Set(omitted.map((item) => item.id))
  for (const check of backgroundChecks({
    data: source.data,
    numberOfChildren: source.numberOfChildren,
    screening: source.screening,
    referralRecorded: referralRecorded(source.referral),
  })) {
    if (seen.has(check.id)) continue
    seen.add(check.id)
    omitted.push({
      id: check.id,
      message: check.message,
      target: omissionTargetForCheck(check.target),
    })
  }
  const content: LetterBodyNode[] = []

  pushNumberedSection(content, "Purpose and Scope", [
    {
      items: [
        ...introductionLines(source, omitted),
        `This report summarises my background assessment of ${full}.`,
        `The report addresses ${first}'s presenting problem, demographics, client history, and family and significant others.`,
      ],
    },
  ])
  pushNumberedSection(content, "Sources", [{ items: sourceLines(source) }], "[No sources recorded.]")
  pushNumberedSection(
    content,
    "Presenting Problem",
    [{ items: presentingItems(source, voice, first, omitted) }],
    "[Presenting problem — not yet recorded.]"
  )
  pushNumberedSection(
    content,
    "Demographics",
    [{ items: demographicItems(source, voice, omitted) }],
    "[Demographics — not yet recorded.]"
  )
  pushNumberedSection(content, "Client History", [{ items: clientHistory }], "[No client history recorded.]")
  pushNumberedSection(
    content,
    "Family and Significant Others",
    [{ items: significantOtherParagraphs(first, source.data.relationships, source.data.events, voice as ReportVoice, source.reportDate) }],
    "[No family or significant other history recorded.]"
  )
  pushNumberedSection(content, "Summary", [{ items: ["[Summary — practitioner to write.]"] }])
  content.push(paragraph("Yours sincerely,"))

  return { document: { type: "doc", content }, omitted }
}
