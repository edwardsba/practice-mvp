"use client"

import { useMemo, useState } from "react"

import { RecordList } from "@/components/shared/record-list"
import { SearchField } from "@/components/shared/fields"
import { StatusBadge } from "@/components/ui/status-badge"
import { CLIENT_STATUS_CONFIG } from "@/lib/status"
import { formatAppointmentDate, formatAppointmentTime } from "@/lib/appointments/format"
import { formatClientDisplayName } from "@/lib/clients/display-name"
import { formatAustralianPhone } from "@/lib/format/phone"

export type ClientRow = {
  clientId: string
  firstName: string
  preferredName: string | null
  lastName: string
  email: string | null
  phone: string | null
  dateOfBirth: string | null
  clientStatus: string
  nextAppointmentDate: string | null
  nextAppointmentTime: string | null
}

function formatDate(value: string | null) {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

const COLUMNS = [
  { id: "first", label: "First name", part: "name" as const },
  { id: "last", label: "Last name", part: "name" as const },
  { id: "status", label: "Status", part: "status" as const },
  { id: "next", label: "Next appointment", part: "fact" as const, labelled: true },
  { id: "time", label: "Time", part: "hidden" as const },
  { id: "email", label: "Email", part: "hidden" as const },
  { id: "phone", label: "Phone", part: "hidden" as const },
  { id: "dob", label: "Date of birth", part: "hidden" as const },
]

export function ClientsTable({ clients }: { clients: ClientRow[] }) {
  const [query, setQuery] = useState("")

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return clients

    return clients.filter((client) => {
      const fullName = formatClientDisplayName(
        client.firstName,
        client.preferredName,
        client.lastName
      ).toLowerCase()
      return fullName.includes(normalized)
    })
  }, [clients, query])

  return (
    <div className="space-y-4">
      <div className="max-w-sm">
        <SearchField
          id="clients_search"
          label="Search clients by name"
          hideLabel
          placeholder="Search by name…"
          value={query}
          onChange={setQuery}
        />
      </div>
      <RecordList
        page="/clients"
        empty={
          clients.length === 0
            ? "No clients yet. Add your first client to get started."
            : "No clients match your search."
        }
        columns={COLUMNS}
        items={filtered.map((client) => ({
          key: client.clientId,
          href: `/clients/${client.clientId}`,
          cells: {
            first: client.firstName,
            last: client.lastName,
            status: (
              <StatusBadge status={client.clientStatus} statusMap={CLIENT_STATUS_CONFIG} />
            ),
            next: client.nextAppointmentDate
              ? formatAppointmentDate(client.nextAppointmentDate)
              : "—",
            time: client.nextAppointmentDate
              ? formatAppointmentTime(client.nextAppointmentTime)
              : "—",
            email: client.email ?? "—",
            phone: client.phone?.trim() ? formatAustralianPhone(client.phone) : "—",
            dob: formatDate(client.dateOfBirth),
          },
        }))}
      />
    </div>
  )
}
