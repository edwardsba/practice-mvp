/**
 * Red line above the primary Submit button (AT-24, AT-26).
 */

export function SubmitErrorLine({ message }: { message?: string | null }) {
  const text = message?.trim()
  if (!text) return null
  return (
    <p className="text-sm text-destructive" role="alert">
      {text}
    </p>
  )
}
