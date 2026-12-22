import type { ReactNode } from "react"

/** Several saved answers, one bullet each, in the value side of a detail line (DP-5). */
export function AnswerList({ items }: { items: readonly ReactNode[] }) {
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
