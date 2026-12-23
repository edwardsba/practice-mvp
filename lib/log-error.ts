/**
 * One way to log a failure (PV-2). Writes what failed, the error name, and a
 * short plain code. Never writes a message, a query or a value.
 */

const SHORT_CODE = /^[A-Za-z0-9_.:-]{1,64}$/

function shortCode(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const text = String(value)
    return SHORT_CODE.test(text) ? text : null
  }
  if (typeof value !== "string") return null
  return SHORT_CODE.test(value) ? value : null
}

function readName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error && typeof error.name === "string" && error.name) {
    return error.name
  }
  return "unknown"
}

function readCode(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("code" in error)) return null
  return shortCode(error.code)
}

function readCause(error: unknown): unknown {
  if (!error || typeof error !== "object" || !("cause" in error)) return undefined
  return error.cause
}

/** Log a failure without its message, query or values. */
export function logError(what: string, error: unknown): void {
  const parts = [what, readName(error)]
  const code = readCode(error)
  if (code) parts.push(code)
  const causeCode = readCode(readCause(error))
  if (causeCode) parts.push(causeCode)
  console.error(...parts)
}

/** A warning with no error. The text must hold no client answers. */
export function logWarning(what: string): void {
  console.warn(what)
}
