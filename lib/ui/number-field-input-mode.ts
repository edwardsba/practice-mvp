/** HTML default step is 1 (integers). Decimals when step is fractional or "any". */
export function numberFieldInputMode(
  step: number | string | undefined
): "decimal" | "numeric" {
  if (step === "any") return "decimal"
  if (step === undefined || step === "") return "numeric"
  const n = typeof step === "number" ? step : Number(step)
  if (!Number.isFinite(n)) return "numeric"
  return Math.abs(n % 1) > 0 ? "decimal" : "numeric"
}
