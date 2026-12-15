"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import { X } from "lucide-react"
import { useRouter } from "next/navigation"

import { OrganisationDetails } from "@/components/contacts/organisation-details"
import { OrganisationForm } from "@/components/contacts/organisation-form"
import { ProfessionalDetails } from "@/components/contacts/professional-details"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import { SidePanel } from "@/components/shared/side-panel"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"
import {
  getProfessionalById,
  getProfessionalOrganisationById,
  getProfessionalOrganisations,
  getProfessions,
  saveProfessionalAction,
  saveProfessionalOrganisationAction,
  type SavedOrganisationSummary,
} from "@/lib/actions/contacts"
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
  buildOrganisationIntakePrefill,
  buildProfessionalIntakePrefill,
  type ProfessionalIntakePrefill,
} from "@/lib/client-background/intake-link-prefill"
import { formatProfessionalName } from "@/lib/contacts/format"
import { discardSectionFormCopy } from "@/lib/ui/section-form-panel"
import {
  clientEntryActionButtonClass,
  statusColours,
} from "@/lib/ui/status-colours"

type FormOptions = {
  professions: Array<{ professionId: string; professionName: string }>
  organisations: Array<{ organisationId: string; organisationName: string }>
}

type PanelStep =
  | { kind: "search" }
  | { kind: "professional-form"; prefill: ProfessionalIntakePrefill }
  | {
      kind: "professional-details"
      professionalId: string
      title: string
    }
  | { kind: "organisation-form"; name: string }
  | {
      kind: "organisation-details"
      organisationId: string
      title: string
    }

type NestedOrgStep =
  | { kind: "form" }
  | { kind: "details"; organisationId: string; title: string }

