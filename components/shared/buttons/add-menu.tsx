"use client"

import { Button } from "@/components/shared/buttons/button"
import { Menu } from "@/components/shared/menu"
import { addButtonWrapLook } from "@/lib/ui/button-look"

/** The dashed add button, where more than one kind of thing can be added (BT-7). */
export function AddMenu({ choices }: { choices: { label: string; href: string }[] }) {
  return (
    <div className={addButtonWrapLook}>
      <Menu groups={[{ items: choices }]}>
        <Button kind="add">+ Add</Button>
      </Menu>
    </div>
  )
}
