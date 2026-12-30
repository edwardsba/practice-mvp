"use client"

import Link from "next/link"

import { Button } from "@/components/shared/buttons/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { addButtonWrapLook } from "@/lib/ui/button-look"

/** The dashed add button, where more than one kind of thing can be added (BT-7). */
export function AddMenu({ choices }: { choices: { label: string; href: string }[] }) {
  return (
    <div className={addButtonWrapLook}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button kind="add">+ Add</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-56">
          {choices.map(({ label, href }) => (
            <DropdownMenuItem key={label} asChild className="min-h-11">
              <Link href={href}>{label}</Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
