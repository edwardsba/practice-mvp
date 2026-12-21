"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"

import { savePersonalDetailsAction } from "@/app/clients/[client_id]/background/actions"
import { ChoiceButtons, Field, TextField, mobileControlClassName } from "@/components/client-background/fields"
import { FormClientAnswerLine } from "@/components/client-background/form-client-answer-line"
import {
  ControlledContactDetailsFields,
  type ContactDetailsClient,
} from "@/components/clients/contact-details-form"
import { SidePanel } from "@/components/shared/side-panel"
import { Input } from "@/components/ui/input"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"
import { personalDetailsClientAnswers } from "@/lib/client-background/form-client-answer"
import type { PersonalDetailsContactInput, PersonalDetailsEthnicityInput } from "@/lib/client-background/mutations"
import {
  ABORIGINAL_TORRES_STRAIT_LABELS,
  ABORIGINAL_TORRES_STRAIT_OPTIONS,
  type AboriginalTorresStraitAnswer,
  type IdentityFields,
} from "@/lib/client-background/types"
import { isSectionFormDirty } from "@/lib/ui/section-form-panel"
import { cn } from "@/lib/utils"

type EthnicityDraft = {
  bornInAustralia: boolean | null
  countryOfBirth: string
  ageOnArrivalText: string
  aboriginalTorresStrait: AboriginalTorresStraitAnswer | null
  culturalBackgroundYesNo: boolean | null
  raceEthnicity: string
  languageOtherThanEnglish: boolean | null
  primaryLanguage: string
  religionYesNo: boolean | null
  religion: string
}

function normalizeContact(client: ContactDetailsClient): PersonalDetailsContactInput {
  return {
    firstName: client.firstName,
    preferredName: client.preferredName ?? null,
    lastName: client.lastName,
    dateOfBirth: client.dateOfBirth ?? null,
    email: client.email ?? null,
    phone: client.phone ?? null,
    address: client.address ?? null,
    commsOptOut: client.commsOptOut,
    reminderOptOut: client.reminderOptOut,
    preSessionOptOut: client.preSessionOptOut,
    postSessionOptOut: client.postSessionOptOut,
    adminCommsOptOut: client.adminCommsOptOut,
    onlineBookingPermitted: client.onlineBookingPermitted,
  }
}

function ethnicityFromIdentity(identity: IdentityFields): EthnicityDraft {
  return {
    bornInAustralia: identity.bornInAustralia,
    countryOfBirth: identity.countryOfBirth,
    ageOnArrivalText: identity.ageOnArrival != null ? String(identity.ageOnArrival) : "",
    aboriginalTorresStrait: identity.aboriginalTorresStrait,
    culturalBackgroundYesNo: identity.culturalBackgroundYesNo,
    raceEthnicity: identity.raceEthnicity,
    languageOtherThanEnglish: identity.languageOtherThanEnglish,
    primaryLanguage: identity.primaryLanguage,
    religionYesNo: identity.religionYesNo,
    religion: identity.religion,
  }
}

const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
]

const ATSI_OPTIONS = ABORIGINAL_TORRES_STRAIT_OPTIONS.map((value) => ({
  value,
  label: ABORIGINAL_TORRES_STRAIT_LABELS[value],
}))

function boolToChoice(value: boolean | null): string {
  if (value === true) return "yes"
  if (value === false) return "no"
  return ""
}

/**
 * Shared "Personal details" section form (FM-12, FM-13):
 * edits contact details and ethnicity & religion together in SidePanel.
 * Used from the Client page, Background page, and Background interview (sections 1 & 3).
 */
