"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { XIcon } from "lucide-react"

import { createPracticeInline } from "@/app/practice/actions"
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
import { AddButton, Button, ButtonRow, IconButton } from "@/components/shared/buttons"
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

function formatTimeInput(time: string): string {
  return time.slice(0, 5)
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
      startTime: formatTimeInput(block.startTime),
      endTime: formatTimeInput(block.endTime),
    })) ?? [],
  )

  const [createState, createAction, createPending] = useActionState(
    createPracticeInline,
    {},
  )

  useEffect(() => {
    if (state.success) {
      router.push("/practitioner")
      router.refresh()
    }
  }, [state.success, router])

  useEffect(() => {
    if (createState.practiceId && createState.practiceName) {
      setPracticeOptions((current) => [
        ...current,
        {
          practiceId: createState.practiceId!,
          practiceName: createState.practiceName!,
        },
      ])
      setSelectedPracticeId(createState.practiceId)
      setShowCreatePractice(false)
    }
  }, [createState.practiceId, createState.practiceName])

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
      {showCreatePractice && !isEditing ? (
        <SectionCard title="Create new practice">
          <form action={createAction} className="space-y-4">
            <TextField
              id="inline_practice_name"
              name="practice_name"
              label="Practice name"
              required
            />
            <TextField
              id="inline_timezone"
              name="timezone"
              label="Timezone"
              defaultValue="Australia/Sydney"
            />
            {createState.error ? (
              <p className="text-sm text-destructive" role="alert">
                {createState.error}
              </p>
            ) : null}
            <ButtonRow
        main={
          <Button kind="main" type="submit" disabled={createPending}>
                {createPending ? "Creating…" : "Create practice"}
              </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" onClick={() => setShowCreatePractice(false)}
              >
                Cancel
              </Button>
          </>
        }
      />
          </form>
        </SectionCard>
      ) : null}

      <SectionCard
        title={
          <>
            {isEditing ? "Edit practice membership" : "Add practice membership"}
          </>
        }
      >
        <form action={formAction} className="space-y-6">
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
                        {showCreatePractice
                          ? "Cancel new practice"
                          : "Create new practice"}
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
            <div className="flex items-center justify-between">
              <Label>Availability blocks</Label>
              <AddButton
                onClick={() =>
                  setBlocks((current) => [...current, emptyBlock()])
                }
              >
                + Add availability block
              </AddButton>
            </div>

            {blocks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No availability blocks added yet.
              </p>
            ) : (
              <div className="space-y-3">
                {blocks.map((block, index) => (
                  <CardGroup key={index}>
                    <div className="grid min-w-0 gap-3 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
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
                      <div className="flex min-w-0 items-end">
                        <IconButton name="Remove availability block" onClick={() => removeBlock(index)}>
                          <XIcon />
                        </IconButton>
                      </div>
                    </div>
                  </CardGroup>
                ))}
              </div>
            )}
          </div>

          {state.error ? (
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          ) : null}

          <ButtonRow
        main={
          <Button kind="main" type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
        }
        secondary={
          <>
          <Button kind="secondary" href="/practitioner">Cancel</Button>
          </>
        }
      />
        </form>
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
