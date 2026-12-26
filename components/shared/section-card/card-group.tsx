import type { ReactNode } from "react"

/**
 * A group inside a section card (PG-4). Optional small heading, then the
 * content, with a thin line between one group and the next.
 * No outline, no fill and no rounded corners.
 */
export function CardGroup({
  title,
  action,
  children,
}: {
  title?: ReactNode
  action?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="min-w-0 space-y-4 border-t border-border pt-4 break-words [overflow-wrap:anywhere] first:border-t-0 first:pt-0">
      {(title != null && title !== "") || action ? (
        <div className="flex min-w-0 items-center justify-between gap-3">
          {title != null && title !== "" ? (
            <h3 className="min-w-0 flex-1 text-sm font-semibold break-words [overflow-wrap:anywhere]">
              {title}
            </h3>
          ) : (
            <span className="min-w-0" />
          )}
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  )
}
