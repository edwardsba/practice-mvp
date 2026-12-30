"use client"

import { useEffect, useState } from "react"

import { SelectField } from "@/components/shared/fields"
import { getFundingApprovalsForDropdown } from "@/lib/actions/funding"

type FundingApprovalOption = {
  fundingApprovalId: string
  label: string
  isInactive: boolean
  claimTypeId: string | null
}

export function FundingApprovalSelect({
  clientId,
  defaultValue,
  onSelectionChange,
}: {
  clientId: string
  defaultValue?: string | null
  onSelectionChange?: (
    fundingApprovalId: string,
    claimTypeId: string | null
  ) => void
}) {
  const [options, setOptions] = useState<FundingApprovalOption[]>([])
  const [loading, setLoading] = useState(false)
  const [chosen, setChosen] = useState(defaultValue ?? "")
  // An approval chosen for one client is let go once another client's have loaded.
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const selectedValue =
    loadedFor !== clientId || options.some((option) => option.fundingApprovalId === chosen) ? chosen : ""

  useEffect(() => {
    if (!clientId) {
      setOptions([])
      return
    }

    let cancelled = false
    setLoading(true)

    getFundingApprovalsForDropdown(clientId)
      .then((results) => {
        if (!cancelled) {
          setOptions(results)
          setLoadedFor(clientId)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [clientId])

  useEffect(() => {
    if (!onSelectionChange) return

    if (!selectedValue) {
      onSelectionChange("", null)
      return
    }

    const selected = options.find(
      (option) => option.fundingApprovalId === selectedValue
    )
    onSelectionChange(selectedValue, selected?.claimTypeId ?? null)
  }, [selectedValue, options, onSelectionChange])

  if (!clientId) {
    return (
      <p className="text-sm text-muted-foreground">
        Select a client to choose a funding approval.
      </p>
    )
  }

  return (
    <div className="min-w-0">
      <SelectField
        id="funding_approval_id"
        label="Funding approval"
        name="funding_approval_id"
        value={selectedValue}
        onChange={setChosen}
        disabled={loading}
      >
        <option value="">No funding approval (private)</option>
        {options.map((option) => (
          <option
            key={option.fundingApprovalId}
            value={option.fundingApprovalId}
            className={option.isInactive ? "text-muted-foreground" : undefined}
          >
            {option.label}
            {option.isInactive ? " (inactive)" : ""}
          </option>
        ))}
      </SelectField>
    </div>
  )
}