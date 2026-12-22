"use client"

import { PlusCircle } from "lucide-react"

import {
  ClientAnswerKeepButton,
  ClientAnswerLine,
  ClientAnswerUseButton,
} from "@/components/client-background/client-answer-line"
import { InterviewYnLine } from "@/components/client-background/interview-yn-line"
import {
  DetailLine,
  EmptyValue,
  ValueButton,
  ValueLink,
} from "@/components/shared/details"
import { ynLineFromRowClient } from "@/lib/client-background/interview-yn-line"
import type { ClientFieldKey } from "@/lib/client-background/interview-client-fields"
import type { HeldYesNoFieldKey } from "@/lib/client-background/interview-held-taps"
import {
  CLIENT_IN_PERSON,
  CLIENT_SKIPPED,
  clientAnswerFileText,
  clientAnswerText,
} from "@/lib/client-background/client-answer-colour"
import {
  formatStillToAskItems,
  type InterviewSectionRow,
  type StillToAskItem,
} from "@/lib/client-background/interview-section-rows"

/**
 * One read-only row in interview sections 1–10 (Round BR.2, IV-1, FM-9).
 *
 * - Rule (b): detail line with the recorded value as an underlined link, or the empty value.
 * - Rule (a): client self-report line underneath in the 4+2 states.
 * - Taps on Use / Use client's / Keep / Yes / No are held until Confirm (FM-8).
 */
export function InterviewSectionRowView({
  row,
  onOpenSection,
  onClientChoice,
  onYesNoSelect,
  onInlineYesNoSelect,
  disabled = false,
}: {
  row: InterviewSectionRow
  onOpenSection?: () => void
  onClientChoice?: (fieldKey: ClientFieldKey, choice: "used" | "kept") => void
  onYesNoSelect?: (
    fieldKey: HeldYesNoFieldKey,
    value: boolean,
    clientYesNo: boolean | null
  ) => void
  onInlineYesNoSelect?: (key: string, value: boolean) => void
  disabled?: boolean
}) {
  const recorded = row.recordedValue != null ? (
    <span className="whitespace-pre-line break-words">{row.recordedValue}</span>
  ) : (
    <EmptyValue />
  )
  const valueNode = row.href ? (
    <ValueLink href={row.href}>{row.recordedValue ?? "Open claim"}</ValueLink>
  ) : onOpenSection ? (
    <ValueButton
      disabled={disabled}
      ariaLabel={`Edit ${row.label}, ${row.recordedValue ?? "not recorded"}`}
      onClick={onOpenSection}
    >
      {recorded}
    </ValueButton>
  ) : (
    recorded
  )

  if (row.inlineYesNo && onInlineYesNoSelect) {
    const inline = row.inlineYesNo
    const model = ynLineFromRowClient(row.client, inline.recorded)

    return (
      <div className="space-y-1.5 py-2.5">
        <p className="text-xs text-muted-foreground">{row.label}</p>
        <div className="text-sm text-foreground">{recorded}</div>
        {row.note ? (
          <p className="text-xs text-muted-foreground whitespace-pre-wrap">{row.note}</p>
        ) : null}
        <InterviewYnLine
          model={model}
          name={row.label}
          busy={disabled}
          onSelect={(value) => onInlineYesNoSelect(inline.key, value === "yes")}
        />
      </div>
    )
  }

  return (
    <div className="space-y-1.5 pb-2.5">
      <DetailLine label={row.label} value={valueNode} />

      {row.clientInfoLine ? (
        <ClientAnswerLine state="info" text={clientAnswerText(row.clientInfoLine)} />
      ) : null}

      <RowClientLine
        row={row}
        disabled={disabled}
        onClientChoice={onClientChoice}
        onYesNoSelect={onYesNoSelect}
      />
    </div>
  )
}

