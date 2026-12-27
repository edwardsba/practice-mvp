"use client"

import type { ReactNode } from "react"

import { PanelGroup } from "@/components/client-background/relationship-panel-shared"
import { Button, ButtonRow } from "@/components/shared/buttons"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  RecordCard,
  RecordCardList,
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
        <RecordCardList>
          {links.map((link) => (
            <RecordCard key={link.id} name={link.label} onOpen={link.onOpen} />
          ))}
        </RecordCardList>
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
  error,
}: {
  onEdit: () => void
  extra?: ReactNode
  error?: string | null
}) {
  return (
    <footer className="p-4">
      <ButtonRow
        error={error}
        main={
          <Button kind="main" type="button" onClick={onEdit}>
            Edit
          </Button>
        }
        secondary={extra}
      />
    </footer>
  )
}
