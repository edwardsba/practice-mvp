import { cookies } from "next/headers"

import { ClientAssessmentForm } from "@/app/q/client-assessment-form"
import { InvalidLink } from "@/app/q/invalid-link"
import { ClientQuestionnaireForm } from "@/components/assessments/form/client-questionnaire-form"
import { CLIENT_LINK_SESSION_COOKIE } from "@/lib/assessments/client-link-session"
import {
  accessLinkIsExpired,
  loadAccessLinkForSession,
  loadLiveClientLinkSession,
  recordInvalidClientLink,
  resolveCurrentClientLinkStep,
} from "@/lib/assessments/client-link-session-store"
import { clientAssessmentRouteForTemplate } from "@/lib/assessments/client-questionnaire-route"
import { loadClientFormForToken } from "@/lib/assessments/load-client-form"
import { loadClientQuestionnaireForToken } from "@/lib/assessments/load-client-questionnaire"
import { loadAssessmentCodeForToken } from "@/lib/assessments/load-questionnaire"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"

export const dynamic = "force-dynamic"

export default async function ClientLinkPage() {
  const jar = await cookies()
  const rawSession = jar.get(CLIENT_LINK_SESSION_COOKIE)?.value
  const session = await loadLiveClientLinkSession(rawSession)
  if (!session) {
    return <InvalidLink />
  }

  const stepId = await resolveCurrentClientLinkStep(session.entryAccessLinkId)
  if (!stepId) {
    const entry = await loadAccessLinkForSession(
      session.entryAccessLinkId,
      session.practiceId,
      session.clientId
    )
    if (entry) {
      await recordInvalidClientLink(entry, "used")
    }
    return <InvalidLink />
  }

  const step = await loadAccessLinkForSession(
    stepId,
    session.practiceId,
    session.clientId
  )
  if (!step) {
    return <InvalidLink />
  }
  if (accessLinkIsExpired(step.expiresAt)) {
    await recordInvalidClientLink(step, "expired")
    return <InvalidLink />
  }
  if (step.accessStatus !== "active") {
    await recordInvalidClientLink(step, "used")
    return <InvalidLink />
  }

  const scope = {
    practiceId: session.practiceId,
    clientId: session.clientId,
  }

  const codeResult = await loadAssessmentCodeForToken(stepId, scope)
  if (!codeResult.ok) {
    return <InvalidLink />
  }

  const definition = await loadFormDefinitionByCode(codeResult.assessmentCode)
  if (!definition) {
    return <InvalidLink />
  }

  const route = clientAssessmentRouteForTemplate(definition.template)

  if (route === "questionnaire") {
    const loaded = await loadClientQuestionnaireForToken(stepId, scope)
    if (!loaded.ok) {
      return <InvalidLink />
    }
    return (
      <ClientQuestionnaireForm
        key={stepId}
        stepId={stepId}
        data={loaded.data}
      />
    )
  }

  if (route === "client_form") {
    const shared = await loadClientFormForToken(stepId, scope)
    if (!shared.ok) {
      return <InvalidLink />
    }
    return (
      <ClientAssessmentForm
        key={shared.data.instanceId}
        stepId={stepId}
        {...shared.data}
      />
    )
  }

  return <InvalidLink />
}