function PanelBody({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      {children}
    </div>
  )
}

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
  const [step, setStep] = useState<PanelStep>({ kind: "search" })
  const [query, setQuery] = useState("")
  const [candidates, setCandidates] = useState<IntakeLinkCandidate[]>([])
  const [insurerKind, setInsurerKind] = useState<"WorkCover" | "Private" | "">("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [formOptions, setFormOptions] = useState<FormOptions | null>(null)
  const [formDirty, setFormDirty] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [pendingDismiss, setPendingDismiss] = useState<"close" | "search" | null>(
    null
  )
  const [mainConfirm, setMainConfirm] = useState<{
    name: string
    run: () => Promise<void>
  } | null>(null)
  const [professionalDetails, setProfessionalDetails] = useState<Awaited<
    ReturnType<typeof getProfessionalById>
  > | null>(null)
  const [organisationDetails, setOrganisationDetails] = useState<Awaited<
    ReturnType<typeof getProfessionalOrganisationById>
  > | null>(null)
  const [nestedOrg, setNestedOrg] = useState<NestedOrgStep | null>(null)
  const [nestedDirty, setNestedDirty] = useState(false)
  const [nestedOrganisationDetails, setNestedOrganisationDetails] = useState<
    Awaited<ReturnType<typeof getProfessionalOrganisationById>> | null
  >(null)
  const [externalOrganisation, setExternalOrganisation] = useState<{
    organisationId: string
    organisationName: string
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
    if (!openItem || step.kind !== "search") return
    void searchIntakeLinkCandidatesAction({
      clientId,
      item: openItem.item,
      query,
    }).then((result) => setCandidates(result.candidates))
  }, [clientId, openItem, query, step.kind])

  async function showProfessionalDetails(professionalId: string, title: string) {
    setProfessionalDetails(null)
    setStep({ kind: "professional-details", professionalId, title })
    const data = await getProfessionalById(professionalId)
    setProfessionalDetails(data)
  }

  async function showOrganisationDetails(organisationId: string, title: string) {
    setOrganisationDetails(null)
    setStep({ kind: "organisation-details", organisationId, title })
    const data = await getProfessionalOrganisationById(organisationId)
    setOrganisationDetails(data)
  }

  async function showNestedOrganisationDetails(
    organisationId: string,
    title: string
  ) {
    setNestedOrganisationDetails(null)
    setNestedOrg({ kind: "details", organisationId, title })
    const data = await getProfessionalOrganisationById(organisationId)
    setNestedOrganisationDetails(data)
  }

  const visible = items.filter((item) => item.section === section)

  const panelTitle = useMemo(() => {
    if (!openItem) return ""
    if (step.kind === "search") {
      return `Link: ${openItem.name} (${openItem.role})`
    }
    if (step.kind === "professional-form") return "Add professional"
    if (step.kind === "professional-details") return step.title
    if (step.kind === "organisation-form") return "Add organisation"
    return step.title
  }, [openItem, step])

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
    if (result.error) {
      setError(result.error)
      return false
    }
    setOpenItem(null)
    setStep({ kind: "search" })
    setFormDirty(false)
    setNestedOrg(null)
    await afterChange()
    return true
  }

  function resetPanel() {
    setOpenItem(null)
    setStep({ kind: "search" })
    setQuery("")
    setFormDirty(false)
    setFormOptions(null)
    setNestedOrg(null)
    setNestedDirty(false)
    setExternalOrganisation(null)
    setError(null)
    setInsurerKind("")
  }

  function requestClosePanel() {
    if (
      (step.kind === "professional-form" || step.kind === "organisation-form") &&
      formDirty
    ) {
      setPendingDismiss("close")
      setDiscardOpen(true)
      return
    }
    if (step.kind === "professional-details" && openItem) {
      void link({
        clientId,
        item: openItem.item,
        fieldKey: openItem.fieldKey,
        targetId: step.professionalId,
        insurerKind:
          insurerKind === "WorkCover" || insurerKind === "Private"
            ? insurerKind
            : undefined,
      })
      return
    }
    if (step.kind === "organisation-details" && openItem) {
      void link({
        clientId,
        item: openItem.item,
        fieldKey: openItem.fieldKey,
        targetId: step.organisationId,
        insurerKind:
          insurerKind === "WorkCover" || insurerKind === "Private"
            ? insurerKind
            : undefined,
      })
      return
    }
    resetPanel()
  }

  function requestBackToSearch() {
    if (
      (step.kind === "professional-form" || step.kind === "organisation-form") &&
      formDirty
    ) {
      setPendingDismiss("search")
      setDiscardOpen(true)
      return
    }
    setStep({ kind: "search" })
    setFormDirty(false)
    setError(null)
  }

  async function ensureFormOptions(): Promise<FormOptions> {
    if (formOptions) return formOptions
    const [professions, organisations] = await Promise.all([
      getProfessions(practiceId),
      getProfessionalOrganisations(practiceId),
    ])
    const next = {
      professions,
      organisations: organisations.map((row) => ({
        organisationId: row.organisationId,
        organisationName: row.organisationName,
      })),
    }
    setFormOptions(next)
    return next
  }

  async function startAddProfessional() {
    if (!openItem) return
    setBusy(true)
    setError(null)
    const options = await ensureFormOptions()
    const prefill = buildProfessionalIntakePrefill({
      firstName: openItem.firstName,
      lastName: openItem.lastName,
      title: openItem.title,
      role: openItem.role,
      clinic: openItem.clinic,
      professions: options.professions,
      organisations: options.organisations,
    })
    setExternalOrganisation(null)
    setFormDirty(false)
    setStep({ kind: "professional-form", prefill })
    setBusy(false)
  }

  async function startAddOrganisation() {
    if (!openItem) return
    if (
      openItem.item === "insurer" &&
      insurerKind !== "WorkCover" &&
      insurerKind !== "Private"
    ) {
      setError("Choose WorkCover or Private.")
      return
    }
    setBusy(true)
    setError(null)
    await ensureFormOptions()
    setFormDirty(false)
    setStep({
      kind: "organisation-form",
      name: openItem.name,
    })
    setBusy(false)
  }

  function closeNestedPanel() {
    if (nestedOrg?.kind === "details") {
      const id = nestedOrg.organisationId
      const name =
        nestedOrganisationDetails?.organisation.organisationName ?? nestedOrg.title
      setExternalOrganisation({ organisationId: id, organisationName: name })
      setFormOptions((current) => {
        if (!current) return current
        if (current.organisations.some((row) => row.organisationId === id)) {
          return current
        }
        return {
          ...current,
          organisations: [
            ...current.organisations,
            { organisationId: id, organisationName: name },
          ],
        }
      })
    }
    setNestedOrg(null)
    setNestedDirty(false)
  }

  if (visible.length === 0) return null

  const discardCopy = discardSectionFormCopy(
    step.kind === "organisation-form" ? "organisation" : "professional"
  )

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
                  setStep({ kind: "search" })
                  setQuery("")
                  setInsurerKind("")
                  setError(null)
                  setFormDirty(false)
                  setNestedOrg(null)
                  setExternalOrganisation(null)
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
          title={panelTitle}
          dirty={
            step.kind === "professional-form" || step.kind === "organisation-form"
              ? formDirty
              : false
          }
          onDismiss={requestClosePanel}
        >
          <PanelBody>
            {step.kind === "search" ? (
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
                              insurerKind === "WorkCover" ||
                              insurerKind === "Private"
                                ? insurerKind
                                : undefined,
                          })
                        }
                      >
                        <span>{candidate.label}</span>
                        {candidate.bestMatch ? (
                          <span className="text-xs text-muted-foreground">
                            Best match
                          </span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center text-sm font-medium text-primary"
                  disabled={busy}
                  onClick={() => {
                    if (openItem.kind === "professional") {
                      void startAddProfessional()
                    } else {
                      void startAddOrganisation()
                    }
                  }}
                >
                  {openItem.kind === "professional"
                    ? "+ Add new professional"
                    : "+ Add new organisation"}
                </button>
                {error ? (
                  <p className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
            ) : null}

            {step.kind === "professional-form" && formOptions ? (
              <ProfessionalForm
                action={saveProfessionalAction.bind(
                  null,
                  practiceId,
                  undefined,
                  null
                )}
                professions={formOptions.professions}
                organisations={formOptions.organisations}
                initialValues={{
                  title: step.prefill.title,
                  firstName: step.prefill.firstName,
                  lastName: step.prefill.lastName,
                  professionId: step.prefill.professionId,
                  organisationLinks: step.prefill.organisationLinks,
                }}
                submitLabel="Save professional"
                organisationHelpText={step.prefill.organisationHelpText}
                onCreateOrganisation={() => {
                  setNestedDirty(false)
                  setNestedOrg({ kind: "form" })
                }}
                externalOrganisation={externalOrganisation}
                onDirtyChange={setFormDirty}
                onCancel={requestBackToSearch}
                onSaved={(professional) => {
                  setFormDirty(false)
                  void showProfessionalDetails(
                    professional.professionalId,
                    formatProfessionalName(
                      professional.title,
                      professional.firstName,
                      professional.lastName
                    )
                  )
                }}
              />
            ) : null}

            {step.kind === "professional-details" ? (
              <div className="space-y-3">
                {professionalDetails ? (
                  <ProfessionalDetails
                    data={professionalDetails}
                    showReferrals={false}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Loading…</p>
                )}
                {error ? (
                  <p className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
            ) : null}

            {step.kind === "organisation-form" ? (
              <OrganisationForm
                action={saveProfessionalOrganisationAction.bind(
                  null,
                  practiceId,
                  undefined,
                  null
                )}
                initialValues={{
                  ...{
                    organisationType: null,
                    streetAddress: null,
                    postalAddress: null,
                    phone: null,
                    fax: null,
                    faxEmail: null,
                    email: null,
                    claimsEmail: null,
                    secureMessaging: null,
                    website: null,
                  },
                  ...buildOrganisationIntakePrefill(step.name),
                }}
                submitLabel="Save organisation"
                onDirtyChange={setFormDirty}
                onCancel={requestBackToSearch}
                onSaved={(organisation: SavedOrganisationSummary) => {
                  setFormDirty(false)
                  void showOrganisationDetails(
                    organisation.organisationId,
                    organisation.organisationName
                  )
                }}
              />
            ) : null}

            {step.kind === "organisation-details" ? (
              <div className="space-y-3">
                {organisationDetails ? (
                  <OrganisationDetails
                    data={organisationDetails}
                    showLinkedProfessionals={false}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Loading…</p>
                )}
                {error ? (
                  <p className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
            ) : null}
          </PanelBody>
        </SidePanel>
      ) : null}

      {openItem && nestedOrg ? (
        <SidePanel
          variant="section-form"
          title={
            nestedOrg.kind === "form"
              ? "Add organisation"
              : nestedOrg.title
          }
          dirty={nestedOrg.kind === "form" ? nestedDirty : false}
          onDismiss={closeNestedPanel}
        >
          {nestedOrg.kind === "form" ? (
            <OrganisationForm
              action={saveProfessionalOrganisationAction.bind(
                null,
                practiceId,
                undefined,
                null
              )}
              initialValues={{
                organisationName: openItem.clinic.trim() || "",
                organisationType: null,
                streetAddress: null,
                postalAddress: null,
                phone: null,
                fax: null,
                faxEmail: null,
                email: null,
                claimsEmail: null,
                secureMessaging: null,
                website: null,
              }}
              submitLabel="Save organisation"
              onDirtyChange={setNestedDirty}
              onCancel={closeNestedPanel}
              onSaved={(organisation: SavedOrganisationSummary) => {
                setNestedDirty(false)
                void showNestedOrganisationDetails(
                  organisation.organisationId,
                  organisation.organisationName
                )
              }}
            />
          ) : nestedOrganisationDetails ? (
            <OrganisationDetails
              data={nestedOrganisationDetails}
              showLinkedProfessionals={false}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Loading…</p>
          )}
        </SidePanel>
      ) : null}

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDiscardOpen(false)
            setPendingDismiss(null)
          }
        }}
        title={discardCopy.title}
        description={discardCopy.description}
        confirmLabel={discardCopy.confirmLabel}
        cancelLabel={discardCopy.cancelLabel}
        onConfirm={() => {
          const next = pendingDismiss
          setDiscardOpen(false)
          setPendingDismiss(null)
          setFormDirty(false)
          if (next === "search") {
            setStep({ kind: "search" })
            setError(null)
            return
          }
          resetPanel()
        }}
      />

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