function RowClientLine({
  row,
  disabled,
  onClientChoice,
  onYesNoSelect,
}: {
  row: InterviewSectionRow
  disabled: boolean
  onClientChoice?: (fieldKey: ClientFieldKey, choice: "used" | "kept") => void
  onYesNoSelect?: (
    fieldKey: HeldYesNoFieldKey,
    value: boolean,
    clientYesNo: boolean | null
  ) => void
}) {
  const { client, yesNo, fieldKey } = row
  if (client.kind === "none") return null

  // Yes / No rows keep the buttons when the client skipped or chose in person.
  if (yesNo && onYesNoSelect) {
    const clientBool =
      client.kind === "empty" || client.kind === "same" || client.kind === "different"
        ? (client.clientYesNo ?? null)
        : null
    return (
      <InterviewYnLine
        model={ynLineFromRowClient(client, yesNo.recorded)}
        name={row.label}
        busy={disabled}
        onSelect={(value) => onYesNoSelect(yesNo.fieldKey, value === "yes", clientBool)}
      />
    )
  }

  if (client.kind === "skipped" || client.kind === "in_person") {
    return (
      <ClientAnswerLine
        state={client.kind}
        text={client.kind === "skipped" ? CLIENT_SKIPPED : CLIENT_IN_PERSON}
      />
    )
  }

  if (client.kind === "same") {
    return <ClientAnswerLine state="matches" text={clientAnswerText(client.label)} />
  }

  if (client.kind === "empty") {
    return (
      <ClientAnswerLine
        state="waiting"
        text={clientAnswerText(client.label)}
        actions={
          fieldKey && onClientChoice ? (
            <ClientAnswerUseButton
              label="Use"
              disabled={disabled}
              ariaLabel={`Use client's answer for ${row.label}: ${client.label}`}
              onClick={() => onClientChoice(fieldKey, "used")}
            />
          ) : null
        }
      />
    )
  }

  return (
    <ClientAnswerLine
      state="different"
      text={clientAnswerFileText(client.label, client.fileLabel)}
      actions={
        fieldKey && onClientChoice ? (
          <>
            <ClientAnswerUseButton
              label="Use client's"
              disabled={disabled}
              ariaLabel={`Use client's answer for ${row.label}: ${client.label}`}
              onClick={() => onClientChoice(fieldKey, "used")}
            />
            <ClientAnswerKeepButton
              disabled={disabled}
              ariaLabel={`Keep what's on file for ${row.label}`}
              onClick={() => onClientChoice(fieldKey, "kept")}
            />
          </>
        ) : null
      }
    />
  )
}

/**
 * Dashed grey button at the end of sections 1–10 gathering unrecorded items
 * with no active client answer (IV-1). Tapping opens the section's form.
 */
export function StillToAskButton({
  items,
  onOpen,
}: {
  items: readonly StillToAskItem[]
  onOpen: () => void
}) {
  if (items.length === 0) return null
  return (
    <div className="pt-2.5">
      <button
        type="button"
        className="flex min-h-11 w-full items-center rounded-md border border-dashed border-muted-foreground/40 px-3 py-2 text-left text-sm text-muted-foreground hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onOpen}
      >
        <span>
          <strong className="font-medium text-foreground">Still to ask:</strong>{" "}
          {formatStillToAskItems(items)}
        </span>
      </button>
    </div>
  )
}

/**
 * One-line empty list control for Emergency contacts and Treating professionals (IV-1):
 * "No emergency contacts · ⊕ Add" / "No treating professionals · ⊕ Add".
 */
export function EmptyListAddRow({
  emptyLabel,
  onAdd,
}: {
  emptyLabel: string
  onAdd: () => void
}) {
  return (
    <div className="py-2.5">
      <button
        type="button"
        className="flex min-h-11 w-full items-center gap-1.5 rounded-sm text-left text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onAdd}
      >
        <span className="italic">{emptyLabel}</span>
        <span aria-hidden>·</span>
        <span className="inline-flex items-center gap-1 font-medium text-primary">
          <PlusCircle className="size-4" aria-hidden />
          Add
        </span>
      </button>
    </div>
  )
}
