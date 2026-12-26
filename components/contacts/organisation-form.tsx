"use client"

import { useActionState, useEffect, useRef, useState } from "react"

import { ActionError } from "@/components/shared/messages"
import type {
  ContactsFormState,
  SavedOrganisationSummary,
} from "@/lib/actions/contacts"
import { TextField } from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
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

export function OrganisationForm({
  action,
  initialValues,
  cancelHref,
  onSaved,
  onCancel,
  onDirtyChange,
}: {
  action: (
    prevState: ContactsFormState,
    formData: FormData,
  ) => Promise<ContactsFormState>
  initialValues?: OrganisationInitialValues
  cancelHref?: string
  onSaved?: (organisation: SavedOrganisationSummary) => void
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const [state, formAction, pending] = useActionState(action, {})
  const handledSave = useRef<string | null>(null)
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

  useEffect(() => {
    if (!onDirtyChange) return
    const dirty =
      organisationName !== (initialValues?.organisationName ?? "") ||
      organisationType !== (initialValues?.organisationType ?? "") ||
      streetAddress !== (initialValues?.streetAddress ?? "") ||
      postalAddress !== (initialValues?.postalAddress ?? "") ||
      phone !== (initialValues?.phone ?? "") ||
      fax !== (initialValues?.fax ?? "") ||
      faxEmail !== (initialValues?.faxEmail ?? "") ||
      email !== (initialValues?.email ?? "") ||
      claimsEmail !== (initialValues?.claimsEmail ?? "") ||
      secureMessaging !== (initialValues?.secureMessaging ?? "") ||
      website !== (initialValues?.website ?? "")
    onDirtyChange(dirty)
  }, [
    claimsEmail,
    email,
    fax,
    faxEmail,
    initialValues,
    onDirtyChange,
    organisationName,
    organisationType,
    phone,
    postalAddress,
    secureMessaging,
    streetAddress,
    website,
  ])

  useEffect(() => {
    const organisation = state.organisation
    if (!organisation || !onSaved) return
    if (handledSave.current === organisation.organisationId) return
    handledSave.current = organisation.organisationId
    onSaved(organisation)
  }, [onSaved, state.organisation])

  return (
    <form action={formAction} className="space-y-6">
      {onSaved ? <input type="hidden" name="stay_on_page" value="1" /> : null}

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
          {state.error ? (
            <ActionError>{state.error}</ActionError>
          ) : null}
        </SectionCard>
      </SectionCards>

      <ButtonRow
        main={
          <Button kind="main" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        }
        secondary={
          onCancel ? (
            <Button kind="secondary" type="button" onClick={onCancel}>
              Cancel
            </Button>
          ) : cancelHref ? (
            <Button kind="secondary" href={cancelHref}>
              Cancel
            </Button>
          ) : undefined
        }
      />
    </form>
  )
}
