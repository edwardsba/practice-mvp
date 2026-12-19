"use client"

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react"

import { FundingApprovalSelect } from "@/components/appointments/funding-approval-select"

import {
  deleteAppointment,
  getAppointmentDeleteStatus,
  type AppointmentFormState,
} from "@/app/appointments/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { getAppointmentTypesForDropdown } from "@/lib/actions/appointment-types"
import {
  APPOINTMENT_DURATIONS,
  APPOINTMENT_MODE_LABELS,
  APPOINTMENT_MODES,
  buildAppointmentTimeOptions,
} from "@/lib/appointments/constants"
import {
  formatDateForInput,
  formatTimeForInput,
} from "@/lib/appointments/format"
import {
  resolveMode,
  type AppointmentTypeOption,
  type AvailabilityBlock,
} from "@/lib/appointments/resolve-mode"
import { cn } from "@/lib/utils"

const selectClassName = cn(
  "flex h-9 w-full max-w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm shadow-xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30"
)

type ClientOption = {
  clientId: string
  firstName: string
  lastName: string
}

type RelatedClientChoice = {
  id: string
  label: string
}

type PracticeMembership = {
  membershipId: string
  practiceName: string
}

type AppointmentInitialValues = {
  clientId: string
  appointmentDate: string
  appointmentTime: string
  durationMinutes: number
  mode?: string
  fundingApprovalId?: string | null
  appointmentTypeId?: string | null
  membershipId?: string | null
  notes: string | null
}

function clientLabel(client: ClientOption): string {
  return `${client.lastName}, ${client.firstName}`
}

function parseRelatedClient(choice: RelatedClientChoice): ClientOption {
  const comma = choice.label.indexOf(",")
  if (comma === -1) {
    return { clientId: choice.id, firstName: choice.label, lastName: "" }
  }
  return {
    clientId: choice.id,
    lastName: choice.label.slice(0, comma).trim(),
    firstName: choice.label.slice(comma + 1).trim(),
  }
}

