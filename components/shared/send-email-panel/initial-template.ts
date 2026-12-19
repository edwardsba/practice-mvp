export type CommunicationTemplateOption = {
  emailTemplateId: string
  name: string
  templateKey: string | null
}

/**
 * Communication template chosen when the panel opens.
 * `initialTemplateKey` wins when a matching option exists (IN.4b).
 */
export function pickInitialCommunicationTemplate(
  options: CommunicationTemplateOption[],
  initialTemplateKey?: string | null
): CommunicationTemplateOption | undefined {
  if (initialTemplateKey) {
    const match = options.find(
      (option) => option.templateKey === initialTemplateKey
    )
    if (match) return match
  }
  return (
    options.find((option) => option.templateKey === "send_assessment") ??
    options[0]
  )
}
