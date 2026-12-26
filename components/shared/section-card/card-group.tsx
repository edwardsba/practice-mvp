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
    <div className="border-t border-border pt-4 first:border-t-0 first:pt-0 [&+&]:mt-4">
      {title != null && title !== "" || action ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title != null && title !== "" ? (
            <h3 className="text-sm font-semibold">{title}</h3>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      {children}
    </div>
  )
}
