"use client"

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react"

import { FundingApprovalSelect } from "@/components/appointments/funding-approval-select"

import {
  deleteAppointment,
  getAppointmentDeleteStatus,
  type AppointmentFormState,
} from "@/app/appointments/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { DateTimeField } from "@/components/shared/date-fields"
import {
  LongTextField,
  SelectField,
  SingleChoiceField,
} from "@/components/shared/fields"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import { getAppointmentTypesForDropdown } from "@/lib/actions/appointment-types"
import {
  APPOINTMENT_DURATIONS,
  APPOINTMENT_MODE_LABELS,
  APPOINTMENT_MODES,
} from "@/lib/appointments/constants"
import { formatDateForInput } from "@/lib/appointments/format"
import { formatTimeForInput } from "@/lib/dates/time"
import {
  resolveMode,
  type AppointmentTypeOption,
  type AvailabilityBlock,
} from "@/lib/appointments/resolve-mode"
import { clientNameOnScreen } from "@/lib/clients/client-name"
type ClientOption = {
  clientId: string
  firstName: string
  preferredName: string | null
  lastName: string
}

type RelatedClientChoice = {
  id: string
  label: string
  firstName?: string
  preferredName?: string | null
  lastName?: string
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
  return `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
}

function parseRelatedClient(choice: RelatedClientChoice): ClientOption {
  return {
    clientId: choice.id,
    firstName: choice.firstName ?? "",
    preferredName: choice.preferredName ?? null,
    lastName: choice.lastName ?? "",
  }
}

export function AppointmentForm({
  action,
  clients,
  practiceId,
  availabilityBlocks,
  practiceMemberships,
  timeIntervalMinutes,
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
  timeIntervalMinutes: number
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
            <SelectField
              id="client_id"
              label="Client"
              name="client_id"
              required
              value={selectedClientId}
              onChange={setSelectedClientId}
              action={
                onCreateRelated ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center text-sm font-medium text-primary"
                    onClick={onCreateRelated}
                  >
                    + Add new client
                  </button>
                ) : undefined
              }
            >
              <option value="" disabled>
                Select a client
              </option>
              {clientOptions.map((client) => (
                <option key={client.clientId} value={client.clientId}>
                  {clientLabel(client)}
                </option>
              ))}
            </SelectField>

            <DateTimeField
              id="appointment"
              date={selectedDate}
              time={selectedTime}
              dateName="appointment_date"
              timeName="appointment_time"
              intervalMinutes={timeIntervalMinutes}
              required
              onDateChange={(next) => {
                if (!userPickedType.current) {
                  isManualTypeSelection.current = false
                }
                setSelectedDate(next)
              }}
              onTimeChange={(next) => {
                if (!userPickedType.current) {
                  isManualTypeSelection.current = false
                }
                setSelectedTime(next)
              }}
            />

            <FundingApprovalSelect
              key={selectedClientId}
              clientId={selectedClientId}
              defaultValue={initialValues?.fundingApprovalId}
              onSelectionChange={handleFundingApprovalChange}
            />

            <SelectField
              id="appointment_type_id"
              label="Appointment type"
              name="appointment_type_id"
              value={selectedAppointmentTypeId}
              onChange={(value) => {
                isManualTypeSelection.current = true
                userPickedType.current = true
                setSelectedAppointmentTypeId(value)
              }}
              disabled={!selectedClientId || loadingAppointmentTypes}
              emptyLabel="Select appointment type"
              options={appointmentTypeOptions.map((option) => ({
                value: option.appointmentTypeId,
                label: option.nickname,
              }))}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <SingleChoiceField
                id="duration_minutes"
                label="Duration"
                name="duration_minutes"
                required
                clearable={false}
                value={duration}
                onChange={setDuration}
                options={APPOINTMENT_DURATIONS.map((durationOption) => ({
                  value: String(durationOption),
                  label: `${durationOption} min`,
                }))}
              />
              <SingleChoiceField
                id="mode"
                label="Mode"
                name="mode"
                required
                clearable={false}
                value={mode}
                onChange={setMode}
                options={APPOINTMENT_MODES.map((modeOption) => ({
                  value: modeOption,
                  label: APPOINTMENT_MODE_LABELS[modeOption],
                }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                id="membership_id"
                label="Location"
                name="membership_id"
                value={membershipId}
                onChange={setMembershipId}
                emptyLabel="Select practice"
                options={practiceMemberships.map((membership) => ({
                  value: membership.membershipId,
                  label: membership.practiceName,
                }))}
              />
            </div>

            <LongTextField
              id="notes"
              label="Notes"
              name="notes"
              rows={4}
              value={notes}
              onChange={setNotes}
            />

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
