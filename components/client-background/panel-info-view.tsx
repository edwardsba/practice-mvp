"use client"

import type { ReactNode } from "react"

import { PanelGroup } from "@/components/client-background/relationship-panel-shared"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  RecordCard,
} from "@/components/shared/details"
import { type InfoGroup } from "@/lib/client-background/panel-info"

/** Shared info-page field rows (DP-1). Empty values use EmptyValue. */
export function PanelInfoFields({ groups }: { groups: InfoGroup[] }) {
  return (
    <div>
      {groups.map((group, index) => (
        <PanelGroup key={group.id} title={group.title} index={index}>
          <DetailList>
            {group.fields.map((row) => (
              <DetailLine
                key={row.label}
                label={row.label}
                value={row.empty ? <EmptyValue /> : row.value}
              />
            ))}
          </DetailList>
        </PanelGroup>
      ))}
    </div>
  )
}

export type ConnectedLink = {
  id: string
  label: string
  onOpen: () => void
}

/** Last Connected group — tappable links to related items. */
export function PanelConnectedGroup({
  index,
  links,
  empty,
}: {
  index: number
  links: ConnectedLink[]
  empty?: string
}) {
  return (
    <PanelGroup
      title="Connected"
      index={index}
      empty={links.length === 0 && empty ? empty : undefined}
    >
      {links.length > 0 ? (
        <ul className="space-y-2">
          {links.map((link) => (
            <li key={link.id}>
              <RecordCard name={link.label} onOpen={link.onOpen} />
            </li>
          ))}
        </ul>
      ) : empty ? null : (
        <EmptyValue list />
      )}
    </PanelGroup>
  )
}

/** Info-page footer: Edit only (primary). */
export function SidePanelInfoFooter({
  onEdit,
  extra,
}: {
  onEdit: () => void
  extra?: ReactNode
}) {
  return (
    <footer className="flex flex-wrap items-center justify-end gap-2 p-4">
      {extra}
      <button
        type="button"
        className="inline-flex min-h-10 items-center rounded-md bg-primary px-3 text-sm text-primary-foreground"
        onClick={onEdit}
      >
        Edit
      </button>
    </footer>
  )
}
