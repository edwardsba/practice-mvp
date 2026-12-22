"use client"

import Link from "next/link"
import { PlusCircle } from "lucide-react"

import { InterviewYnLine } from "@/components/client-background/interview-yn-line"
import { Button } from "@/components/ui/button"
import type { YnLineModel } from "@/lib/client-background/interview-yn-line"
import type { ClientFieldKey } from "@/lib/client-background/interview-client-fields"
import type { HeldYesNoFieldKey } from "@/lib/client-background/interview-held-taps"
import {
  formatStillToAskItems,
  type InterviewSectionRow,
  type StillToAskItem,
} from "@/lib/client-background/interview-section-rows"
import {
  clientSuggestionRowClass,
  clientUseButtonClass,
  statusColours,
} from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

const valueLineClass =
  "underline decoration-muted-foreground/50 decoration-1 underline-offset-4"

/**
 * One read-only row in interview sections 1–10 (Round BR.2, IV-1, FM-9).
 *
 * - Rule (b): small grey label, then recorded value as an underlined link (or grey italic "Not recorded").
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
  const valueNode =
    row.recordedValue != null ? (
      <span className={cn("whitespace-pre-line break-words", (row.href || onOpenSection) && valueLineClass)}>
        {row.recordedValue}
      </span>
    ) : (
      <span
        className={cn(
          "italic text-muted-foreground",
          (row.href || onOpenSection) && valueLineClass
        )}
      >
        Not recorded
      </span>
    )

  if (row.inlineYesNo && onInlineYesNoSelect) {
    const inline = row.inlineYesNo
    const client = row.client
    const clientBool =
      client.kind === "empty" || client.kind === "same" || client.kind === "different"
        ? (client.clientYesNo ?? null)
        : null
    const tone =
      client.kind === "empty"
        ? "client"
        : client.kind === "same"
          ? "done"
          : client.kind === "different"
            ? "attention"
            : null

    const leftText =
      client.kind === "different"
        ? `Client: ${client.label} · File: ${client.fileLabel}`
        : client.kind === "empty" || client.kind === "same"
          ? `Client: ${client.label}`
          : ""
    const model: YnLineModel = {
      tone,
      leftText,
      clientYesNo: clientBool === true ? "yes" : clientBool === false ? "no" : null,
      recorded: inline.recorded === true ? "yes" : inline.recorded === false ? "no" : null,
      note:
        client.kind === "skipped"
          ? "Client skipped"
          : client.kind === "in_person"
            ? "Client: in person"
            : null,
      needsAnswer: false,
      isClientChange: false,
      noDisabled: false,
    }

    return (
      <div className="space-y-1.5 py-2.5">
        <p className="text-xs text-muted-foreground">{row.label}</p>
        <div className="text-sm text-foreground">{valueNode}</div>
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
    <div className="space-y-1.5 py-2.5">
      <p className="text-xs text-muted-foreground">{row.label}</p>

      {row.href ? (
        <Link
          href={row.href}
          className="flex min-h-11 w-full items-center rounded-sm text-left text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {row.recordedValue ?? "Open claim"}
        </Link>
      ) : onOpenSection ? (
        <button
          type="button"
          className="flex min-h-11 w-full items-center rounded-sm text-left text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Edit ${row.label}, ${row.recordedValue ?? "not recorded"}`}
          onClick={onOpenSection}
        >
          {valueNode}
        </button>
      ) : (
        <div className="flex min-h-11 items-center text-sm text-foreground">{valueNode}</div>
      )}

      {row.clientInfoLine ? (
        <p className={cn("px-2.5 py-1.5 text-xs", statusColours.client.soft)}>
          Client: {row.clientInfoLine}
        </p>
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

  if (client.kind === "skipped") {
    return (
      <p className={cn("px-2.5 py-1.5 text-xs", statusColours.neutral.soft)}>
        Client skipped
      </p>
    )
  }

  if (client.kind === "in_person") {
    return (
      <p className={cn("px-2.5 py-1.5 text-xs", statusColours.neutral.soft)}>
        Client: in person
      </p>
    )
  }

  // Yes / No question rows use inline Yes / No buttons (held until Confirm).
  if (yesNo && onYesNoSelect) {
    const tone =
      client.kind === "empty"
        ? "client"
        : client.kind === "same"
          ? "done"
          : "attention"
    const leftText =
      client.kind === "different"
        ? `Client: ${client.label} · File: ${client.fileLabel}`
        : `Client: ${client.label}`
    const clientBool = client.clientYesNo ?? null

    const model: YnLineModel = {
      tone,
      leftText,
      clientYesNo: clientBool === true ? "yes" : clientBool === false ? "no" : null,
      recorded: yesNo.recorded === true ? "yes" : yesNo.recorded === false ? "no" : null,
      note: null,
      needsAnswer: false,
      isClientChange: false,
      noDisabled: false,
    }
    return (
      <InterviewYnLine
        model={model}
        name={row.label}
        busy={disabled}
        onSelect={(value) => onYesNoSelect(yesNo.fieldKey, value === "yes", clientBool)}
      />
    )
  }

  if (client.kind === "same") {
    return (
      <p className={cn("px-2.5 py-1.5 text-xs", statusColours.done.soft)}>
        Client: {client.label}
      </p>
    )
  }

  if (client.kind === "empty") {
    return (
      <div className={clientSuggestionRowClass}>
        <p className={cn("min-w-0 break-words text-xs", statusColours.client.text)}>
          Client: {client.label}
        </p>
        {fieldKey && onClientChoice ? (
          <button
            type="button"
            className={clientUseButtonClass}
            disabled={disabled}
            aria-label={`Use client's answer for ${row.label}: ${client.label}`}
            onClick={() => onClientChoice(fieldKey, "used")}
          >
            Use
          </button>
        ) : null}
      </div>
    )
  }

  // Yellow: Client differs from file ("Client: … · File: …" with Use client's and Keep).
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5",
        statusColours.attention.soft
      )}
    >
      <p className={cn("min-w-0 flex-1 break-words text-xs", statusColours.attention.text)}>
        Client: {client.label} · File: {client.fileLabel}
      </p>
      {fieldKey && onClientChoice ? (
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className={clientUseButtonClass}
            disabled={disabled}
            aria-label={`Use client's answer for ${row.label}: ${client.label}`}
            onClick={() => onClientChoice(fieldKey, "used")}
          >
            Use client&apos;s
          </button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0 px-3"
            disabled={disabled}
            aria-label={`Keep what's on file for ${row.label}`}
            onClick={() => onClientChoice(fieldKey, "kept")}
          >
            Keep
          </Button>
        </div>
      ) : null}
    </div>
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
