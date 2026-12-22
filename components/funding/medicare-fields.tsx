"use client"

import { useState } from "react"

import { TextField } from "@/components/shared/fields"
import { MonthYearField } from "@/components/shared/date-fields"

export function MedicareFields({
  medicareCardNumber,
  medicareIrn,
  medicareExpiry,
}: {
  medicareCardNumber?: string | null
  medicareIrn?: string | null
  medicareExpiry?: string | null
}) {
  const [expiry, setExpiry] = useState(medicareExpiry?.trim() ?? "")

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <TextField
          id="medicare_card_number"
          label="Medicare card no."
          name="medicare_card_number"
          inputMode="numeric"
          maxLength={10}
          placeholder="10 digits"
          defaultValue={medicareCardNumber ?? ""}
        />
        <TextField
          id="medicare_irn"
          label="IRN"
          name="medicare_irn"
          maxLength={2}
          placeholder="1"
          defaultValue={medicareIrn ?? ""}
          className="sm:w-24"
        />
      </div>
      <MonthYearField
        id="medicare_expiry"
        label="Card expiry"
        name="medicare_expiry"
        value={expiry}
        onChange={setExpiry}
      />
    </div>
  )
}