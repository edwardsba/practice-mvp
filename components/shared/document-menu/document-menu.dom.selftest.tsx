/**
 * Taps the real ☰ button in a card's corner (GU-10).
 */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { MenuTriggerButton } from "@/components/shared/document-menu"
import { SectionCard } from "@/components/shared/section-card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

async function main() {
  const close = await show(
    <SectionCard
      title="Summary"
      corner={
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <MenuTriggerButton label="Client menu" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Send email</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    >
      Body
    </SectionCard>,
  )
  await tap(find("button", "Client menu"))
  assert.ok(find("menuitem", "Send email"))
  await close()

  console.log("document-menu.dom.selftest.tsx: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  },
)
