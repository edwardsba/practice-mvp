import { ClientAssessmentForm } from "@/app/q/[token]/client-assessment-form"
import { InvalidLink } from "@/app/q/[token]/invalid-link"
import { ClientQuestionnaireForm } from "@/components/assessments/form/client-questionnaire-form"
import { clientAssessmentRouteForTemplate } from "@/lib/assessments/client-questionnaire-route"
import { loadClientFormForToken } from "@/lib/assessments/load-client-form"
import { loadClientQuestionnaireForToken } from "@/lib/assessments/load-client-questionnaire"
import { loadAssessmentCodeForToken } from "@/lib/assessments/load-questionnaire"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"
import { loadBatteryNavContext } from "@/lib/assessments/battery-nav"

export default async function AssessmentQuestionnairePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ battery?: string }>
}) {
  const { token } = await params
  const { battery: batteryNextToken } = await searchParams

  if (!token?.trim()) {
    return <InvalidLink />
  }

  const trimmedBattery = batteryNextToken?.trim() || undefined
  const batteryNav = await loadBatteryNavContext(token, trimmedBattery)
  const allowSubmitted = batteryNav.isBatteryStep

  const codeResult = await loadAssessmentCodeForToken(token, {
    allowSubmitted,
  })
  if (!codeResult.ok) {
    return <InvalidLink />
  }

  const definition = await loadFormDefinitionByCode(codeResult.assessmentCode)
  if (!definition) {
    return <InvalidLink />
  }

  const route = clientAssessmentRouteForTemplate(definition.template)

  if (route === "questionnaire") {
    const loaded = await loadClientQuestionnaireForToken(token, {
      batteryNextToken: trimmedBattery,
    })
    if (!loaded.ok) {
      return <InvalidLink />
    }
    return <ClientQuestionnaireForm token={token} data={loaded.data} />
  }

  if (route === "client_form") {
    const shared = await loadClientFormForToken(token, { allowSubmitted })
    if (!shared.ok) {
      return <InvalidLink />
    }
    return <ClientAssessmentForm token={token} {...shared.data} />
  }

  return <InvalidLink />
}
