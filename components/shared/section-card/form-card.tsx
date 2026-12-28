import type { ComponentProps } from "react"

import {
  fieldErrorBorderLook,
  questionErrorOutlineLook,
} from "@/lib/ui/message-look"
import { panelLookClass } from "@/lib/ui/panel-look"
import { cn } from "@/lib/utils"

/**
 * A card on an assessment or client form: a question, a section, or one entry
 * in a list (AT-7, CP-7, CP-9). The same look as every other panel (PG-4).
 * The form sets the space between its own parts and nothing else.
 */
export function FormCard({
  as: Tag = "div",
  spacing = "entry",
  problem,
  flat,
  children,
  ...rest
}: Omit<ComponentProps<"div">, "className" | "style"> & {
  as?: "div" | "section"
  /** A question or an entry is close-set. A section holding questions has more room. */
  spacing?: "entry" | "section"
  /** An answer is missing or wrong. A question also gets the thicker line (AT-12). */
  problem?: "entry" | "question" | false
  /**
   * A lone question that needs no panel. It is still a FormCard, so answering
   * can turn it into a panel without rebuilding the question being answered.
   */
  flat?: boolean
}) {
  return (
    <Tag
      className={cn(
        !flat && panelLookClass,
        spacing === "section" ? "scroll-mt-20 space-y-5" : "space-y-3",
        problem === "entry" && fieldErrorBorderLook,
        problem === "question" && questionErrorOutlineLook
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
