import { RecordCard, RecordCardList } from "@/components/shared/details"
import { SectionCard } from "@/components/shared/section-card"
import { SendOrOpenHere, type OutstandingSend } from "@/components/onboarding/send-or-open-here"
import { StatusBadge } from "@/components/ui/status-badge"
import { newApprovalHref } from "@/lib/funding/add-funding"
import type { Onboarding, OnboardingStepId } from "@/lib/onboarding/steps"
import { ONBOARDING_STATUS_CONFIG } from "@/lib/status"

/** What is still to come from a new client (CP-13). It goes once everything is done. */
export function OnboardingCard({
  clientId,
  onboarding,
  outstanding,
  intakeResultId,
}: {
  clientId: string
  onboarding: Onboarding
  outstanding: OutstandingSend
  intakeResultId: string | null
}) {
  const page = `/clients/${clientId}`
  const opens: Partial<Record<OnboardingStepId, string>> = {
    intake: intakeResultId ? `${page}/results/${intakeResultId}` : undefined,
    referral: onboarding.referralClaimId
      ? newApprovalHref({ page, clientId, claimId: onboarding.referralClaimId, kind: "approval" })
      : undefined,
  }
  return (
    <SectionCard title="Onboarding">
      <RecordCardList>
        {onboarding.steps.map((step) => (
          <RecordCard
            key={step.id}
            name={step.name}
            facts={[step.detail]}
            status={<StatusBadge status={step.status} statusMap={ONBOARDING_STATUS_CONFIG} />}
            href={opens[step.id]}
          />
        ))}
      </RecordCardList>
      {onboarding.codes.length > 0 ? <SendOrOpenHere clientId={clientId} outstanding={outstanding} /> : null}
    </SectionCard>
  )
}
