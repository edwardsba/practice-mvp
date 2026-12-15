"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { useRouter } from "next/navigation"

import { SidePanel } from "@/components/shared/side-panel"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"
import {
  dismissIntakeLinkAction,
  linkIntakeItemAction,
  loadIntakeLinkStateAction,
  searchIntakeLinkCandidatesAction,
  undoIntakeLinkAction,
  type IntakeLinkCandidate,
} from "@/lib/actions/intake-link"
import type { IntakeLinkItem } from "@/lib/client-background/intake-link-items"
import {
  clientEntryActionButtonClass,
  statusColours,
} from "@/lib/ui/status-colours"

export function IntakeLinkLines({
  clientId,
  section,
  initialItems,
  onCounts,
}: {
  clientId: string
  section: 2 | 4
  initialItems: IntakeLinkItem[]
  onCounts?: (counts: { section2: number; section4: number }) => void
}) {
  const router = useRouter()
  const [items, setItems] = useState<IntakeLinkItem[]>(initialItems)
  const [openItem, setOpenItem] = useState<IntakeLinkItem | null>(null)
  const [query, setQuery] = useState("")
  const [candidates, setCandidates] = useState<IntakeLinkCandidate[]>([])
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState("")
  const [newClinic, setNewClinic] = useState("")
  const [insurerKind, setInsurerKind] = useState<"WorkCover" | "Private" | "">("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [mainConfirm, setMainConfirm] = useState<{
    name: string
    run: () => Promise<void>
  } | null>(null)

  async function reload() {
    const result = await loadIntakeLinkStateAction(clientId)
    const next = result.items
    setItems(next)
    onCounts?.({
      section2: next.filter((item) => item.section === 2 && !item.decided).length,
      section4: next.filter((item) => item.section === 4 && !item.decided).length,
    })
  }

  useEffect(() => {
    if (!openItem) return
    void searchIntakeLinkCandidatesAction({
      clientId,
      item: openItem.item,
      query,
    }).then((result) => setCandidates(result.candidates))
  }, [clientId, openItem, query])

  const visible = items.filter((item) => item.section === section)

  async function afterChange() {
    await reload()
    router.refresh()
  }

  async function link(payload: Parameters<typeof linkIntakeItemAction>[0]) {
    setBusy(true)
    setError(null)
    const result = await linkIntakeItemAction(payload)
    setBusy(false)
    if (result.needsMainConfirm) {
      setMainConfirm({
        name: result.mainName ?? openItem?.name ?? "",
        run: async () => {
          await link({ ...payload, makeMain: true })
        },
      })
      return
    }
    if (result.error) {
      setError(result.error)
      return
    }
    setOpenItem(null)
    setAdding(false)
    await afterChange()
  }

  if (visible.length === 0) return null

  return (
    <div className="space-y-2 py-2">
      {visible.map((item) => (
        <div
          key={item.fieldKey}
          className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 ${statusColours.client.soft}`}
        >
          <p className="min-w-0 flex-1 text-sm">
            {item.line}
            {item.decided ? "" : " · new from the client"}
          </p>
          {item.decided ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 shrink-0 px-3"
              disabled={busy}
              onClick={() => {
                void undoIntakeLinkAction({
                  clientId,
                  fieldKey: item.fieldKey,
                }).then(() => afterChange())
              }}
            >
              Undo
            </Button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm ${statusColours.client.pill}`}
                disabled={busy}
                onClick={() => {
                  setOpenItem(item)
                  setQuery("")
                  setAdding(false)
                  setNewName(item.name)
                  setNewClinic(item.clinic)
                  setInsurerKind("")
                  setError(null)
                }}
              >
                Link
              </button>
              <button
                type="button"
                className={clientEntryActionButtonClass}
                disabled={busy}
                aria-label={`Don't add ${item.name}`}
                onClick={() => {
                  void dismissIntakeLinkAction({
                    clientId,
                    fieldKey: item.fieldKey,
                  }).then(() => afterChange())
                }}
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          )}
        </div>
      ))}

      {openItem ? (
        <SidePanel
          title={`Link: ${openItem.name} (${openItem.role})`}
          onDismiss={() => setOpenItem(null)}
        >
          {/* Same padding + scroll as section-form body (FM-10); SidePanel
              default body is overflow-hidden with no padding when there is no footer. */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <div className="space-y-3">
              {openItem.item === "insurer" ? (
                <div className="flex flex-wrap gap-2">
                  {(["WorkCover", "Private"] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className={`inline-flex min-h-11 items-center rounded-md border px-3 text-sm ${
                        insurerKind === kind ? "border-primary" : ""
                      }`}
                      onClick={() => setInsurerKind(kind)}
                    >
                      {kind}
                    </button>
                  ))}
                </div>
              ) : null}
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                className="min-h-11"
              />
              <ul className="space-y-2">
                {candidates.map((candidate) => (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center justify-between rounded-md border px-3 text-left text-sm"
                      disabled={busy}
                      onClick={() =>
                        void link({
                          clientId,
                          item: openItem.item,
                          fieldKey: openItem.fieldKey,
                          targetId: candidate.id,
                          insurerKind:
                            insurerKind === "WorkCover" || insurerKind === "Private"
                              ? insurerKind
                              : undefined,
                        })
                      }
                    >
                      <span>{candidate.label}</span>
                      {candidate.bestMatch ? (
                        <span className="text-xs text-muted-foreground">Best match</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
              {adding ? (
                <div className="space-y-2">
                  <Input
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    className="min-h-11"
                    aria-label="Name"
                  />
                  {openItem.kind === "professional" ? (
                    <Input
                      value={newClinic}
                      onChange={(event) => setNewClinic(event.target.value)}
                      className="min-h-11"
                      aria-label="Clinic"
                    />
                  ) : null}
                  <Button
                    type="button"
                    className="min-h-11 w-full"
                    disabled={busy}
                    onClick={() =>
                      void link({
                        clientId,
                        item: openItem.item,
                        fieldKey: openItem.fieldKey,
                        createNew: true,
                        newName,
                        newClinic,
                        insurerKind:
                          insurerKind === "WorkCover" || insurerKind === "Private"
                            ? insurerKind
                            : undefined,
                      })
                    }
                  >
                    Save
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center text-sm font-medium text-primary"
                  onClick={() => setAdding(true)}
                >
                  {openItem.kind === "professional"
                    ? "+ Add new professional"
                    : "+ Add new organisation"}
                </button>
              )}
              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
        </SidePanel>
      ) : null}

      <ConfirmDialog
        open={mainConfirm != null}
        onOpenChange={(open) => {
          if (!open) setMainConfirm(null)
        }}
        title={`Make ${mainConfirm?.name ?? ""} the main GP?`}
        confirmLabel="Make main GP"
        tone="default"
        onConfirm={() => {
          const run = mainConfirm?.run
          setMainConfirm(null)
          if (run) void run()
        }}
      />
    </div>
  )
}
