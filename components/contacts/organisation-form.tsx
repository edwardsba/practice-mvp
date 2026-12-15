"use client"

import Link from "next/link"
import { useActionState, useEffect, useRef, useState } from "react"

import type {
  ContactsFormState,
  SavedOrganisationSummary,
} from "@/lib/actions/contacts"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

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
  submitLabel,
  cancelHref,
  onSaved,
  onCancel,
  onDirtyChange,
}: {
  action: (
    prevState: ContactsFormState,
    formData: FormData
  ) => Promise<ContactsFormState>
  initialValues?: OrganisationInitialValues
  submitLabel: string
  cancelHref?: string
  onSaved?: (organisation: SavedOrganisationSummary) => void
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const [state, formAction, pending] = useActionState(action, {})
  const handledSave = useRef<string | null>(null)
  const [organisationName, setOrganisationName] = useState(
    initialValues?.organisationName ?? ""
  )
  const [organisationType, setOrganisationType] = useState(
    initialValues?.organisationType ?? ""
  )
  const [streetAddress, setStreetAddress] = useState(
    initialValues?.streetAddress ?? ""
  )
  const [postalAddress, setPostalAddress] = useState(
    initialValues?.postalAddress ?? ""
  )
  const [phone, setPhone] = useState(initialValues?.phone ?? "")
  const [fax, setFax] = useState(initialValues?.fax ?? "")
  const [faxEmail, setFaxEmail] = useState(initialValues?.faxEmail ?? "")
  const [email, setEmail] = useState(initialValues?.email ?? "")
  const [claimsEmail, setClaimsEmail] = useState(
    initialValues?.claimsEmail ?? ""
  )
  const [secureMessaging, setSecureMessaging] = useState(
    initialValues?.secureMessaging ?? ""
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

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Organisation details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="organisation_name">Organisation name</Label>
            <Input
              id="organisation_name"
              name="organisation_name"
              required
              value={organisationName}
              onChange={(event) => setOrganisationName(event.target.value)}
              className="min-h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="organisation_type">Organisation type</Label>
            <Input
              id="organisation_type"
              name="organisation_type"
              value={organisationType}
              onChange={(event) => setOrganisationType(event.target.value)}
              className="min-h-11"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="street_address">Street address</Label>
              <Input
                id="street_address"
                name="street_address"
                value={streetAddress}
                onChange={(event) => setStreetAddress(event.target.value)}
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="postal_address">Postal address</Label>
              <Input
                id="postal_address"
                name="postal_address"
                value={postalAddress}
                onChange={(event) => setPostalAddress(event.target.value)}
                className="min-h-11"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                name="phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fax">Fax</Label>
              <Input
                id="fax"
                name="fax"
                value={fax}
                onChange={(event) => setFax(event.target.value)}
                className="min-h-11"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="fax_email">Fax email</Label>
            <Input
              id="fax_email"
              name="fax_email"
              type="email"
              value={faxEmail}
              onChange={(event) => setFaxEmail(event.target.value)}
              placeholder="e.g. fax@organisation.com.au"
              className="min-h-11"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="claims_email">Claims email</Label>
              <Input
                id="claims_email"
                name="claims_email"
                type="email"
                value={claimsEmail}
                onChange={(event) => setClaimsEmail(event.target.value)}
                className="min-h-11"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="secure_messaging">Secure messaging</Label>
              <Input
                id="secure_messaging"
                name="secure_messaging"
                value={secureMessaging}
                onChange={(event) => setSecureMessaging(event.target.value)}
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                name="website"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                className="min-h-11"
              />
            </div>
          </div>
          {state.error ? (
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending} className="min-h-11">
          {pending ? "Saving…" : submitLabel}
        </Button>
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onCancel}
          >
            Cancel
          </Button>
        ) : cancelHref ? (
          <Button type="button" variant="outline" className="min-h-11" asChild>
            <Link href={cancelHref}>Cancel</Link>
          </Button>
        ) : null}
      </div>
    </form>
  )
}
