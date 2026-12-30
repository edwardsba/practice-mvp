import type { ReportingRequirementStatus } from "@/lib/funding/reporting-status"
import { hasReferralRecorded, type ReferralSource } from "@/lib/funding/referral"

export type ReferralFundingApprovalRow = {
  fundingApprovalId: string
  claimId: string | null
  fundingApprovalTypeId: string | null
  approvalTypeName: string | null
  claimTypeName: string | null
  startDate: string | null
  endDate: string | null
  appointmentsApproved: number | null
  appointmentsAttended: number
  approvalStatus: string
  referrerId: string | null
  referrerTitle: string | null
  referrerFirstName: string | null
  referrerLastName: string | null
  referrerProfessionName: string | null
  referralDate: string | null
  referrerComments: string | null
  referralSource: ReferralSource | string | null
  referrerRelationshipId: string | null
  referrerOther: string | null
  reportingRequirements: Array<{
    appointmentNumber: number
    reportType: string
    status: ReportingRequirementStatus
  }>
  createdAt?: string | Date | null
}

/** True when any approval records a referrer or referral source. */
export function anyReferralRecorded(
  approvals: Array<Pick<ReferralFundingApprovalRow, "referrerId" | "referralSource">>
) {
  return approvals.some((row) => hasReferralRecorded(row))
}
