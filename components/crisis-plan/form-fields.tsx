"use client"

import { useState } from "react"

import { TextField, TickField } from "@/components/shared/fields"
import { Button } from "@/components/ui/button"
import type { CheckboxOption } from "@/lib/crisis-plans/fields"
import type {
  EmergencyContactInput,
  EmergencyContactRow,
  MultiSelectSectionJson,
} from "@/lib/crisis-plans/types"

export function FormCheckboxField({
  id,
  name,
  label,
  defaultChecked = false,
}: {
  id: string
  name: string
  label: string
  defaultChecked?: boolean
}) {
  const [checked, setChecked] = useState(defaultChecked)

  return (
    <TickField
      id={id}
      name={name}
      label={label}
      hideLabel
      rowLabel={label}
      value="on"
      checked={checked}
      onChange={setChecked}
    />
  )
}

export function MultiSelectSectionFields({
  prefix,
  options,
  value,
  includeOther = true,
}: {
  prefix: string
  options: CheckboxOption[]
  value: MultiSelectSectionJson
  includeOther?: boolean
}) {
  const [otherItems, setOtherItems] = useState<string[]>(
    value.other.length > 0 ? value.other : []
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-3">
        {options.map((option) => (
          <FormCheckboxField
            key={option.key}
            id={`${prefix}_${option.key}`}
            name={`${prefix}_${option.key}`}
            label={option.label}
            defaultChecked={value.selected.includes(option.key)}
          />
        ))}
      </div>

      {includeOther ? (
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium">Other</p>
          {otherItems.map((item, index) => (
            <div key={index} className="flex gap-2">
              <TextField
                id={`${prefix}_other_${index}`}
                name={`${prefix}_other`}
                label="Custom item"
                hideLabel
                value={item}
                onChange={(text) =>
                  setOtherItems((items) =>
                    items.map((row, i) => (i === index ? text : row))
                  )
                }
                placeholder="Custom item"
                className="min-w-0 flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setOtherItems((items) => items.filter((_, i) => i !== index))
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOtherItems((items) => [...items, ""])}
          >
            Add other
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function EmergencyContactsFormFields({
  initialContacts,
  onChange,
}: {
  initialContacts: EmergencyContactRow[] | EmergencyContactInput[]
  onChange: (contacts: EmergencyContactInput[]) => void
}) {
  const [contacts, setContacts] = useState<EmergencyContactInput[]>(
    initialContacts.map((contact) => ({
      contactId:
        "contactId" in contact && contact.contactId
          ? contact.contactId
          : undefined,
      role: contact.role ?? "",
      name: contact.name ?? "",
      phone: contact.phone ?? "",
      email: contact.email ?? "",
    }))
  )

  function updateContacts(next: EmergencyContactInput[]) {
    setContacts(next)
    onChange(next)
  }

  function updateRow(index: number, field: keyof EmergencyContactInput, value: string) {
    updateContacts(
      contacts.map((contact, i) =>
        i === index ? { ...contact, [field]: value } : contact
      )
    )
  }

  function addRow() {
    updateContacts([
      ...contacts,
      { role: "", name: "", phone: "", email: "" },
    ])
  }

  function removeRow(index: number) {
    updateContacts(contacts.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-4">
      {contacts.length === 0 ? (
        <p className="text-sm text-muted-foreground">No emergency contacts added.</p>
      ) : (
        contacts.map((contact, index) => (
          <div
            key={contact.contactId ?? `new-${index}`}
            className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2"
          >
            <TextField
              id={`contact_role_${index}`}
              label="Role"
              value={contact.role}
              onChange={(role) => updateRow(index, "role", role)}
              placeholder="e.g. Partner"
            />
            <TextField
              id={`contact_name_${index}`}
              label="Name"
              value={contact.name}
              onChange={(name) => updateRow(index, "name", name)}
              placeholder="Full name"
              required
            />
            <TextField
              id={`contact_phone_${index}`}
              label="Phone"
              type="tel"
              value={contact.phone}
              onChange={(phone) => updateRow(index, "phone", phone)}
              placeholder="Phone number"
            />
            <TextField
              id={`contact_email_${index}`}
              label="Email"
              type="email"
              value={contact.email}
              onChange={(email) => updateRow(index, "email", email)}
              placeholder="Email address"
            />
            <div className="sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => removeRow(index)}
              >
                Remove contact
              </Button>
            </div>
          </div>
        ))
      )}
      <Button type="button" variant="outline" size="sm" onClick={addRow}>
        Add contact
      </Button>
    </div>
  )
}