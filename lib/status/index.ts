export type BadgeVariant =
  | "default"
  | "secondary"
  | "outline"
  | "success"
  | "warning"
  | "destructive"
  | "muted"

export type StatusConfig = {
  label: string
  variant: BadgeVariant
}

export const APPOINTMENT_STATUS_CONFIG: Record<string, StatusConfig> = {
  scheduled: { label: "Scheduled", variant: "warning" },
  confirmed: { label: "Confirmed", variant: "warning" },
  completed: { label: "Attended", variant: "success" },
  no_show: { label: "No-show", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "muted" },
}

export const APPOINTMENT_STATUS_TRANSITIONS: Record<string, string[]> = {
  scheduled:  ["confirmed", "completed", "no_show", "cancelled"],
  confirmed:  ["scheduled", "completed", "no_show", "cancelled"],
  completed:  ["scheduled", "confirmed", "no_show", "cancelled"],
  no_show:    ["scheduled", "confirmed", "completed", "cancelled"],
  cancelled:  ["scheduled", "confirmed", "completed", "no_show"],
}

export const FUNDING_APPROVAL_STATUS_CONFIG: Record<string, StatusConfig> = {
  active: { label: "Active", variant: "success" },
  expired: { label: "Expired", variant: "destructive" },
  exhausted: { label: "Exhausted", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "muted" },
}

export const SESSION_NOTE_STATUS_CONFIG: Record<string, StatusConfig> = {
  draft: { label: "Draft", variant: "warning" },
  finalised: { label: "Finalised", variant: "success" },
}

export const REPORT_STATUS_CONFIG: Record<string, StatusConfig> = {
  draft: { label: "Draft", variant: "warning" },
  finalised: { label: "Finalised", variant: "success" },
}

export const CLIENT_STATUS_CONFIG: Record<string, StatusConfig> = {
  active: { label: "Active", variant: "success" },
  on_hold: { label: "On hold", variant: "warning" },
  discharged: { label: "Discharged", variant: "muted" },
  inactive: { label: "Inactive", variant: "destructive" },
}

export const CLIENT_STATUS_TRANSITIONS: Record<string, string[]> = {
  active: ["on_hold", "discharged", "inactive"],
  on_hold: ["active", "discharged", "inactive"],
  discharged: ["active"],
  inactive: ["active"],
}

export const ATTENDANCE_RISK_CONFIG: Record<string, StatusConfig> = {
  low: { label: "Reliable", variant: "success" },
  moderate: { label: "Some risk", variant: "warning" },
  high: { label: "High risk", variant: "destructive" },
  insufficient: { label: "New client", variant: "muted" },
}

export const PSQ_STATUS_CONFIG: Record<string, StatusConfig> = {
  sent: { label: "Sent", variant: "warning" },
  completed: { label: "Completed", variant: "success" },
}

export const ASQ_STATUS_CONFIG: Record<string, StatusConfig> = {
  completed: { label: "Completed", variant: "success" },
}

export const AGREEMENT_STATUS_CONFIG: Record<string, StatusConfig> = {
  needed: { label: "Agreement needed", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" },
}

/** Active is green. Inactive is grey. Used for types, fees, templates and definitions. */
export const ACTIVE_STATUS_CONFIG: Record<string, StatusConfig> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "muted" },
}

export const COMMUNICATION_STATUS_CONFIG: Record<string, StatusConfig> = {
  sent: { label: "Sent", variant: "success" },
  failed: { label: "Failed", variant: "destructive" },
}

export const TREATMENT_PLAN_STATUS_CONFIG: Record<string, StatusConfig> = {
  active: { label: "Active", variant: "success" },
  superseded: { label: "Superseded", variant: "muted" },
}

export const CRISIS_PLAN_STATUS_CONFIG: Record<string, StatusConfig> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "muted" },
}

export function getStatusConfig(
  map: Record<string, StatusConfig>,
  status: string
): StatusConfig {
  return map[status] ?? { label: status, variant: "outline" }
}
