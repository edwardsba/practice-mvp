/**
 * The three parts of Background (IV-10): Health and history, Family and relationships, Life now.
 * Their one-line summaries are the same on Client details (PG-14). Pure: no database, no DOM.
 */

import { HEALTH_ORDER } from "@/lib/client-background/history-tree"
import { HISTORY_QUESTIONS, resolvedAbout, type ScreeningAnswers } from "@/lib/client-background/interview-history"
import type { ClientBackgroundData } from "@/lib/client-background/types"
import {
  BACKGROUND_NOT_RECORDED,
  buildBackgroundPanelSummary,
} from "@/lib/clients/background-summary"

export type BackgroundPart = "health" | "family" | "now"

export const BACKGROUND_PARTS: readonly { id: BackgroundPart; title: string }[] = [
  { id: "health", title: "Health and history" },
  { id: "family", title: "Family and relationships" },
  { id: "now", title: "Life now" },
]

/** Life now: each group, its form, and the interview section its answers come from. */
export const LIFE_NOW_GROUPS = [
  { editor: "occupation", title: "Work and money", section: 9 },
  { editor: "education", title: "Education", section: 8 },
  { editor: "living", title: "Home", section: 10 },
  { editor: "gender_sexuality", title: "Gender and sexuality", section: 5 },
  { editor: "ethnicity", title: "Ethnicity and religion", section: 6 },
  { editor: "disability", title: "Disability", section: 7 },
] as const

export type LifeNowEditor = (typeof LIFE_NOW_GROUPS)[number]["editor"]

/** The link to one part, and the id of its card. */
export function backgroundPartHref(clientId: string, part: BackgroundPart): string {
  return `/clients/${clientId}/background#background-${part}`
}

/** What a `#check-…` link is called inside Background, and the part it is in. */
const ANCHORS: Record<string, BackgroundPart> = {
  history: "health",
  medication: "health",
  relationships: "family",
  "relationships-intimate": "family",
  "relationships-caregivers": "family",
  living: "now",
  occupation: "now",
  education: "now",
  identity: "now",
  ethnicity: "now",
  disability: "now",
}

/** The part a link points to, so it opens before the page scrolls. */
export function backgroundPartOfAnchor(rawHash: string): BackgroundPart | null {
  const hash = rawHash.replace(/^#/, "")
  const part = BACKGROUND_PARTS.find((item) => hash === `background-${item.id}`)
  if (part) return part.id
  const target = hash.startsWith("check-") ? hash.slice("check-".length) : ""
  if (target.startsWith("history-family_")) return "family"
  if (target.startsWith("history-")) return "health"
  return ANCHORS[target] ?? null
}

/** Where a "Worth checking" line is put right. Funding and stressors have pages of their own. */
export function backgroundCheckHref(clientId: string, target: string): string {
  if (target === "interview") return `/clients/${clientId}/background/interview`
  if (target === "reason") return `/clients/${clientId}/claims`
  if (target === "stressors") return `/clients/${clientId}/assessments`
  return `/clients/${clientId}/background#check-${target}`
}

const MOST_NAMES = 3

/** "Depression, Back injury, Self-harm · Taking medication". */
function healthSummary(data: ClientBackgroundData, screening: ScreeningAnswers): string {
  const names = (data.issues ?? [])
    .filter((issue) => issue.about !== "significant_other")
    .map((issue) => issue.title.trim() || HISTORY_QUESTIONS[categoryKey(issue.category)].label)
  for (const key of HEALTH_ORDER) {
    const question = HISTORY_QUESTIONS[key]
    const has = data.events.some(
      (event) => resolvedAbout(event) === "self" && !event.parentEventId && event.eventType === question.eventType
    )
    if (question.mode === "event" && has) names.push(question.label)
  }
  const more = names.length - MOST_NAMES
  const shown = names.slice(0, MOST_NAMES).join(", ") + (more > 0 ? ` + ${more} more` : "")
  const allNo = HEALTH_ORDER.every((key) => screening[key] === "no")
  const taking = data.medication?.takingMedication
  return [
    shown || (allNo ? "None" : BACKGROUND_NOT_RECORDED),
    taking === "yes" ? "Taking medication" : taking === "no" ? "No medication" : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

function categoryKey(category: string) {
  return HEALTH_ORDER.find((key) => HISTORY_QUESTIONS[key].eventType === category) ?? "other_significant_events"
}

/** One line for each part, the same when it is closed and on Client details. */
export function backgroundPartSummaries(
  data: ClientBackgroundData | null | undefined,
  screening: ScreeningAnswers
): Record<BackgroundPart, string> {
  if (!data) return { health: BACKGROUND_NOT_RECORDED, family: BACKGROUND_NOT_RECORDED, now: BACKGROUND_NOT_RECORDED }
  const rows = buildBackgroundPanelSummary(data)
  const line = (...parts: string[]) =>
    parts.filter((part) => part !== BACKGROUND_NOT_RECORDED).join(" · ") || BACKGROUND_NOT_RECORDED
  const children = rows.children === "None" ? "No children" : rows.children === "Not asked" ? "" : rows.children
  return {
    health: healthSummary(data, screening),
    family: line(rows.relationship, children || BACKGROUND_NOT_RECORDED),
    now: line(rows.occupation, rows.livingSituation),
  }
}
