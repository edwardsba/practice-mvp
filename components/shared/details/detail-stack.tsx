import type { ReactNode } from "react"

/**
 * Groups inside one card (DP-6): 16 px between them. No other look.
 */
export function DetailStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>
}
