import type { ReactNode } from "react"

function hasStatus(status: ReactNode): boolean {
  return status != null && status !== false && status !== ""
}

/**
 * A name and the status chip of the thing it names (LS-6, DP-6, PG-1, CL-7).
 * The chip sits at the right, level with the first line of the name.
 * A long name wraps beside it. With no status, there is no chip and no gap.
 */
export function NameWithStatus({
  name,
  status,
}: {
  name: ReactNode
  status?: ReactNode
}) {
  const chip = hasStatus(status) ? status : null
  return (
    <span className="flex min-w-0 items-start gap-2" data-name-with-status="">
      <span
        className="min-w-0 flex-1 break-words [overflow-wrap:break-word]"
        data-name-with-status-name=""
      >
        {name}
      </span>
      {chip ? (
        <span className="shrink-0" data-name-with-status-chip="">
          {chip}
        </span>
      ) : null}
    </span>
  )
}
