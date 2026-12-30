"use client"

import { emptyList, SAVING } from "@/lib/ui/message-words"
import { useActionState, useEffect, useId, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { usePageMove } from "@/components/shared/leaving"
import { createPracticeInline } from "@/app/practice/actions"
import { EmptyLine } from "@/components/shared/messages"
import {
  upsertMembership,
  deleteMembership,
  type AvailabilityBlockInput,
  type MembershipFormState,
} from "@/lib/actions/practitioner-practice"
import { TimeField } from "@/components/shared/date-fields"
import {
  LockedField,
  SelectField,
  SingleChoiceField,
  TextField,
} from "@/components/shared/fields"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { AddButton, Button, ButtonRow, RemoveEntry } from "@/components/shared/buttons"
import { SidePanel } from "@/components/shared/side-panel"
import {
  CardGroup,
  SectionCard,
  SectionCards,
} from "@/components/shared/section-card"
import { Label } from "@/components/ui/label"
import {
  DAY_OF_WEEK_NAMES,
  AVAILABILITY_MODES,
  AVAILABILITY_MODE_LABELS,
} from "@/lib/practitioner/format"
import { SaveForm } from "@/components/shared/save-form"
import { formatTimeForInput } from "@/lib/dates/time"

type PracticeOption = {
  practiceId: string
  practiceName: string
}

type MembershipInitialValues = {
  membershipId?: string
  practiceId?: string
  practiceName?: string
  role?: string | null
  medicareProviderNumber?: string | null
  availabilityBlocks?: AvailabilityBlockInput[]
}

function emptyBlock(): AvailabilityBlockInput {
  return {
    dayOfWeek: 0,
    startTime: "09:00",
    endTime: "17:00",
    mode: "both",
  }
}

export function MembershipForm({
  practices,
  initialValues,
  timeIntervalMinutes,
}: {
  practices: PracticeOption[]
  initialValues?: MembershipInitialValues
  timeIntervalMinutes: number
}) {
  const router = useRouter()
  const move = usePageMove()
  const isEditing = Boolean(initialValues?.membershipId)
  const boundAction = upsertMembership.bind(null, initialValues?.membershipId)
  const [state, formAction, pending] = useActionState(
    boundAction,
    {} as MembershipFormState,
  )

  const [practiceOptions, setPracticeOptions] = useState(practices)
  const [selectedPracticeId, setSelectedPracticeId] = useState(
    initialValues?.practiceId ?? practices[0]?.practiceId ?? "",
  )
  const [showCreatePractice, setShowCreatePractice] = useState(false)
  const [blocks, setBlocks] = useState<AvailabilityBlockInput[]>(
    initialValues?.availabilityBlocks?.map((block) => ({
      ...block,
      startTime: formatTimeForInput(block.startTime),
      endTime: formatTimeForInput(block.endTime),
    })) ?? [],
  )

  useEffect(() => {
    if (state.success) {
      move.saved("/practitioner")
      router.refresh()
    }
  }, [state.success, router, move])

  function updateBlock(
    index: number,
    field: keyof AvailabilityBlockInput,
    value: string | number,
  ) {
    setBlocks((current) =>
      current.map((block, blockIndex) =>
        blockIndex === index ? { ...block, [field]: value } : block,
      ),
    )
  }

  function removeBlock(index: number) {
    setBlocks((current) =>
      current.filter((_, blockIndex) => blockIndex !== index),
    )
  }

  return (
    <SectionCards>
      {showCreatePractice && !isEditing && typeof document !== "undefined"
        ? createPortal(
        <CreatePracticePanel
          onCreated={(practice) => {
            setPracticeOptions((current) => [...current, practice])
            setSelectedPracticeId(practice.practiceId)
            setShowCreatePractice(false)
          }}
          onClose={() => setShowCreatePractice(false)}
        />,
            document.body,
          )
        : null}

      <SectionCard
        title={
          <>
            {isEditing ? "Edit practice membership" : "Add practice membership"}
          </>
        }
      >
        <SaveForm action={formAction} className="space-y-6">
          <input
            type="hidden"
            name="availability_blocks"
            value={JSON.stringify(blocks)}
          />

          <div className="space-y-2">
            {isEditing ? (
              <LockedField
                id="practice_id"
                label="Practice"
                value={initialValues?.practiceName ?? ""}
              />
            ) : (
              <>
                <Label htmlFor="practice_id">Practice</Label>
                <div className="space-y-3">
                  <SelectField
                    id="practice_id"
                    name="practice_id"
                    label="Practice"
                    hideLabel
                    required={!showCreatePractice}
                    value={selectedPracticeId}
                    onChange={setSelectedPracticeId}
                    disabled={
                      showCreatePractice || practiceOptions.length === 0
                    }
                    action={
                      <Button kind="secondary" type="button" onClick={() =>
                          setShowCreatePractice((current) => !current)
                        }
                      >
                        Create new practice
                      </Button>
                    }
                  >
                    {practiceOptions.length === 0 ? (
                      <option value="">No practices available</option>
                    ) : (
                      practiceOptions.map((practice) => (
                        <option
                          key={practice.practiceId}
                          value={practice.practiceId}
                        >
                          {practice.practiceName}
                        </option>
                      ))
                    )}
                  </SelectField>
                </div>
              </>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="role"
              name="role"
              label="Role"
              placeholder="Principal Psychologist"
              defaultValue={initialValues?.role ?? ""}
            />
            <TextField
              id="medicare_provider_number"
              name="medicare_provider_number"
              label="Medicare provider number"
              defaultValue={initialValues?.medicareProviderNumber ?? ""}
            />
          </div>

          <div className="space-y-3">
            <Label>Availability blocks</Label>

            {blocks.length === 0 ? (
              <EmptyLine>{emptyList("availability blocks")}</EmptyLine>
            ) : (
              <div className="space-y-3">
                {blocks.map((block, index) => (
                  <CardGroup key={index}>
                    <div className="grid min-w-0 gap-3 sm:grid-cols-[1.2fr_1fr_1fr_1fr]">
                      <SelectField
                        id={`availability_day_${index}`}
                        label="Day"
                        value={String(block.dayOfWeek)}
                        includeEmpty={false}
                        onChange={(next) =>
                          updateBlock(index, "dayOfWeek", Number(next))
                        }
                        options={DAY_OF_WEEK_NAMES.map((day, dayIndex) => ({
                          value: String(dayIndex),
                          label: day,
                        }))}
                      />
                      <TimeField
                        id={`availability_start_${index}`}
                        label="Start time"
                        value={block.startTime}
                        intervalMinutes={timeIntervalMinutes}
                        span="day"
                        required
                        onChange={(startTime) =>
                          updateBlock(index, "startTime", startTime)
                        }
                      />
                      <TimeField
                        id={`availability_end_${index}`}
                        label="End time"
                        value={block.endTime}
                        intervalMinutes={timeIntervalMinutes}
                        span="day"
                        required
                        onChange={(endTime) =>
                          updateBlock(index, "endTime", endTime)
                        }
                      />
                      <SingleChoiceField
                        id={`availability_mode_${index}`}
                        label="Mode"
                        value={block.mode}
                        required
                        clearable={false}
                        onChange={(mode) =>
                          updateBlock(
                            index,
                            "mode",
                            mode as AvailabilityBlockInput["mode"],
                          )
                        }
                        options={AVAILABILITY_MODES.map((mode) => ({
                          value: mode,
                          label: AVAILABILITY_MODE_LABELS[mode],
                        }))}
                      />
                    </div>
                    <RemoveEntry entry="availability block" onClick={() => removeBlock(index)} />
                  </CardGroup>
                ))}
              </div>
            )}
            <AddButton
              onClick={() =>
                setBlocks((current) => [...current, emptyBlock()])
              }
            >
              + Add availability block
            </AddButton>
          </div>

          

          <ButtonRow
          error={state.error}
        main={
          <Button kind="main" type="submit" pending={pending} pendingWords={SAVING}>
          Save
            </Button>
        }
        secondary={
          <>
          <Button kind="secondary" href="/practitioner">Cancel</Button>
          </>
        }
      />
        </SaveForm>
      </SectionCard>

      {isEditing && initialValues?.membershipId ? (
        <EntityDeleteSection
          kind="membership"
          id={initialValues.membershipId!}
          deleteAction={async () => {
            const result = await deleteMembership(initialValues.membershipId!)
            if (result?.error) return { error: result.error }
          }}
        />
      ) : null}
    </SectionCards>
  )
}

function CreatePracticePanel({
  onCreated,
  onClose,
}: {
  onCreated: (practice: PracticeOption) => void
  onClose: () => void
}) {
  const formId = useId()
  const [practiceName, setPracticeName] = useState("")
  const [timezone, setTimezone] = useState("Australia/Sydney")
  const [createState, createAction, createPending] = useActionState(
    createPracticeInline,
    {},
  )

  useEffect(() => {
    if (createState.practiceId && createState.practiceName) {
      onCreated({
        practiceId: createState.practiceId,
        practiceName: createState.practiceName,
      })
    }
    // The open panel owns this callback for one create.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createState.practiceId, createState.practiceName])

  if (typeof document === "undefined") return null

  return (
    <SidePanel
      title="Create new practice"
      dirty={Boolean(practiceName.trim()) || timezone !== "Australia/Sydney"}
      saving={createPending}
      error={createState.error}
      onDismiss={onClose}
    >
      <SaveForm id={formId} action={createAction} className="space-y-4">
        <TextField
          id="inline_practice_name"
          name="practice_name"
          label="Practice name"
          required
          value={practiceName}
          onChange={setPracticeName}
        />
        <TextField
          id="inline_timezone"
          name="timezone"
          label="Timezone"
          value={timezone}
          onChange={setTimezone}
        />
        <ButtonRow
          pending={createPending}
          error={createState.error}
          main={
            <Button kind="main" type="submit" pending={createPending} pendingWords={SAVING}>
              Create practice
            </Button>
          }
          secondary={
            <Button kind="secondary" type="button" onClick={onClose}>
              Cancel
            </Button>
          }
        />
      </SaveForm>
    </SidePanel>
  )
}
