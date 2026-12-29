"use client"

import { useState } from "react"

import { DocumentPreviewView } from "@/components/shared/document/document-preview"
import { RecordList } from "@/components/shared/record-list"
import { FoldingCardFrame } from "@/components/shared/section-card/folding-card"
import { documentHref, type DocumentKind, type DocumentVersion } from "@/lib/documents/kinds"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { emptyList } from "@/lib/ui/message-words"

/**
 * Every other finalised version, folded closed at the bottom of a document's page
 * (DP-11). Nothing here is ever removed. An older agreement has no page of its
 * own, so its PDF opens instead.
 */
export function PreviousVersions({
  page,
  kind,
  clientId,
  versions,
}: {
  page: PageRegistryKey
  kind: DocumentKind
  clientId: string
  versions: DocumentVersion[]
}) {
  const [opened, setOpened] = useState<DocumentVersion | null>(null)
  if (versions.length === 0) return null
  const isAgreement = kind === "agreement"

  return (
    <>
      <FoldingCardFrame
        title={`${isAgreement ? "Previous agreements" : "Previous versions"} (${versions.length})`}
      >
        <RecordList
          page={page}
          empty={emptyList("previous versions", { yet: false })}
          columns={[
            { id: "version", label: "Version", part: "name" },
            { id: "date", label: isAgreement ? "Accepted" : "Finalised", part: "fact", labelled: true },
            { id: "sent", label: "Email", part: "fact" },
            { id: "replaced", label: "Replaced", part: "fact", labelled: true },
          ]}
          items={versions.map((version) => ({
            key: version.id,
            href: isAgreement ? undefined : documentHref(kind, clientId, version.id),
            onOpen: isAgreement ? () => setOpened(version) : undefined,
            cells: {
              version: `Version ${version.versionNumber}`,
              date: version.date,
              sent: version.sent,
              replaced: version.replacedOn,
            },
          }))}
        />
      </FoldingCardFrame>
      {opened ? (
        <DocumentPreviewView
          page={{
            kind,
            id: opened.id,
            status: "replaced",
            versionNumber: opened.versionNumber,
            changes: [],
            replacedOn: opened.replacedOn,
          }}
          onClose={() => setOpened(null)}
        />
      ) : null}
    </>
  )
}
