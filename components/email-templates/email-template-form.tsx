"use client"

import { SAVING } from "@/lib/ui/message-words"

import { UserMessage } from "@/lib/ui/user-message"
import { useActionState, useState } from "react"

import { EntityDeleteSection } from "@/components/entity-delete-section"
import { LongTextField, TextField, TickField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { emailChipLook } from "@/lib/ui/button-look"
import { SectionCard } from "@/components/shared/section-card"
import {
  deleteEmailTemplate,
  upsertEmailTemplate,
  type EmailTemplateFormState,
} from "@/lib/actions/email-templates"
import {
  APPOINTMENT_CONTEXT_EXCLUDED_TEMPLATE_KEYS,
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  EMAIL_TEMPLATE_VARIABLE_CHIPS,
  NO_ACTION_BUTTON_TEMPLATE_KEYS,
  PROTECTED_TEMPLATE_KEYS,
  REMINDER_WITH_FORMS_TEMPLATE_KEY,
  SYSTEM_LINK_TEMPLATE_KEYS,
  type EmailTemplateVariableChip,
} from "@/lib/email/templates"
import { cn } from "@/lib/utils"
import { SaveForm } from "@/components/shared/save-form"

type InitialValues = {
  emailTemplateId?: string
  templateKey?: string | null
  name?: string
  subject?: string
  message?: string
  defaultCc?: string | null
  defaultBcc?: string | null
  hasActionButton?: boolean
  actionButtonLabel?: string | null
}

function isChipAvailable(
  chip: EmailTemplateVariableChip,
  templateKey: string | null | undefined,
  hasActionButton: boolean
) {
  if (chip.availability === "always") return true
  if (chip.availability === "action_button") return hasActionButton
  if (chip.availability === "appointment_context") {
    return templateKey
      ? !APPOINTMENT_CONTEXT_EXCLUDED_TEMPLATE_KEYS.includes(templateKey)
      : true
  }
  if (chip.availability === "forms_reminder") return templateKey === REMINDER_WITH_FORMS_TEMPLATE_KEY
  return false
}

function chipUnavailableTitle(chip: EmailTemplateVariableChip) {
  if (chip.availability === "action_button") {
    return "Available when 'Has action button' is enabled"
  }
  if (chip.availability === "appointment_context") {
    return "Not available in ad-hoc templates"
  }
  if (chip.availability === "forms_reminder") {
    return "Only in the Appointment Reminder with Forms"
  }
  return undefined
}

function getSystemTemplateNote(
  templateKey: string | null | undefined
): string | null {
  switch (templateKey) {
    case "send_assessment":
      return "This is the Send Assessment template — special behaviour (assessment link creation, assessment selection) is built into the system and cannot be changed here."
    case BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY:
      return "This is the Background Questionnaire template. The questionnaire link is created when the email is sent and inserted via {questionnaire_link}."
    case "pre_session_questionnaire":
      return "This is the Pre-Session Questionnaire template, sent automatically the day before each appointment. The questionnaire link is generated automatically by the system and inserted via {questionnaire_link}."
    case "post_session":
      return "This is the Post-Session template, sent automatically the day after each completed appointment. The feedback link is generated automatically by the system and inserted via {questionnaire_link}."
    case "appointment_reminder":
      return "This is the Appointment Reminder template, sent automatically two days before each appointment. It has no action button."
    case REMINDER_WITH_FORMS_TEMPLATE_KEY:
      return "This template is sent instead of the Appointment Reminder, two days before an appointment, while the client still has their intake or agreement to complete. The link is created when the email is sent and inserted via {questionnaire_link}. {outstanding_forms} says what is left."
    default:
      return null
  }
}

export function EmailTemplateForm({
  practiceId,
  initialValues,
  cancelHref,
}: {
  practiceId: string
  initialValues?: InitialValues
  cancelHref: string
}) {
  const templateKey = initialValues?.templateKey ?? null
  const hasSystemActionButton = templateKey
    ? SYSTEM_LINK_TEMPLATE_KEYS.includes(templateKey)
    : false
  const forcesNoActionButton = templateKey
    ? NO_ACTION_BUTTON_TEMPLATE_KEYS.includes(templateKey)
    : false
  const isProtectedTemplate = templateKey
    ? PROTECTED_TEMPLATE_KEYS.includes(templateKey)
    : false
  const [hasActionButton, setHasActionButton] = useState(
    hasSystemActionButton
      ? true
      : forcesNoActionButton
        ? false
        : (initialValues?.hasActionButton ?? false)
  )
  const systemTemplateNote = getSystemTemplateNote(templateKey)
  const [message, setMessage] = useState(initialValues?.message ?? "")

  const [state, formAction, pending] = useActionState(
    upsertEmailTemplate.bind(
      null,
      practiceId,
      initialValues?.emailTemplateId
    ) as (
      prevState: EmailTemplateFormState,
      formData: FormData
    ) => Promise<EmailTemplateFormState>,
    {} as EmailTemplateFormState
  )

  function insertVariable(variable: string) {
    const el = document.getElementById("message") as HTMLTextAreaElement | null
    if (!el) {
      setMessage((current) => current + variable)
      return
    }

    const start = el.selectionStart ?? message.length
    const end = el.selectionEnd ?? message.length
    const next = message.slice(0, start) + variable + message.slice(end)
    setMessage(next)

    requestAnimationFrame(() => {
      el.focus()
      const position = start + variable.length
      el.setSelectionRange(position, position)
    })
  }

  return (
    <SectionCard title={initialValues?.emailTemplateId ? "Edit template" : "New template"}>
{systemTemplateNote ? (
          <p className="mb-4 text-sm text-muted-foreground">
            {systemTemplateNote}
          </p>
        ) : null}<SaveForm action={formAction} className="space-y-4">
          <TextField
            id="name"
            name="name"
            label="Name"
            required
            defaultValue={initialValues?.name ?? ""}
          />

          <TextField
            id="subject"
            name="subject"
            label="Subject"
            required={initialValues?.templateKey !== "ad_hoc"}
            defaultValue={initialValues?.subject ?? ""}
          />

          <LongTextField
            id="message"
            name="message"
            label="Message"
            value={message}
            onChange={setMessage}
            rows={10}
            required={initialValues?.templateKey !== "ad_hoc"}
          />

          <div className="space-y-2">
            <p className="text-sm font-medium">Insert variable</p>
            <div className="flex flex-wrap gap-2">
              {EMAIL_TEMPLATE_VARIABLE_CHIPS.map((chip) => {
                const available = isChipAvailable(
                  chip,
                  templateKey,
                  hasActionButton
                )

                return (
                  <button
                    key={chip.variable}
                    type="button"
                    disabled={!available}
                    title={
                      !available ? chipUnavailableTitle(chip) : undefined
                    }
                    className={cn(
                      emailChipLook,
                      !available && "cursor-not-allowed opacity-40",
                    )}
                    onClick={() => {
                      if (!available) return
                      insertVariable(chip.variable)
                    }}
                  >
                    {chip.label}
                  </button>
                )
              })}
            </div>
          </div>

          <TextField
            id="defaultCc"
            name="defaultCc"
            label="CC preset"
            placeholder="Optional — comma-separated emails"
            defaultValue={initialValues?.defaultCc ?? ""}
          />

          <TextField
            id="defaultBcc"
            name="defaultBcc"
            label="BCC preset"
            placeholder="Optional — comma-separated emails"
            defaultValue={initialValues?.defaultBcc ?? ""}
          />

          {!hasSystemActionButton && !forcesNoActionButton ? (
            <>
              <input
                type="hidden"
                name="hasActionButton"
                value={hasActionButton ? "true" : "false"}
              />
              <TickField
                id="hasActionButton"
                label="Has action button"
                checked={hasActionButton}
                onChange={setHasActionButton}
              />
            </>
          ) : (
            <input
              type="hidden"
              name="hasActionButton"
              value={hasActionButton ? "true" : "false"}
            />
          )}

          {hasActionButton ? (
            <TextField
              id="actionButtonLabel"
              name="actionButtonLabel"
              label="Action button label"
              placeholder="e.g. Complete Questionnaire"
              defaultValue={initialValues?.actionButtonLabel ?? ""}
              hint={
                !hasSystemActionButton
                  ? "A button link source must be implemented in code for this template to function (e.g. assessment link, appointment change link)."
                  : undefined
              }
            />
          ) : null}

          

          <ButtonRow
          error={pending ? null : state.error}
            pending={pending}
            main={
              <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
                Save
              </Button>
            }
            secondary={
              <Button kind="secondary" href={cancelHref}>
                Cancel
              </Button>
            }
          />

        </SaveForm>{initialValues?.emailTemplateId ? (
          <EntityDeleteSection
            kind="email_template"
            id={initialValues.emailTemplateId}
            deleteAction={async () => {
              if (!initialValues?.emailTemplateId || isProtectedTemplate) return
              const result = await deleteEmailTemplate(
                practiceId,
                initialValues.emailTemplateId
              )
              if (result?.error) {
                throw new UserMessage(result.error)
              }
            }}
          />
        ) : null}
</SectionCard>
  )
}
