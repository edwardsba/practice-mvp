"use client"

import { useState } from "react"

import { MonthYearField } from "@/components/shared/date-fields"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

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
        <div className="min-w-0 space-y-2">
          <Label htmlFor="medicare_card_number">Medicare card no.</Label>
          <Input
            id="medicare_card_number"
            name="medicare_card_number"
            inputMode="numeric"
            maxLength={10}
            placeholder="10 digits"
            defaultValue={medicareCardNumber ?? ""}
          />
        </div>
        <div className="min-w-0 space-y-2 sm:w-24">
          <Label htmlFor="medicare_irn">IRN</Label>
          <Input
            id="medicare_irn"
            name="medicare_irn"
            maxLength={2}
            placeholder="1"
            defaultValue={medicareIrn ?? ""}
          />
        </div>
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
