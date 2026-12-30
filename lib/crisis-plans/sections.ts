import {
  BECOMING_UNWELL_OPTIONS,
  CRISIS_RESPONSE_OPTIONS,
  DOING_WELL_OPTIONS,
  EMERGENCY_NUMBERS_OPTIONS,
  GET_BETTER_OPTIONS,
  STAY_WELL_OPTIONS,
  UNWELL_OPTIONS,
} from "@/lib/crisis-plans/fields"
import type { CrisisPlanRow } from "@/lib/crisis-plans/types"
import { formatDate } from "@/lib/dates/format"
import { chosenWords, type DocumentContact, type DocumentSection } from "@/lib/documents/sections"

/** Every heading and label of a crisis plan: its form, its page and its PDF (DP-13). */
export const CRISIS_PLAN_WORDS = {
  document: "Crisis plan",
  details: "Crisis plan details",
  dateOfPlan: "Date of plan",
  contacts: "Emergency contacts",
  noContacts: "No emergency contacts recorded",
  numbers: "Emergency numbers",
  well: "Doing well / Staying well",
  doingWell: "Signs that I am doing well",
  stayWell: "Things I need to do to stay well",
  unwellSoon: "Becoming unwell / Getting better",
  becomingUnwell: "Signs that I am becoming unwell",
  getBetter: "Things I need to do to get better",
  crisis: "Unwell / Crisis response",
  unwell: "Signs that I am unwell or in crisis",
  crisisResponse: "Things to do when I am unwell",
} as const

/** The crisis plan, as another document names it. */
export const CRISIS_PLAN_LINE = { label: CRISIS_PLAN_WORDS.document, empty: "No current crisis plan" } as const

export function crisisPlanLine(
  plan: { versionNumber: number; dateOfPlan: string } | null | undefined
): string | null {
  if (!plan) return null
  return [`Version ${plan.versionNumber}`, formatDate(plan.dateOfPlan)].filter(Boolean).join(", ")
}

export function crisisPlanSections(
  plan: CrisisPlanRow,
  contacts: readonly DocumentContact[]
): DocumentSection[] {
  const words = CRISIS_PLAN_WORDS
  return [
    { title: words.contacts, blocks: [{ kind: "contacts", contacts, empty: words.noContacts }] },
    {
      title: words.numbers,
      blocks: [{ kind: "list", items: chosenWords(EMERGENCY_NUMBERS_OPTIONS, plan.emergencyNumbersJson) }],
    },
    {
      title: words.well,
      blocks: [
        {
          kind: "pair",
          lists: [
            { title: words.doingWell, items: chosenWords(DOING_WELL_OPTIONS, plan.doingWellJson) },
            { title: words.stayWell, items: chosenWords(STAY_WELL_OPTIONS, plan.stayWellJson) },
          ],
        },
      ],
    },
    {
      title: words.unwellSoon,
      blocks: [
        {
          kind: "pair",
          lists: [
            {
              title: words.becomingUnwell,
              items: chosenWords(BECOMING_UNWELL_OPTIONS, plan.becomingUnwellJson),
            },
            { title: words.getBetter, items: chosenWords(GET_BETTER_OPTIONS, plan.getBetterJson) },
          ],
        },
      ],
    },
    {
      title: words.crisis,
      blocks: [
        {
          kind: "pair",
          lists: [
            { title: words.unwell, items: chosenWords(UNWELL_OPTIONS, plan.unwellJson) },
            {
              title: words.crisisResponse,
              items: chosenWords(CRISIS_RESPONSE_OPTIONS, plan.crisisResponseJson),
            },
          ],
        },
      ],
    },
  ]
}
