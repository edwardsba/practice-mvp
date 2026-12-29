"use client"

import { useRef } from "react"
import { Menu } from "lucide-react"

import { Button } from "@/components/shared/buttons/button"
import { useOneLineRow } from "@/components/shared/buttons/one-line-row-context"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { moreActionsLook } from "@/lib/ui/button-look"

/** Another way to do what the main button does, such as "Save and send". */
export type MoreAction = {
  label: string
  action: (formData: FormData) => void
  fields?: Record<string, string>
  pending?: boolean
  pendingWords?: string
}

/**
 * The other ways to save (BT-12). With room they are buttons. On a phone at the
 * foot of a full-size view they are in a menu, whose items press the same buttons.
 */
export function MoreActions({ actions, busy }: { actions: MoreAction[]; busy: boolean }) {
  const oneLine = useOneLineRow()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  return (
    <>
      <div data-button-slot="more" className={oneLine ? moreActionsLook.oneLine : moreActionsLook.stacked}>
        {actions.map(({ label, action, fields, pending, pendingWords }, index) => (
          <form key={label} action={action}>
            {Object.entries(fields ?? {}).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <Button
              ref={(node) => {
                buttons.current[index] = node as HTMLButtonElement | null
              }}
              kind="secondary"
              type="submit"
              pending={pending}
              pendingWords={pendingWords}
            >
              {label}
            </Button>
          </form>
        ))}
      </div>
      {oneLine ? (
        <div className={moreActionsLook.menu}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button kind="secondary" disabled={busy} aria-label="More options">
                <Menu aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-auto min-w-56">
              {actions.map(({ label }, index) => (
                <DropdownMenuItem
                  key={label}
                  className="min-h-11"
                  onSelect={() => buttons.current[index]?.click()}
                >
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </>
  )
}
