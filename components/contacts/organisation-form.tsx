"use client"

import { useActionState, useState } from "react"

import type {
  ContactsFormState,
} from "@/lib/actions/contacts"
import { TextField } from "@/components/shared/fields"
import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"
import { useSavedRecord } from "@/components/shared/record-panel/use-saved-record"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
type OrganisationInitialValues = {
  organisationName: string
  organisationType: string | null
  streetAddress: string | null
  postalAddress: string | null
  phone: string | null
  fax: string | null
  faxEmail: string | null
  email: string | null
  claimsEmail: string | null
  secureMessaging: string | null
  website: string | null
}
import { SaveForm } from "@/components/shared/save-form"

export function OrganisationForm({
  action,
  initialValues,
  onSaved,
}: {
  action: (
    prevState: ContactsFormState,
    formData: FormData,
  ) => Promise<ContactsFormState>
  initialValues?: OrganisationInitialValues
  onSaved: (id: string) => void
}) {
  const [state, formAction, pending] = useActionState(action, {})
  useSavedRecord(state.organisationId, onSaved)
  const [organisationName, setOrganisationName] = useState(
    initialValues?.organisationName ?? "",
  )
  const [organisationType, setOrganisationType] = useState(
    initialValues?.organisationType ?? "",
  )
  const [streetAddress, setStreetAddress] = useState(
    initialValues?.streetAddress ?? "",
  )
  const [postalAddress, setPostalAddress] = useState(
    initialValues?.postalAddress ?? "",
  )
  const [phone, setPhone] = useState(initialValues?.phone ?? "")
  const [fax, setFax] = useState(initialValues?.fax ?? "")
  const [faxEmail, setFaxEmail] = useState(initialValues?.faxEmail ?? "")
  const [email, setEmail] = useState(initialValues?.email ?? "")
  const [claimsEmail, setClaimsEmail] = useState(
    initialValues?.claimsEmail ?? "",
  )
  const [secureMessaging, setSecureMessaging] = useState(
    initialValues?.secureMessaging ?? "",
  )
  const [website, setWebsite] = useState(initialValues?.website ?? "")

  return (
    <SaveForm action={formAction} className="space-y-6">
      <SectionCards>
        <SectionCard title="Organisation details">
          <TextField
            id="organisation_name"
            name="organisation_name"
            label="Organisation name"
            required
            value={organisationName}
            onChange={setOrganisationName}
          />
          <TextField
            id="organisation_type"
            name="organisation_type"
            label="Organisation type"
            value={organisationType}
            onChange={setOrganisationType}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="street_address"
              name="street_address"
              label="Street address"
              value={streetAddress}
              onChange={setStreetAddress}
            />
            <TextField
              id="postal_address"
              name="postal_address"
              label="Postal address"
              value={postalAddress}
              onChange={setPostalAddress}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="phone"
              name="phone"
              label="Phone"
              value={phone}
              onChange={setPhone}
            />
            <TextField
              id="fax"
              name="fax"
              label="Fax"
              value={fax}
              onChange={setFax}
            />
          </div>
          <TextField
            id="fax_email"
            name="fax_email"
            label="Fax email"
            type="email"
            value={faxEmail}
            onChange={setFaxEmail}
            placeholder="e.g. fax@organisation.com.au"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="email"
              name="email"
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
            />
            <TextField
              id="claims_email"
              name="claims_email"
              label="Claims email"
              type="email"
              value={claimsEmail}
              onChange={setClaimsEmail}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="secure_messaging"
              name="secure_messaging"
              label="Secure messaging"
              value={secureMessaging}
              onChange={setSecureMessaging}
            />
            <TextField
              id="website"
              name="website"
              label="Website"
              value={website}
              onChange={setWebsite}
            />
          </div>
          
        </SectionCard>
      </SectionCards>

          <RecordFormButtons pending={pending} error={state.error} />
        </SaveForm>
  )
}
