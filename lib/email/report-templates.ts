import { resolveTemplate } from "@/lib/email/templates"

export const DEFAULT_REPORT_SUBJECT =
  "{report_title} — {client_name} from {practice_name}"

export const DEFAULT_REPORT_MESSAGE = `Dear {recipient_name},

Please find the attached {report_title_lower} for {client_name}.

Kind regards,
{practitioner_name}
{practice_name}`

export type ReportEmailVariables = {
  recipient_name: string
  client_name: string
  report_title: string
  report_title_lower: string
  practice_name: string
  practitioner_name: string
}

export function getDefaultReportEmailDraft(variables: ReportEmailVariables) {
  return {
    subject: resolveTemplate(DEFAULT_REPORT_SUBJECT, variables),
    message: resolveTemplate(DEFAULT_REPORT_MESSAGE, variables),
  }
}
