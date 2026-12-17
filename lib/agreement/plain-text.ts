import { createHash } from "node:crypto"

import type { AgreementBlock, AgreementRun } from "@/lib/agreement/types"

function runsText(runs: AgreementRun[]): string {
  return runs.map((run) => run.text).join("")
}

/** Plain-text form of the agreement blocks: one line per heading, paragraph or list item. */
export function agreementPlainText(blocks: AgreementBlock[]): string {
  const lines: string[] = []
  for (const block of blocks) {
    if (block.type === "heading") {
      lines.push(block.text)
    } else if (block.type === "paragraph") {
      lines.push(runsText(block.runs))
    } else {
      for (const item of block.items) {
        lines.push(`- ${runsText(item)}`)
      }
    }
  }
  return lines.join("\n")
}

/** SHA-256 hex of the UTF-8 plain text. */
export function agreementFingerprint(blocks: AgreementBlock[]): string {
  return createHash("sha256").update(agreementPlainText(blocks), "utf8").digest("hex")
}
