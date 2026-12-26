import { emptyLineLook } from "@/lib/ui/message-look"

/**
 * Kind 6. One grey line. RecordList and DetailList draw it.
 * Not announced.
 */
export function EmptyLine({ children }: { children: string }) {
  const text = children.trim()
  if (!text) return null
  return <p className={emptyLineLook}>{text}</p>
}