export function AppointmentForm({
  action,
  clients,
  practiceId,
  availabilityBlocks,
  practiceMemberships,
  timeIntervalMinutes = 15,
  initialValues,
  submitLabel,
  appointmentId,
  onSaved,
  onCancel,
  onDirtyChange,
  onCreateRelated,
  relatedChoice,
  onDeleted,
}: {
  action: (
    prevState: AppointmentFormState,
    formData: FormData
  ) => Promise<AppointmentFormState>
  clients: ClientOption[]
  practiceId: string
  availabilityBlocks: AvailabilityBlock[]
  practiceMemberships: PracticeMembership[]
  timeIntervalMinutes?: number
  initialValues?: AppointmentInitialValues
  submitLabel: string
  appointmentId?: string
  onSaved?: (saved: {
    appointmentId: string
    promptPreSession: boolean
    offerWelcome: boolean
  }) => void
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
  onCreateRelated?: () => void
  relatedChoice?: RelatedClientChoice | null
  onDeleted?: () => void
}) {
  const [state, formAction, pending] = useActionState(action, {})
  const handledSave = useRef<string | null>(null)
  const appliedRelated = useRef<string | null>(null)
  const [clientOptions, setClientOptions] = useState<ClientOption[]>(clients)
  const [selectedClientId, setSelectedClientId] = useState(
    initialValues?.clientId ?? ""
  )
  const [selectedDate, setSelectedDate] = useState(
    formatDateForInput(initialValues?.appointmentDate ?? null)
  )
  const [selectedTime, setSelectedTime] = useState(
    formatTimeForInput(initialValues?.appointmentTime ?? null)
  )
  const [selectedFundingApprovalClaimTypeId, setSelectedFundingApprovalClaimTypeId] =
    useState<string | null>(null)
  const [appointmentTypeOptions, setAppointmentTypeOptions] = useState<
    AppointmentTypeOption[]
  >([])
  const [loadingAppointmentTypes, setLoadingAppointmentTypes] = useState(false)
  const [selectedAppointmentTypeId, setSelectedAppointmentTypeId] = useState(
    initialValues?.appointmentTypeId ?? ""
  )
  const [duration, setDuration] = useState(
    String(initialValues?.durationMinutes ?? 50)
  )
  const [mode, setMode] = useState(initialValues?.mode ?? "face_to_face")
  const [membershipId, setMembershipId] = useState(
    initialValues?.membershipId ?? ""
  )
  const [notes, setNotes] = useState(initialValues?.notes ?? "")
  const [fundingApprovalSelected, setFundingApprovalSelected] = useState(false)
  const [deleteStatus, setDeleteStatus] = useState<{
    blockedReason?: string
    requiresCascadeConfirmation?: boolean
    cascadeConfirmationMessage?: string
  } | null>(null)
  const isManualTypeSelection = useRef(Boolean(initialValues?.appointmentTypeId))
  const userPickedType = useRef(false)

  const timeOptions = useMemo(() => {
    const options = buildAppointmentTimeOptions(timeIntervalMinutes)
    const offGridTime = initialValues?.appointmentTime
    if (offGridTime && !options.includes(offGridTime)) {
      return [...options, offGridTime].sort()
    }
    return options
  }, [timeIntervalMinutes, initialValues?.appointmentTime])

  const selectedAppointmentType = useMemo(
    () =>
      appointmentTypeOptions.find(
        (option) => option.appointmentTypeId === selectedAppointmentTypeId
      ) ?? null,
    [appointmentTypeOptions, selectedAppointmentTypeId]
  )

  const handleFundingApprovalChange = useCallback(
    (fundingApprovalId: string, claimTypeId: string | null) => {
      if (!userPickedType.current) {
        isManualTypeSelection.current = false
      }
      setFundingApprovalSelected(true)
      setSelectedFundingApprovalClaimTypeId(claimTypeId)
    },
    []
  )

  useEffect(() => {
    if (!selectedClientId || !fundingApprovalSelected) {
      return
    }

    let cancelled = false
    setLoadingAppointmentTypes(true)

    getAppointmentTypesForDropdown(
      practiceId,
      selectedFundingApprovalClaimTypeId
    )
      .then((results) => {
        if (!cancelled) {
          setAppointmentTypeOptions(results)
          const resolved = resolveMode(
            selectedDate,
            selectedTime,
            null,
            availabilityBlocks
          )
          setSelectedAppointmentTypeId((current) => {
            if (current && isManualTypeSelection.current) return current
            const picked = pickAppointmentTypeByMode(results, resolved)
            return picked
          })
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingAppointmentTypes(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    practiceId,
    selectedClientId,
    selectedFundingApprovalClaimTypeId,
    fundingApprovalSelected,
    selectedDate,
    selectedTime,
    availabilityBlocks,
  ])

  useEffect(() => {
    if (practiceMemberships.length === 1 && !membershipId) {
      setMembershipId(practiceMemberships[0].membershipId)
    }
  }, [practiceMemberships, membershipId])

  useEffect(() => {
    if (!selectedAppointmentType) return
    setDuration(String(selectedAppointmentType.durationMinutes))
  }, [selectedAppointmentType])

  useEffect(() => {
    const resolved = resolveMode(
      selectedDate,
      selectedTime,
      selectedAppointmentType,
      availabilityBlocks
    )
    setMode(resolved)
  }, [
    selectedDate,
    selectedTime,
    selectedAppointmentType,
    availabilityBlocks,
  ])

  useEffect(() => {
    if (!relatedChoice) return
    if (appliedRelated.current === relatedChoice.id) return
    appliedRelated.current = relatedChoice.id
    const next = parseRelatedClient(relatedChoice)
    setClientOptions((current) =>
      current.some((row) => row.clientId === next.clientId)
        ? current
        : [...current, next]
    )
    setSelectedClientId(next.clientId)
  }, [relatedChoice])

  useEffect(() => {
    if (!state.success || !state.appointmentId || !onSaved) return
    if (handledSave.current === state.appointmentId) return
    handledSave.current = state.appointmentId
    onSaved({
      appointmentId: state.appointmentId,
      promptPreSession: Boolean(state.promptPreSession),
      offerWelcome: Boolean(state.offerWelcome),
    })
  }, [
    onSaved,
    state.appointmentId,
    state.offerWelcome,
    state.promptPreSession,
    state.success,
  ])

  useEffect(() => {
    if (!onDirtyChange) return
    const dirty =
      selectedClientId !== (initialValues?.clientId ?? "") ||
      selectedDate !== formatDateForInput(initialValues?.appointmentDate ?? null) ||
      selectedTime !== formatTimeForInput(initialValues?.appointmentTime ?? null) ||
      duration !== String(initialValues?.durationMinutes ?? 50) ||
      mode !== (initialValues?.mode ?? "face_to_face") ||
      membershipId !== (initialValues?.membershipId ?? "") ||
      notes !== (initialValues?.notes ?? "") ||
      selectedAppointmentTypeId !== (initialValues?.appointmentTypeId ?? "")
    onDirtyChange(dirty)
  }, [
    duration,
    initialValues,
    membershipId,
    mode,
    notes,
    onDirtyChange,
    selectedAppointmentTypeId,
    selectedClientId,
    selectedDate,
    selectedTime,
  ])

  useEffect(() => {
    if (!appointmentId) return
    let cancelled = false
    void getAppointmentDeleteStatus(appointmentId).then((status) => {
      if (!cancelled) setDeleteStatus(status)
    })
    return () => {
      cancelled = true
    }
  }, [appointmentId])

  const deleteAction = useMemo(() => {
    if (!appointmentId) return null
    return async (options?: { acknowledgeReports?: boolean }) => {
      const result = await deleteAppointment(
        appointmentId,
        practiceId,
        options
      )
      if (result?.success) onDeleted?.()
      return result
    }
  }, [appointmentId, onDeleted, practiceId])

  return (
    <>
      <form action={formAction} className="space-y-6">
        <Card className="max-w-xl">
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label htmlFor="client_id">Client</Label>
              <select
                id="client_id"
                name="client_id"
                required
                value={selectedClientId}
                onChange={(event) => setSelectedClientId(event.target.value)}
                className={selectClassName}
              >
                <option value="" disabled>
                  Select a client
                </option>
                {clientOptions.map((client) => (
                  <option key={client.clientId} value={client.clientId}>
                    {clientLabel(client)}
                  </option>
                ))}
              </select>
              {onCreateRelated ? (
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center text-sm font-medium text-primary"
                  onClick={onCreateRelated}
                >
                  + Add new client
                </button>
              ) : null}
            </div>

            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="appointment_date">Date</Label>
                <Input
                  id="appointment_date"
                  name="appointment_date"
                  type="date"
                  required
                  value={selectedDate}
                  onChange={(event) => {
                    if (!userPickedType.current) {
                      isManualTypeSelection.current = false
                    }
                    setSelectedDate(event.target.value)
                  }}
                  className="min-h-11"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="appointment_time">Time</Label>
                <select
                  id="appointment_time"
                  name="appointment_time"
                  required
                  value={selectedTime}
                  onChange={(event) => {
                    if (!userPickedType.current) {
                      isManualTypeSelection.current = false
                    }
                    setSelectedTime(event.target.value)
                  }}
                  className={selectClassName}
                >
                  <option value="" disabled>
                    Select a time
                  </option>
                  {timeOptions.map((time) => (
                    <option key={time} value={time}>
                      {formatTimeLabel(time)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="min-w-0 space-y-2">
              <Label htmlFor="funding_approval_id">Funding approval</Label>
              <FundingApprovalSelect
                key={selectedClientId}
                clientId={selectedClientId}
                defaultValue={initialValues?.fundingApprovalId}
                onSelectionChange={handleFundingApprovalChange}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="appointment_type_id">Appointment type</Label>
              <select
                id="appointment_type_id"
                name="appointment_type_id"
                value={selectedAppointmentTypeId}
                onChange={(event) => {
                  isManualTypeSelection.current = true
                  userPickedType.current = true
                  setSelectedAppointmentTypeId(event.target.value)
                }}
                disabled={!selectedClientId || loadingAppointmentTypes}
                className={selectClassName}
              >
                <option value="">Select appointment type</option>
                {appointmentTypeOptions.map((option) => (
                  <option
                    key={option.appointmentTypeId}
                    value={option.appointmentTypeId}
                  >
                    {option.nickname}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="duration_minutes">Duration</Label>
                <select
                  id="duration_minutes"
                  name="duration_minutes"
                  required
                  value={duration}
                  onChange={(event) => setDuration(event.target.value)}
                  className={selectClassName}
                >
                  {APPOINTMENT_DURATIONS.map((durationOption) => (
                    <option key={durationOption} value={durationOption}>
                      {durationOption} min
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mode">Mode</Label>
                <select
                  id="mode"
                  name="mode"
                  required
                  value={mode}
                  onChange={(event) => setMode(event.target.value)}
                  className={selectClassName}
                >
                  {APPOINTMENT_MODES.map((modeOption) => (
                    <option key={modeOption} value={modeOption}>
                      {APPOINTMENT_MODE_LABELS[modeOption]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="membership_id">Location</Label>
                <select
                  id="membership_id"
                  name="membership_id"
                  value={membershipId}
                  onChange={(event) => setMembershipId(event.target.value)}
                  className={selectClassName}
                >
                  <option value="">Select practice</option>
                  {practiceMemberships.map((membership) => (
                    <option
                      key={membership.membershipId}
                      value={membership.membershipId}
                    >
                      {membership.practiceName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                name="notes"
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>

            {state.error ? (
              <p className="text-sm text-destructive" role="alert">
                {state.error}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <div className="flex gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : submitLabel}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>

      {appointmentId && deleteAction && deleteStatus ? (
        <EntityDeleteSection
          entityName="Appointment"
          blockedReason={deleteStatus.blockedReason}
          requiresReportConfirmation={deleteStatus.requiresCascadeConfirmation}
          confirmationMessage={deleteStatus.cascadeConfirmationMessage}
          deleteAction={deleteAction}
        />
      ) : null}
    </>
  )
}

function pickAppointmentTypeByMode(
  options: AppointmentTypeOption[],
  resolvedMode: string
): string {
  if (options.length === 0) return ""

  if (resolvedMode === "online") {
    const match = options.find((option) => option.mode === "online")
    if (match) return match.appointmentTypeId
  }

  if (resolvedMode === "face_to_face") {
    const match = options.find((option) => option.mode === "face_to_face")
    if (match) return match.appointmentTypeId
  }

  return options[0].appointmentTypeId
}

function formatTimeLabel(time: string): string {
  const [hours, minutes] = time.split(":").map((part) => Number(part))
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date.toLocaleTimeString("en-AU", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
}
