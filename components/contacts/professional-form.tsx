"use client"

import { useActionState, useState } from "react"

import type {
  ContactsFormState,
  OrganisationLinkInput,
} from "@/lib/actions/contacts"
import { SelectField, TextField } from "@/components/shared/fields"
import { AddButton, RemoveEntry } from "@/components/shared/buttons"
import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"
import { useSavedRecord } from "@/components/shared/record-panel/use-saved-record"
import { RecordPicker } from "@/components/shared/record-picker/record-picker"
import {
  CardGroup,
  SectionCard,
  SectionCards,
} from "@/components/shared/section-card"
import type { PickerRow } from "@/lib/pickers/search"
import { SaveForm } from "@/components/shared/save-form"

type ProfessionOption = {
  professionId: string
  professionName: string
}

type ProfessionalInitialValues = {
  title: string | null
  firstName: string
  lastName: string
  professionId: string | null
  organisationLinks: OrganisationLinkInput[]
}

function emptyLink(): OrganisationLinkInput {
  return {
    organisationId: "",
    medicareProviderNumber: "",
    directSecureMessaging: "",
    directPhone: "",
    directEmail: "",
  }
}

export function ProfessionalForm({
  action,
  professions,
  organisations = [],
  initialValues,
  onSaved,
  organisationHelpText,
  newOrganisationName,
}: {
  action: (
    prevState: ContactsFormState,
    formData: FormData,
  ) => Promise<ContactsFormState>
  professions: ProfessionOption[]
  /** The organisations already linked, so their boxes can say so. */
  organisations?: PickerRow[]
  initialValues?: ProfessionalInitialValues
  onSaved: (id: string) => void
  /** Help under the organisation field (e.g. unmatched intake clinic). */
  organisationHelpText?: string | null
  /** What a new organisation is called when nothing was searched for. */
  newOrganisationName?: string
}) {
  const [state, formAction, pending] = useActionState(action, {})
  useSavedRecord(state.professionalId, onSaved)
  const [title, setTitle] = useState(initialValues?.title ?? "")
  const [firstName, setFirstName] = useState(initialValues?.firstName ?? "")
  const [lastName, setLastName] = useState(initialValues?.lastName ?? "")
  const [professionId, setProfessionId] = useState(
    initialValues?.professionId ?? "",
  )
  const [links, setLinks] = useState<OrganisationLinkInput[]>(
    initialValues?.organisationLinks.length
      ? initialValues.organisationLinks
      : [emptyLink()],
  )

  const updateLink = (
    index: number,
    field: keyof OrganisationLinkInput,
    value: string,
  ) => {
    setLinks((current) =>
      current.map((link, i) =>
        i === index ? { ...link, [field]: value } : link,
      ),
    )
  }

  const addLink = () => {
    setLinks((current) => [...current, emptyLink()])
  }

  const removeLink = (index: number) => {
    setLinks((current) =>
      current.length === 1
        ? [emptyLink()]
        : current.filter((_, i) => i !== index),
    )
  }

  const professionSelectOptions = professions.map((profession) => ({
    value: profession.professionId,
    label: profession.professionName,
  }))

  return (
    <SaveForm action={formAction} className="space-y-6">
      <input
        type="hidden"
        name="organisation_links_json"
        value={JSON.stringify(links.filter((link) => link.organisationId))}
      />

      <SectionCards>
        <SectionCard title="Professional details">
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="title"
              name="title"
              label="Title"
              value={title}
              onChange={setTitle}
            />
            <TextField
              id="first_name"
              name="first_name"
              label="First name"
              required
              value={firstName}
              onChange={setFirstName}
            />
            <TextField
              id="last_name"
              name="last_name"
              label="Last name"
              required
              value={lastName}
              onChange={setLastName}
            />
          </div>
          <SelectField
            id="profession_id"
            name="profession_id"
            label="Profession"
            emptyLabel="Select a profession"
            options={professionSelectOptions}
            value={professionId}
            onChange={setProfessionId}
          />
        </SectionCard>

        <SectionCard title="Organisations">
          <div className="space-y-4">
            {links.map((link, index) => (
              <CardGroup key={link.linkId ?? `new-${index}`}>
                <RecordPicker
                  id={`organisation_${index}`}
                  type="organisation"
                  label="Organisation"
                  value={link.organisationId}
                  chosen={organisations.find((row) => row.id === link.organisationId)}
                  onChange={(next) => updateLink(index, "organisationId", next)}
                  required={links.length === 1}
                  newName={index === 0 ? newOrganisationName : undefined}
                  hint={
                    index === 0 && organisationHelpText
                      ? organisationHelpText
                      : undefined
                  }
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    id={`link_${index}_medicare_provider`}
                    name={`link_${index}_medicare_provider`}
                    label="Medicare provider no."
                    value={link.medicareProviderNumber ?? ""}
                    onChange={(next) =>
                      updateLink(index, "medicareProviderNumber", next)
                    }
                  />
                  <TextField
                    id={`link_${index}_direct_secure_messaging`}
                    name={`link_${index}_direct_secure_messaging`}
                    label="Direct secure messaging"
                    value={link.directSecureMessaging ?? ""}
                    onChange={(next) =>
                      updateLink(index, "directSecureMessaging", next)
                    }
                  />
                  <TextField
                    id={`link_${index}_direct_phone`}
                    name={`link_${index}_direct_phone`}
                    label="Direct phone"
                    value={link.directPhone ?? ""}
                    onChange={(next) => updateLink(index, "directPhone", next)}
                  />
                  <TextField
                    id={`link_${index}_direct_email`}
                    name={`link_${index}_direct_email`}
                    label="Direct email"
                    type="email"
                    value={link.directEmail ?? ""}
                    onChange={(next) => updateLink(index, "directEmail", next)}
                  />
                </div>
                <RemoveEntry entry="organisation" onClick={() => removeLink(index)} />
              </CardGroup>
            ))}
            <AddButton onClick={addLink}>+ Add organisation</AddButton>
          </div>
        </SectionCard>
      </SectionCards>

          <RecordFormButtons pending={pending} error={state.error} />
        </SaveForm>
  )
}
