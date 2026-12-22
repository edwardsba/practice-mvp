import { Children, type ReactNode } from "react"

/**
 * A group of record cards (DP-6): 8 px between cards, as a real list.
 * No dividing lines and no extra space above or below.
 */
export function RecordCardList({ children }: { children: ReactNode }) {
  return (
    <ul className="space-y-2">
      {Children.map(children, (child) => (
        <li>{child}</li>
      ))}
    </ul>
  )
}
