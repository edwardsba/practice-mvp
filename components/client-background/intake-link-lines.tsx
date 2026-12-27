"use client"

import { useCallback, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { ActionWithMessage } from "@/components/shared/messages"
import {
  ClientAnswerCrossButton,
  ClientAnswerLine,
  ClientAnswerLinkButton,
  ClientAnswerUndoButton,
} from "@/components/client-background/client-answer-line"
import { SingleChoiceField } from "@/components/shared/fields"
import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  getProfessionalOrganisations,
  getProfessions,
} from "@/lib/actions/contacts"
import {
  dismissIntakeLinkAction,
  linkIntakeItemAction,
  loadIntakeLinkStateAction,
  searchIntakeLinkCandidatesAction,
  undoIntakeLinkAction,
} from "@/lib/actions/intake-link"
import {
  intakeLinkLineView,
  intakeLinkWaitingCount,
  type IntakeLinkItem,
} from "@/lib/client-background/intake-link-items"
import { replacePrescribingDoctorCopy } from "@/lib/client-background/intake-prescriber-link"
import {
  buildOrganisationIntakePrefill,
  buildProfessionalIntakePrefill,
} from "@/lib/client-background/intake-link-prefill"

export function IntakeLinkLines({
  clientId,
  practiceId,
  section,
  initialItems,
  onCounts,
}: {
  clientId: string
  practiceId: string
  section: 2 | 4
  initialItems: IntakeLinkItem[]
  onCounts?: (counts: { section2: number; section4: number }) => void
}) {
  const router = useRouter()
  const [items, setItems] = useState<IntakeLinkItem[]>(initialItems)
  const [openItem, setOpenItem] = useState<IntakeLinkItem | null>(null)
  const [insurerKind, setInsurerKind] = useState<"WorkCover" | "Private" | "">(
    ""
  )
  const [error, setError] = useState<string | null>(null)
  const [errorField, setErrorField] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [mainConfirm, setMainConfirm] = useState<{
    name: string
    run: () => Promise<void>
  } | null>(null)
  const [prescriberConfirm, setPrescriberConfirm] = useState<{
    currentName: string
    nextName: string
    run: () => Promise<void>
  } | null>(null)

  async function reload() {
    const result = await loadIntakeLinkStateAction(clientId)
    const next = result.items
    setItems(next)
    onCounts?.({
      section2: intakeLinkWaitingCount(next, 2),
      section4: intakeLinkWaitingCount(next, 4),
    })
  }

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
      return false
    }
    if (result.needsPrescriberReplace) {
      setPrescriberConfirm({
        currentName: result.currentPrescriberName ?? "",
        nextName: result.nextPrescriberName ?? openItem?.name ?? "",
        run: async () => {
          await link({ ...payload, replacePrescriber: true })
        },
      })
      return false
    }
    if (result.error) {
      setError(result.error)
      return false
    }
    setOpenItem(null)
    await afterChange()
    return true
  }

  const search = useCallback(
    async (query: string) => {
      if (!openItem) return []
      const result = await searchIntakeLinkCandidatesAction({
        clientId,
        item: openItem.item,
        query,
      })
      return result.candidates
    },
    [clientId, openItem]
  )

  const prefill = useCallback(async () => {
    if (!openItem) return null
    if (openItem.kind === "professional") {
      const [professions, organisations] = await Promise.all([
        getProfessions(practiceId),
        getProfessionalOrganisations(practiceId),
      ])
      return buildProfessionalIntakePrefill({
        firstName: openItem.firstName,
        lastName: openItem.lastName,
        title: openItem.title,
        role: openItem.role,
        clinic: openItem.clinic,
        professions,
        organisations: organisations.map((row) => ({
          organisationId: row.organisationId,
          organisationName: row.organisationName,
        })),
      })
    }
    return buildOrganisationIntakePrefill(openItem.name)
  }, [openItem, practiceId])

  const relatedPrefill = useMemo(
    () => ({
      organisationName: openItem?.clinic.trim() || "",
    }),
    [openItem]
  )

  async function onChosen(id: string) {
    if (!openItem) return false
    return link({
      clientId,
      item: openItem.item,
      fieldKey: openItem.fieldKey,
      targetId: id,
      insurerKind:
        insurerKind === "WorkCover" || insurerKind === "Private"
          ? insurerKind
          : undefined,
    })
  }

  const beforeAdd = useCallback(() => {
    if (
      openItem?.item === "insurer" &&
      insurerKind !== "WorkCover" &&
      insurerKind !== "Private"
    ) {
      return "Choose WorkCover or Private."
    }
    return null
  }, [insurerKind, openItem])

  const onClose = useCallback(() => {
    setOpenItem(null)
    setError(null)
    setInsurerKind("")
  }, [])

  const visible = items.filter((item) => item.section === section)

  if (visible.length === 0) return null

  return (
    <div className="space-y-2 py-2">
      {visible.map((item) => {
        const view = intakeLinkLineView(item)
        const line = (
          <ClientAnswerLine
            state={view.state}
            text={view.text}
            actions={
              item.decided && item.canUndo !== false ? (
                <ClientAnswerUndoButton
                  disabled={busy}
                  onClick={() => {
                    setBusy(true)
                    setError(null)
                    setErrorField(item.fieldKey)
                    void undoIntakeLinkAction({
                      clientId,
                      fieldKey: item.fieldKey,
                    }).then((result) => {
                      setBusy(false)
                      if (result.error) {
                        setError(result.error)
                        return
                      }
                      setError(null)
                      void afterChange()
                    })
                  }}
                />
              ) : item.decided || item.alreadyRecorded ? null : (
                <>
                  <ClientAnswerLinkButton
                    disabled={busy}
                    onClick={() => {
                      setOpenItem(item)
                      setInsurerKind("")
                      setError(null)
                      setErrorField(item.fieldKey)
                    }}
                  />
                  <ClientAnswerCrossButton
                    disabled={busy}
                    ariaLabel={`Don't add ${item.name}`}
                    onClick={() => {
                      void dismissIntakeLinkAction({
                        clientId,
                        fieldKey: item.fieldKey,
                      }).then(() => afterChange())
                    }}
                  />
                </>
              )
            }
          />
        )
        return (
          <ActionWithMessage
            key={item.fieldKey}
            pending={busy}
            error={error && !openItem && errorField === item.fieldKey ? error : null}
            control={line}
          />
        )
      })}

      {openItem ? (
        <RecordPanel
          key={openItem.fieldKey}
          open
          mode="choose"
          practiceId={practiceId}
          recordType={
            openItem.kind === "professional" ? "professional" : "organisation"
          }
          title={`Link: ${openItem.name} (${openItem.role})`}
          search={search}
          extra={
            openItem.item === "insurer" ? (
              <SingleChoiceField
                id="insurer_kind"
                label="WorkCover or Private"
                hideLabel
                value={insurerKind}
                required
                clearable={false}
                onChange={(kind) => setInsurerKind(kind as "WorkCover" | "Private" | "")}
                options={[
                  { value: "WorkCover", label: "WorkCover" },
                  { value: "Private", label: "Private" },
                ]}
              />
            ) : null
          }
          beforeAdd={beforeAdd}
          prefill={prefill}
          relatedPrefill={relatedPrefill}
          error={error}
          onChosen={onChosen}
          onClose={onClose}
        />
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
      <ConfirmDialog
        open={prescriberConfirm != null}
        onOpenChange={(open) => {
          if (!open) setPrescriberConfirm(null)
        }}
        title={
          replacePrescribingDoctorCopy(
            prescriberConfirm?.currentName ?? "",
            prescriberConfirm?.nextName ?? ""
          ).title
        }
        description={
          replacePrescribingDoctorCopy(
            prescriberConfirm?.currentName ?? "",
            prescriberConfirm?.nextName ?? ""
          ).description
        }
        confirmLabel="Replace"
        tone="default"
        onConfirm={() => {
          const run = prescriberConfirm?.run
          setPrescriberConfirm(null)
          if (run) void run()
        }}
      />
    </div>
  )
}
