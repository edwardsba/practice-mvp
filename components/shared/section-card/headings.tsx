import type { ReactNode } from "react"

import { cn } from "@/lib/utils"
import { titleShown, type Title } from "@/lib/ui/title-words"

/** TX-7: over a group of cards, a list, or a group of details in a panel: small grey capitals. */
export function GroupHeading({ children }: { children: ReactNode | Title }) {
  return (
    <h2 className="min-w-0 text-xs font-semibold tracking-wide break-words text-muted-foreground uppercase">{titleShown(children) as ReactNode}</h2>
  )
}

/** TX-7: inside a card or a form, over some of what it holds. `CardGroup` draws it for its title. */
export function SubHeading({ children, fill }: { children: ReactNode | Title; fill?: boolean }) {
  return <h3 className={cn("min-w-0 text-sm font-semibold break-words", fill && "flex-1")}>{titleShown(children) as ReactNode}</h3>
}
