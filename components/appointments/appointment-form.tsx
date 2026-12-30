"use client"

import { SAVING } from "@/lib/ui/message-words"

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { FundingApprovalSelect } from "@/components/appointments/funding-approval-select"

import {
  deleteAppointment,
  type AppointmentFormState,
} from "@/app/appointments/actions"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { DateTimeField } from "@/components/shared/date-fields"
import {
  LongTextField,
  SelectField,
  SingleChoiceField,
} from "@/components/shared/fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { RecordPicker } from "@/components/shared/record-picker/record-picker"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { getAppointmentTypesForDropdown } from "@/lib/actions/appointment-types"
import {
  APPOINTMENT_DURATIONS,
  APPOINTMENT_MODE_LABELS,
  APPOINTMENT_MODES,
} from "@/lib/appointments/constants"
import { formatTimeForInput } from "@/lib/dates/time"
import {
  resolveMode,
  type AppointmentTypeOption,
  type AvailabilityBlock,
} from "@/lib/appointments/resolve-mode"
import { SaveForm } from "@/components/shared/save-form"
import { practiceDayOf } from "@/lib/dates/practice-time"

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

export function AppointmentForm({
  action,
  practiceId,
  availabilityBlocks,
  practiceMemberships,
  timeIntervalMinutes,
  initialValues,
  appointmentId,
  onSaved,
  onCancel,
  onDirtyChange,
  onDeleted,
}: {
  action: (
    prevState: AppointmentFormState,
    formData: FormData,
  ) => Promise<AppointmentFormState>
  practiceId: string
  availabilityBlocks: AvailabilityBlock[]
  practiceMemberships: PracticeMembership[]
  timeIntervalMinutes: number
  initialValues?: AppointmentInitialValues
  appointmentId?: string
  onSaved?: (saved: {
    appointmentId: string
    promptPreSession: boolean
    offerWelcome: boolean
  }) => void
  onCancel?: () => void
  onDirtyChange?: (dirty: boolean) => void
  onDeleted?: () => void
}) {
  const [state, formAction, pending] = useActionState(action, {})
  const handledSave = useRef<string | null>(null)
  const [selectedClientId, setSelectedClientId] = useState(
    initialValues?.clientId ?? "",
  )
  const [selectedDate, setSelectedDate] = useState(
    practiceDayOf(initialValues?.appointmentDate ?? null),
  )
  const [selectedTime, setSelectedTime] = useState(
    formatTimeForInput(initialValues?.appointmentTime ?? null),
  )
  const [
    selectedFundingApprovalClaimTypeId,
    setSelectedFundingApprovalClaimTypeId,
  ] = useState<string | null>(null)
  const [appointmentTypeOptions, setAppointmentTypeOptions] = useState<
    AppointmentTypeOption[]
  >([])
  const [loadingAppointmentTypes, setLoadingAppointmentTypes] = useState(false)
  const [selectedAppointmentTypeId, setSelectedAppointmentTypeId] = useState(
    initialValues?.appointmentTypeId ?? "",
  )
  const [duration, setDuration] = useState(
    String(initialValues?.durationMinutes ?? 50),
  )
  const [mode, setMode] = useState(initialValues?.mode ?? "face_to_face")
  const [membershipId, setMembershipId] = useState(
    initialValues?.membershipId ?? "",
  )
  const [notes, setNotes] = useState(initialValues?.notes ?? "")
  const [fundingApprovalSelected, setFundingApprovalSelected] = useState(false)
  const isManualTypeSelection = useRef(
    Boolean(initialValues?.appointmentTypeId),
  )
  const userPickedType = useRef(false)

  const selectedAppointmentType = useMemo(
    () =>
      appointmentTypeOptions.find(
        (option) => option.appointmentTypeId === selectedAppointmentTypeId,
      ) ?? null,
    [appointmentTypeOptions, selectedAppointmentTypeId],
  )

  const handleFundingApprovalChange = useCallback(
    (fundingApprovalId: string, claimTypeId: string | null) => {
      if (!userPickedType.current) {
        isManualTypeSelection.current = false
      }
      setFundingApprovalSelected(true)
      setSelectedFundingApprovalClaimTypeId(claimTypeId)
    },
    [],
  )

  useEffect(() => {
    if (!selectedClientId || !fundingApprovalSelected) {
      return
    }

    let cancelled = false
    setLoadingAppointmentTypes(true)

    getAppointmentTypesForDropdown(
      practiceId,
      selectedFundingApprovalClaimTypeId,
    )
      .then((results) => {
        if (!cancelled) {
          setAppointmentTypeOptions(results)
          const resolved = resolveMode(
            selectedDate,
            selectedTime,
            null,
            availabilityBlocks,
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
      availabilityBlocks,
    )
    setMode(resolved)
  }, [selectedDate, selectedTime, selectedAppointmentType, availabilityBlocks])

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
      selectedDate !==
        practiceDayOf(initialValues?.appointmentDate ?? null) ||
      selectedTime !==
        formatTimeForInput(initialValues?.appointmentTime ?? null) ||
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

  const deleteAction = useMemo(() => {
    if (!appointmentId) return null
    return async (options?: { acknowledgeReports?: boolean }) => {
      const result = await deleteAppointment(appointmentId, practiceId, options)
      if (result?.success) onDeleted?.()
      return result
    }
  }, [appointmentId, onDeleted, practiceId])

  return (
    <>
      <SaveForm action={formAction} className="space-y-6">
        <SectionCards>
          <SectionCard>
            <RecordPicker
              id="client_id"
              type="client"
              label="Client"
              name="client_id"
              required
              value={selectedClientId}
              onChange={setSelectedClientId}
            />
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
            
          </SectionCard>
        </SectionCards>

        <ButtonRow error={state.error}
        main={
          <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
          Save
          </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" onClick={onCancel}>
            Cancel
          </Button>
          </>
        }
      />
      </SaveForm>

      {appointmentId && deleteAction ? (
        <EntityDeleteSection
          kind="appointment"
          id={appointmentId}
          deleteAction={deleteAction}
        />
      ) : null}
    </>
  )
}

function pickAppointmentTypeByMode(
  options: AppointmentTypeOption[],
  resolvedMode: string,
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
