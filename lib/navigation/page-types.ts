/**
 * Page types and NV-2 parent rules (design guide section 13).
 * Each page has one label. The label sets the look and the back arrow.
 */

export const PAGE_TYPES = [
  "overview:home",
  "overview:calendar",
  "list:practice-find",
  "list:practice-reference",
  "list:client-find",
  "list:client-reference",
  "details:entity",
  "details:section",
  "details:record",
  "document:read",
  "document:write",
  "assessment:fill",
  "assessment:results",
] as const

export type PageType = (typeof PAGE_TYPES)[number]

/** A document or an assessment: a page you are in the middle of (PN-9). */
export function isWorkedOn(type: PageType): boolean {
  return type.startsWith("document:") || type === "assessment:fill"
}

/** Forms are never a parent (NV-2). */
export const NEVER_PARENT_TYPES: ReadonlySet<PageType> = new Set([
  "document:write",
  "assessment:fill",
])

export type FormMode = "new" | "edit"

/**
 * NV-2: default parent type(s) and also-allowed parent types.
 * Form rules differ for New vs Edit (formMode).
 */
export type ParentRule = {
  /** Types that may be the default parent. Empty = no back arrow. */
  defaultParentTypes: readonly PageType[]
  /** Extra types allowed as remembered parents (beyond defaults). */
  alsoAllowed: readonly PageType[]
}

const PRACTICE_LISTS: readonly PageType[] = [
  "overview:calendar",
  "list:practice-find",
  "list:practice-reference",
]
const CLIENT_LISTS: readonly PageType[] = [
  "list:client-find",
  "list:client-reference",
]
const RECORDS: readonly PageType[] = [
  "details:record",
  "document:read",
  "assessment:results",
]
const NO_BACK: readonly PageType[] = [
  "overview:home",
  ...PRACTICE_LISTS,
]

const ENTITY_RULE: ParentRule = {
  defaultParentTypes: PRACTICE_LISTS,
  // Entity→entity (NV-2): e.g. professional ↔ organisation, professional → referred client.
  alsoAllowed: ["overview:home", ...PRACTICE_LISTS, ...RECORDS, "details:entity"],
}

const SUB_LIST_RULE: ParentRule = {
  defaultParentTypes: ["details:entity"],
  alsoAllowed: [],
}

const SECTION_RULE: ParentRule = {
  defaultParentTypes: ["details:entity", ...CLIENT_LISTS],
  alsoAllowed: RECORDS,
}

const RECORD_RULE: ParentRule = {
  // Client records default to their client list; practice-wide settings/funding
  // records default to their practice list (13B).
  defaultParentTypes: [...CLIENT_LISTS, ...PRACTICE_LISTS],
  alsoAllowed: [
    "details:entity",
    "details:section",
    ...RECORDS,
    ...PRACTICE_LISTS,
    "overview:home",
  ],
}

const RECORD_FORM_EDIT_RULE: ParentRule = {
  defaultParentTypes: [...RECORDS, "details:entity"],
  alsoAllowed: [],
}

/** New form: default is the list it adds to; also any parent the created record allows. */
const RECORD_FORM_NEW_RULE: ParentRule = {
  defaultParentTypes: [
    ...CLIENT_LISTS,
    ...PRACTICE_LISTS,
    "details:entity",
    ...RECORDS,
  ],
  alsoAllowed: [
    "details:entity",
    "details:section",
    ...RECORDS,
    ...PRACTICE_LISTS,
    "overview:home",
    ...CLIENT_LISTS,
  ],
}

const GUIDED_FORM_RULE: ParentRule = {
  defaultParentTypes: ["details:section", ...CLIENT_LISTS],
  alsoAllowed: RECORDS,
}

const NO_PARENT_RULE: ParentRule = {
  defaultParentTypes: [],
  alsoAllowed: [],
}

export function isOverviewType(type: PageType): boolean {
  return type === "overview:home" || type === "overview:calendar"
}

export function isPracticeListType(type: PageType): boolean {
  return type === "list:practice-find" || type === "list:practice-reference"
}

export function isClientListType(type: PageType): boolean {
  return type === "list:client-find" || type === "list:client-reference"
}

export function isListType(type: PageType): boolean {
  return isPracticeListType(type) || isClientListType(type)
}

export function isFormType(type: PageType): boolean {
  return type === "document:write"
}

export function isRecordLikeType(type: PageType): boolean {
  return type === "details:record" || type === "document:read" || type === "assessment:results"
}

export function parentRuleFor(
  type: PageType,
  options?: { formMode?: FormMode; menuEntity?: boolean }
): ParentRule {
  if (type === "overview:home" || type === "overview:calendar" || isPracticeListType(type)) {
    return NO_PARENT_RULE
  }
  if (type === "details:entity" && options?.menuEntity) return NO_PARENT_RULE
  if (type === "details:entity") return ENTITY_RULE
  if (isClientListType(type)) return SUB_LIST_RULE
  if (type === "details:section") return SECTION_RULE
  if (isRecordLikeType(type)) return RECORD_RULE
  if (isFormType(type)) {
    return options?.formMode === "edit"
      ? RECORD_FORM_EDIT_RULE
      : RECORD_FORM_NEW_RULE
  }
  if (type === "assessment:fill") return GUIDED_FORM_RULE
  return NO_PARENT_RULE
}

/** True if openerType may be a remembered parent of the destination (NV-2 / NV-3). */
export function isAllowedParentType(
  destinationType: PageType,
  openerType: PageType,
  options?: {
    formMode?: FormMode
    menuEntity?: boolean
    extraAllowedParentTypes?: readonly PageType[]
  }
): boolean {
  if (NEVER_PARENT_TYPES.has(openerType)) return false
  const rule = parentRuleFor(destinationType, options)
  if (
    rule.defaultParentTypes.length === 0 &&
    rule.alsoAllowed.length === 0 &&
    !options?.extraAllowedParentTypes?.length
  ) {
    return false
  }
  return (
    rule.defaultParentTypes.includes(openerType) ||
    rule.alsoAllowed.includes(openerType) ||
    Boolean(options?.extraAllowedParentTypes?.includes(openerType))
  )
}

/**
 * NV-7: links into pages with no back arrow are always allowed
 * (Overview, practice lists, Practice details, Practitioner profile).
 */
export function isAlwaysAllowedLinkDestination(
  type: PageType,
  options?: { menuEntity?: boolean }
): boolean {
  return !hasBackArrow(type, options)
}

/**
 * NV-7 link check: destination must allow the source as a parent (NV-2),
 * except links into pages with no back arrow (always allowed).
 */
export function isAllowedLink(
  destinationType: PageType,
  sourceType: PageType,
  destinationOptions?: { formMode?: FormMode; menuEntity?: boolean }
): boolean {
  if (isAlwaysAllowedLinkDestination(destinationType, destinationOptions)) {
    return true
  }
  return isAllowedParentType(destinationType, sourceType, destinationOptions)
}

export function hasBackArrow(
  type: PageType,
  options?: { menuEntity?: boolean }
): boolean {
  if (NO_BACK.includes(type)) return false
  if (type === "details:entity" && options?.menuEntity) return false
  return true
}

export function isNoBackOpener(type: PageType): boolean {
  return type === "overview:home" || type === "overview:calendar" || isPracticeListType(type)
}