export function PersonalDetailsPanel({
  clientId,
  contact: initialContact,
  identity: initialIdentity,
  initialSection = "contact",
  selfReport = null,
  returnFocusRef,
  onSaved,
  onClose,
}: {
  clientId: string
  contact: ContactDetailsClient
  identity: IdentityFields
  /** Scroll directly to the Ethnicity and religion group when opened from Demographics. */
  initialSection?: "contact" | "ethnicity"
  /** Interview only: client self-report for showing inline Client: lines. */
  selfReport?: BackgroundSelfReportV2 | null
  returnFocusRef?: React.RefObject<HTMLElement | null>
  onSaved?: (updated: { contact: ContactDetailsClient; identity: IdentityFields }) => void
  onClose: () => void
}) {
  const router = useRouter()
  const bodyRef = useRef<HTMLDivElement>(null)
  const ethnicitySectionRef = useRef<HTMLElement>(null)

  const savedSnapshot = useMemo(
    () => ({
      contact: normalizeContact(initialContact),
      ethnicity: ethnicityFromIdentity(initialIdentity),
    }),
    [initialContact, initialIdentity]
  )

  const [contact, setContact] = useState<PersonalDetailsContactInput>(savedSnapshot.contact)
  const [dateOfBirthPartial, setDateOfBirthPartial] = useState(false)
  const [dateOfBirthError, setDateOfBirthError] = useState<string | null>(null)
  const [ethnicity, setEthnicity] = useState<EthnicityDraft>(savedSnapshot.ethnicity)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ageError, setAgeError] = useState<string | null>(null)

  const dirty = isSectionFormDirty(savedSnapshot, { contact, ethnicity })

  useEffect(() => {
    if (initialSection !== "ethnicity") return
    const frame = requestAnimationFrame(() => {
      ethnicitySectionRef.current?.scrollIntoView({ behavior: "instant", block: "start" })
    })
    return () => cancelAnimationFrame(frame)
  }, [initialSection])

  const parsedAgeDraft = useMemo(() => {
    const trimmed = ethnicity.ageOnArrivalText.trim()
    if (!trimmed || !/^\d+$/.test(trimmed)) return null
    return Number(trimmed)
  }, [ethnicity.ageOnArrivalText])

  const clientAnswers = useMemo(
    () =>
      personalDetailsClientAnswers(selfReport, {
        bornInAustralia: ethnicity.bornInAustralia,
        countryOfBirth: ethnicity.countryOfBirth,
        ageOnArrival: parsedAgeDraft,
        aboriginalTorresStrait: ethnicity.aboriginalTorresStrait,
        culturalBackgroundYesNo: ethnicity.culturalBackgroundYesNo,
        raceEthnicity: ethnicity.raceEthnicity,
        languageOtherThanEnglish: ethnicity.languageOtherThanEnglish,
        primaryLanguage: ethnicity.primaryLanguage,
        religionYesNo: ethnicity.religionYesNo,
        religion: ethnicity.religion,
      }),
    [selfReport, ethnicity, parsedAgeDraft]
  )

  async function handleSave() {
    if (saving) return
    setError(null)
    setAgeError(null)

    if (!contact.firstName.trim() || !contact.lastName.trim()) {
      setError("First name and last name are required.")
      return
    }

    if (dateOfBirthPartial) {
      setDateOfBirthError("Enter the year, month and day.")
      return
    }
    setDateOfBirthError(null)

    let ageOnArrival: number | null = null
    if (ethnicity.bornInAustralia === false && ethnicity.ageOnArrivalText.trim() !== "") {
      const trimmed = ethnicity.ageOnArrivalText.trim()
      if (!/^\d+$/.test(trimmed)) {
        setAgeError("Enter a whole number.")
        setError("Check the fields above.")
        return
      }
      const parsed = Number(trimmed)
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 130) {
        setAgeError("Enter a whole number between 0 and 130.")
        setError("Check the fields above.")
        return
      }
      ageOnArrival = parsed
    }

    const ethnicityPayload: PersonalDetailsEthnicityInput = {
      bornInAustralia: ethnicity.bornInAustralia,
      countryOfBirth: ethnicity.bornInAustralia === false ? ethnicity.countryOfBirth.trim() : "",
      ageOnArrival,
      aboriginalTorresStrait: ethnicity.aboriginalTorresStrait,
      culturalBackgroundYesNo: ethnicity.culturalBackgroundYesNo,
      raceEthnicity: ethnicity.culturalBackgroundYesNo === false ? "" : ethnicity.raceEthnicity.trim(),
      languageOtherThanEnglish: ethnicity.languageOtherThanEnglish,
      primaryLanguage:
        ethnicity.languageOtherThanEnglish === false ? "" : ethnicity.primaryLanguage.trim(),
      religionYesNo: ethnicity.religionYesNo,
      religion: ethnicity.religionYesNo === false ? "" : ethnicity.religion.trim(),
    }

    setSaving(true)
    const result = await savePersonalDetailsAction(clientId, {
      contact,
      ethnicity: ethnicityPayload,
      dateOfBirthPartial,
    })
    setSaving(false)

    if (result.error || !result.contact || !result.identity) {
      setError(result.error ?? "Could not save personal details.")
      return
    }

    onSaved?.({ contact: result.contact, identity: result.identity })
    onClose()
    router.refresh()
  }

  const showCulturalWhich =
    ethnicity.culturalBackgroundYesNo === true ||
    (ethnicity.culturalBackgroundYesNo === null && ethnicity.raceEthnicity.trim().length > 0)
  const showLanguageWhich =
    ethnicity.languageOtherThanEnglish === true ||
    (ethnicity.languageOtherThanEnglish === null && ethnicity.primaryLanguage.trim().length > 0)
  const showReligionWhich =
    ethnicity.religionYesNo === true ||
    (ethnicity.religionYesNo === null && ethnicity.religion.trim().length > 0)

  if (typeof document === "undefined") return null

  return createPortal(
    <SidePanel
      variant="section-form"
      title="Personal details"
      dirty={dirty}
      saving={saving}
      onSave={() => void handleSave()}
      onDismiss={onClose}
      returnFocusRef={returnFocusRef}
      bodyRef={bodyRef}
    >
      <div className="space-y-8 pb-4">
        <section className="space-y-4">
          <h3 className="text-sm font-semibold">Contact details</h3>
          <ControlledContactDetailsFields
            idPrefix="personal_details"
            value={contact}
            onChange={(next) => setContact(normalizeContact(next))}
            dateOfBirthError={dateOfBirthError}
            onDateOfBirthPartialChange={(partial) => {
              setDateOfBirthPartial(partial)
              if (!partial) setDateOfBirthError(null)
            }}
          />
        </section>

        <section
          ref={ethnicitySectionRef}
          id="personal-details-ethnicity"
          className="scroll-mt-4 space-y-5 border-t pt-6"
        >
          <h3 className="text-sm font-semibold">Ethnicity and religion</h3>

          {/* 1. Born in Australia? */}
          <div className="space-y-4">
            <div className="space-y-2">
              <ChoiceButtons
                id="pd_born_in_australia"
                label="Born in Australia?"
                value={boolToChoice(ethnicity.bornInAustralia)}
                options={YES_NO_OPTIONS}
                onChange={(next) => {
                  const bornInAustralia = next === "yes" ? true : next === "no" ? false : null
                  setAgeError(null)
                  setEthnicity((current) => ({
                    ...current,
                    bornInAustralia,
                    countryOfBirth: bornInAustralia === false ? current.countryOfBirth : "",
                    ageOnArrivalText: bornInAustralia === false ? current.ageOnArrivalText : "",
                  }))
                }}
              />
              <FormClientAnswerLine
                state={clientAnswers.bornInAustralia}
                fieldLabel="Born in Australia"
                onUse={(applied) => {
                  const bornInAustralia = applied === "yes"
                  setAgeError(null)
                  setEthnicity((current) => ({
                    ...current,
                    bornInAustralia,
                    countryOfBirth: bornInAustralia ? "" : current.countryOfBirth,
                    ageOnArrivalText: bornInAustralia ? "" : current.ageOnArrivalText,
                  }))
                }}
              />
            </div>

            {/* 2 & 3. Country of birth + Age on arrival (shown only when Born in Australia is No) */}
            {ethnicity.bornInAustralia === false ? (
              <div className="space-y-4 border-l-2 border-muted pl-4">
                <div className="space-y-2">
                  <TextField
                    id="pd_country_of_birth"
                    label="Country of birth"
                    value={ethnicity.countryOfBirth}
                    onChange={(countryOfBirth) =>
                      setEthnicity((current) => ({ ...current, countryOfBirth }))
                    }
                  />
                  <FormClientAnswerLine
                    state={clientAnswers.countryOfBirth}
                    fieldLabel="Country of birth"
                    onUse={(applied) =>
                      setEthnicity((current) => ({
                        ...current,
                        countryOfBirth: applied,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Field
                    label="Age on arrival in Australia"
                    htmlFor="pd_age_on_arrival"
                    error={ageError}
                  >
                    <Input
                      id="pd_age_on_arrival"
                      className={cn(mobileControlClassName, "min-h-11")}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={ethnicity.ageOnArrivalText}
                      onChange={(event) => {
                        setAgeError(null)
                        setEthnicity((current) => ({
                          ...current,
                          ageOnArrivalText: event.target.value,
                        }))
                      }}
                    />
                  </Field>
                  <FormClientAnswerLine
                    state={clientAnswers.ageOnArrival}
                    fieldLabel="Age on arrival in Australia"
                    onUse={(applied) => {
                      setAgeError(null)
                      setEthnicity((current) => ({
                        ...current,
                        ageOnArrivalText: applied,
                      }))
                    }}
                  />
                </div>
              </div>
            ) : null}
          </div>

          {/* 4. Aboriginal or Torres Strait Islander? */}
          <div className="space-y-2">
            <ChoiceButtons
              id="pd_aboriginal_torres_strait"
              label="Aboriginal or Torres Strait Islander?"
              value={ethnicity.aboriginalTorresStrait ?? ""}
              options={ATSI_OPTIONS}
              onChange={(next) =>
                setEthnicity((current) => ({
                  ...current,
                  aboriginalTorresStrait: (next || null) as AboriginalTorresStraitAnswer | null,
                }))
              }
            />
            <FormClientAnswerLine
              state={clientAnswers.aboriginalTorresStrait}
              fieldLabel="Aboriginal or Torres Strait Islander"
              onUse={(applied) =>
                setEthnicity((current) => ({
                  ...current,
                  aboriginalTorresStrait: applied as AboriginalTorresStraitAnswer,
                }))
              }
            />
          </div>

          {/* 5. Cultural or ethnic background? */}
          <div className="space-y-2">
            <ChoiceButtons
              id="pd_cultural_background_yn"
              label="Cultural or ethnic background?"
              value={boolToChoice(ethnicity.culturalBackgroundYesNo)}
              options={YES_NO_OPTIONS}
              onChange={(next) => {
                const culturalBackgroundYesNo = next === "yes" ? true : next === "no" ? false : null
                setEthnicity((current) => ({
                  ...current,
                  culturalBackgroundYesNo,
                  raceEthnicity: culturalBackgroundYesNo === false ? "" : current.raceEthnicity,
                }))
              }}
            />
            <FormClientAnswerLine
              state={clientAnswers.culturalBackgroundYesNo}
              fieldLabel="Cultural or ethnic background"
              onUse={(applied) => {
                const culturalBackgroundYesNo = applied === "yes"
                setEthnicity((current) => ({
                  ...current,
                  culturalBackgroundYesNo,
                  raceEthnicity: culturalBackgroundYesNo ? current.raceEthnicity : "",
                }))
              }}
            />
            {showCulturalWhich ? (
              <div className="space-y-2 border-l-2 border-muted pl-4">
                <TextField
                  id="pd_cultural_background_which"
                  label="Which?"
                  value={ethnicity.raceEthnicity}
                  onChange={(raceEthnicity) =>
                    setEthnicity((current) => ({ ...current, raceEthnicity }))
                  }
                />
                <FormClientAnswerLine
                  state={clientAnswers.culturalBackground}
                  fieldLabel="Cultural or ethnic background"
                  onUse={(applied) =>
                    setEthnicity((current) => ({
                      ...current,
                      culturalBackgroundYesNo: true,
                      raceEthnicity: applied,
                    }))
                  }
                />
              </div>
            ) : null}
          </div>

          {/* 6. Language other than English at home? */}
          <div className="space-y-2">
            <ChoiceButtons
              id="pd_language_other_than_english"
              label="Language other than English at home?"
              value={boolToChoice(ethnicity.languageOtherThanEnglish)}
              options={YES_NO_OPTIONS}
              onChange={(next) => {
                const languageOtherThanEnglish =
                  next === "yes" ? true : next === "no" ? false : null
                setEthnicity((current) => ({
                  ...current,
                  languageOtherThanEnglish,
                  primaryLanguage:
                    languageOtherThanEnglish === false ? "" : current.primaryLanguage,
                }))
              }}
            />
            <FormClientAnswerLine
              state={clientAnswers.languageOtherThanEnglish}
              fieldLabel="Language other than English at home"
              onUse={(applied) => {
                const languageOtherThanEnglish = applied === "yes"
                setEthnicity((current) => ({
                  ...current,
                  languageOtherThanEnglish,
                  primaryLanguage: languageOtherThanEnglish ? current.primaryLanguage : "",
                }))
              }}
            />
            {showLanguageWhich ? (
              <div className="space-y-2 border-l-2 border-muted pl-4">
                <TextField
                  id="pd_language_which"
                  label="Which language?"
                  value={ethnicity.primaryLanguage}
                  onChange={(primaryLanguage) =>
                    setEthnicity((current) => ({ ...current, primaryLanguage }))
                  }
                />
                <FormClientAnswerLine
                  state={clientAnswers.language}
                  fieldLabel="Which language"
                  onUse={(applied) =>
                    setEthnicity((current) => ({
                      ...current,
                      languageOtherThanEnglish: true,
                      primaryLanguage: applied,
                    }))
                  }
                />
              </div>
            ) : null}
          </div>

          {/* 7. Religion or spiritual practice? */}
          <div className="space-y-2">
            <ChoiceButtons
              id="pd_religion_yn"
              label="Religion or spiritual practice?"
              value={boolToChoice(ethnicity.religionYesNo)}
              options={YES_NO_OPTIONS}
              onChange={(next) => {
                const religionYesNo = next === "yes" ? true : next === "no" ? false : null
                setEthnicity((current) => ({
                  ...current,
                  religionYesNo,
                  religion: religionYesNo === false ? "" : current.religion,
                }))
              }}
            />
            <FormClientAnswerLine
              state={clientAnswers.religionYesNo}
              fieldLabel="Religion or spiritual practice"
              onUse={(applied) => {
                const religionYesNo = applied === "yes"
                setEthnicity((current) => ({
                  ...current,
                  religionYesNo,
                  religion: religionYesNo ? current.religion : "",
                }))
              }}
            />
            {showReligionWhich ? (
              <div className="space-y-2 border-l-2 border-muted pl-4">
                <TextField
                  id="pd_religion_which"
                  label="Which?"
                  value={ethnicity.religion}
                  onChange={(religion) => setEthnicity((current) => ({ ...current, religion }))}
                />
                <FormClientAnswerLine
                  state={clientAnswers.religion}
                  fieldLabel="Religion or spiritual practice"
                  onUse={(applied) =>
                    setEthnicity((current) => ({
                      ...current,
                      religionYesNo: true,
                      religion: applied,
                    }))
                  }
                />
              </div>
            ) : null}
          </div>
        </section>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </SidePanel>,
    document.body
  )
}
