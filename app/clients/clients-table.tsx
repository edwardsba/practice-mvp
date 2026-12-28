"use client"

import { useMemo, useState } from "react"

import { RecordList } from "@/components/shared/record-list"
import { SearchField } from "@/components/shared/fields"
import { CLIENT_STATUS_CONFIG } from "@/lib/status"
import { clientFirstNameOnScreen, clientNameMatchesSearch } from "@/lib/clients/client-name"
import { emptyList } from "@/lib/ui/message-words"
import { formatAustralianPhone } from "@/lib/format/phone"
import { formatDateWithWeekday, formatTime, formatDate } from "@/lib/dates/format"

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
    return clients.filter((client) => clientNameMatchesSearch(client, query))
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
            ? emptyList("clients")
            : emptyList("clients match your search", { yet: false })
        }
        columns={COLUMNS}
        items={filtered.map((client) => ({
          key: client.clientId,
          href: `/clients/${client.clientId}`,
          cells: {
            first: clientFirstNameOnScreen(client),
            last: client.lastName,
            status: { status: client.clientStatus, statusMap: CLIENT_STATUS_CONFIG },
            next: client.nextAppointmentDate
              ? formatDateWithWeekday(client.nextAppointmentDate)
              : "—",
            time: client.nextAppointmentDate
              ? formatTime(client.nextAppointmentTime) || "—"
              : "—",
            email: client.email ?? "—",
            phone: client.phone?.trim() ? formatAustralianPhone(client.phone) : "—",
            dob: formatDate(client.dateOfBirth) || "—",
          },
        }))}
      />
    </div>
  )
}
