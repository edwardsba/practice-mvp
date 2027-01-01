export const COMMUNICATION_FILTERS = [
  { value: "all", label: "All" },
  { value: "sent", label: "Sent" },
  { value: "received", label: "Received" },
] as const

export type CommunicationFilter = (typeof COMMUNICATION_FILTERS)[number]["value"]
