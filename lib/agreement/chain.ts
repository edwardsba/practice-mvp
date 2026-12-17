/**
 * Place AGREEMENT in a multi-step send chain relative to INTAKE.
 * Pure — no database.
 */
export function withAgreementStep(
  codes: string[],
  needsAgreement: boolean
): string[] {
  const hasIntake = codes.some((code) => code.toUpperCase() === "INTAKE")
  const hasAgreement = codes.some((code) => code.toUpperCase() === "AGREEMENT")
  const withoutAgreement = codes.filter(
    (code) => code.toUpperCase() !== "AGREEMENT"
  )

  if (hasIntake) {
    if (needsAgreement || hasAgreement) {
      const result: string[] = []
      let inserted = false
      for (const code of withoutAgreement) {
        result.push(code)
        if (code.toUpperCase() === "INTAKE" && !inserted) {
          result.push("AGREEMENT")
          inserted = true
        }
      }
      if (!inserted) result.push("AGREEMENT")
      return result
    }
    return withoutAgreement
  }

  if (hasAgreement) {
    // AGREEMENT alone or with other codes (no Intake): keep it last.
    return [...withoutAgreement, "AGREEMENT"]
  }

  return codes
}
