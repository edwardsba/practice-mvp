import type { ReactNode } from "react"

/**
 * Saved answers in the value side of a detail line (DP-5).
 * One answer is plain text. Two or more have a bullet each.
 */
export function AnswerList({ items }: { items: readonly ReactNode[] }) {
  if (items.length === 1) {
    return (
      <span className="text-sm font-medium whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
        {items[0]}
      </span>
    )
  }

  return (
    <ul className="list-disc space-y-1 pl-4 text-sm font-medium">
      {items.map((item, index) => (
        <li key={index} className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
          {item}
        </li>
      ))}
    </ul>
  )
}
