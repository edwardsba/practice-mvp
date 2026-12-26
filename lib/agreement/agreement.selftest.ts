import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { withAgreementStep } from "@/lib/agreement/chain"
import { answerThis } from "@/lib/ui/message-words"
import { agreementCardModel } from "@/lib/agreement/card-state"
import {
  agreementAcceptedFilenameDate,
  formatAgreementAcceptedAt,
} from "@/lib/agreement/format"
import {
  AGREEMENT_PDF_DRAFT_BANNER,
  generateAgreementPdf,
} from "@/lib/agreement/generate-agreement-pdf"
import { agreementPdfDownloadErrorResponse } from "@/lib/agreement/pdf-download-error"
import { agreementFingerprint } from "@/lib/agreement/plain-text"
import { agreementVersionMatchesCurrent } from "@/lib/agreement/version-check"
import {
  AGREEMENT_V1_BLOCKS,
  AGREEMENT_V1_FINGERPRINT,
} from "@/lib/agreement/versions/v1"
import { clientPrimarySubmitLabel } from "@/lib/assessments/client-submit-label"
import { parseFormListConfig } from "@/lib/assessments/form-lists"
import {
  validateAnswers,
  type FormElement,
} from "@/lib/assessments/form-rules"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

// 1. Fingerprint
assert.equal(AGREEMENT_V1_BLOCKS.length, 44, "v1 has 44 blocks")
check(
  "v1 fingerprint",
  agreementFingerprint(AGREEMENT_V1_BLOCKS),
  AGREEMENT_V1_FINGERPRINT
)

// 2. Migration 0114 holds the same fingerprint and blocks
const migration = readFileSync(
  resolve(__dirname, "../../db/migrations/0114_agreement.sql"),
  "utf8"
)
assert.ok(
  migration.includes(AGREEMENT_V1_FINGERPRINT),
  "migration holds v1 fingerprint"
)
const bodyLine = migration
  .split("\n")
  .find((line) => line.includes("'[{") && line.includes("About this agreement"))
assert.ok(bodyLine, "migration embeds body_json")
const sqlLiteral = bodyLine!.trim().replace(/,$/, "").replace(/^'/, "").replace(/'::jsonb$/, "")
const migrationBlocks = JSON.parse(sqlLiteral.replace(/''/g, "'"))
assert.deepEqual(
  migrationBlocks,
  AGREEMENT_V1_BLOCKS,
  "migration blocks match v1.ts"
)
console.log("ok — migration 0114 fingerprint and blocks")

// 3. withAgreementStep
check(
  "INTAKE needed",
  withAgreementStep(["INTAKE"], true),
  ["INTAKE", "AGREEMENT"]
)
check("INTAKE not needed", withAgreementStep(["INTAKE"], false), ["INTAKE"])
check(
  "AGREEMENT+INTAKE needed",
  withAgreementStep(["AGREEMENT", "INTAKE"], true),
  ["INTAKE", "AGREEMENT"]
)
check(
  "AGREEMENT+INTAKE not needed",
  withAgreementStep(["AGREEMENT", "INTAKE"], false),
  ["INTAKE", "AGREEMENT"]
)
check(
  "PHQ9+INTAKE needed",
  withAgreementStep(["PHQ9", "INTAKE"], true),
  ["PHQ9", "INTAKE", "AGREEMENT"]
)
check(
  "AGREEMENT alone needed",
  withAgreementStep(["AGREEMENT"], true),
  ["AGREEMENT"]
)
check(
  "AGREEMENT alone not needed",
  withAgreementStep(["AGREEMENT"], false),
  ["AGREEMENT"]
)
check(
  "AGREEMENT+PHQ9 needed",
  withAgreementStep(["AGREEMENT", "PHQ9"], true),
  ["PHQ9", "AGREEMENT"]
)
check(
  "AGREEMENT+PHQ9 not needed",
  withAgreementStep(["AGREEMENT", "PHQ9"], false),
  ["PHQ9", "AGREEMENT"]
)
check(
  "PHQ9+GAD7 needed unchanged",
  withAgreementStep(["PHQ9", "GAD7"], true),
  ["PHQ9", "GAD7"]
)

// 4. requiredMessage
const tickElement: FormElement = {
  elementKey: "ag_accept",
  elementType: "tick",
  questionText: "I have read this agreement and I accept it.",
  groupLabel: null,
  subgroupLabel: null,
  displayOrder: 1,
  isRequired: true,
  parentElementKey: null,
  showWhen: null,
  requiredGroupKey: null,
  helpText: null,
  options: [],
  listConfig: parseFormListConfig({
    requiredMessage: "Tick the box to accept the agreement.",
  }),
}
const tickErrors = validateAnswers([tickElement], {})
check("tick missing message", tickErrors, [
  {
    elementKey: "ag_accept",
    message: "Tick the box to accept the agreement.",
  },
])

const plainRequired: FormElement = {
  elementKey: "plain",
  elementType: "short_text",
  questionText: "Name",
  groupLabel: null,
  subgroupLabel: null,
  displayOrder: 1,
  isRequired: true,
  parentElementKey: null,
  showWhen: null,
  requiredGroupKey: null,
  helpText: null,
  options: [],
}
check("default required message", validateAnswers([plainRequired], {}), [
  { elementKey: "plain", message: answerThis() },
])

// 5. Button label
check("later step", clientPrimarySubmitLabel(true), "Next Page →")
check("last step", clientPrimarySubmitLabel(false), "Submit")

// 6. Card state
const acceptedAt = new Date("2026-12-17T21:21:00Z")
check(
  "needed no acceptance",
  agreementCardModel({
    currentVersionNumber: 1,
    currentIsDraft: true,
    currentAccepted: false,
    latestAcceptance: null,
  }),
  {
    status: "needed",
    primaryLine: "Version 1 not accepted yet · Draft, for testing only",
    secondaryLine: null,
    showSend: true,
    showDownload: false,
    downloadAcceptanceId: null,
  }
)

const acceptedModel = agreementCardModel({
  currentVersionNumber: 1,
  currentIsDraft: false,
  currentAccepted: true,
  latestAcceptance: {
    agreementAcceptanceId: "acc-1",
    versionNumber: 1,
    acceptedAt,
  },
})
assert.ok(acceptedModel)
check("accepted status", acceptedModel!.status, "accepted")
assert.ok(acceptedModel!.primaryLine.startsWith("Version 1, 18 Dec 2026"))
check("accepted download", acceptedModel!.showDownload, true)
check("accepted send", acceptedModel!.showSend, false)

const olderModel = agreementCardModel({
  currentVersionNumber: 2,
  currentIsDraft: false,
  currentAccepted: false,
  latestAcceptance: {
    agreementAcceptanceId: "acc-old",
    versionNumber: 1,
    acceptedAt,
  },
})
assert.ok(olderModel)
check("older needed", olderModel!.status, "needed")
check(
  "older primary",
  olderModel!.primaryLine,
  "Version 2 not accepted yet"
)
assert.ok(
  olderModel!.secondaryLine?.startsWith("Version 1 accepted 18 Dec 2026")
)
check("older send+download", [olderModel!.showSend, olderModel!.showDownload], [
  true,
  true,
])

check("no current → no card", agreementCardModel(null), null)

// 7. Version check
check(
  "version match",
  agreementVersionMatchesCurrent("ver-1", "ver-1"),
  { ok: true }
)
check(
  "version different",
  agreementVersionMatchesCurrent("ver-old", "ver-1"),
  { ok: false, reload: true }
)
check(
  "version missing",
  agreementVersionMatchesCurrent(undefined, "ver-1"),
  { ok: false, reload: true }
)
check(
  "version not text",
  agreementVersionMatchesCurrent(12, "ver-1"),
  { ok: false, reload: true }
)

// 8 + 9. PDF + accepted datetime
check(
  "accepted datetime",
  formatAgreementAcceptedAt(acceptedAt),
  "18 Dec 2026, 8:21 am AEDT"
)
check(
  "filename date",
  agreementAcceptedFilenameDate(acceptedAt),
  "2026-12-18"
)

check(
  "missing acceptance → 404",
  agreementPdfDownloadErrorResponse({ kind: "not_found" }),
  { status: 404, error: "Not found." }
)
check(
  "pdf failed → 500",
  agreementPdfDownloadErrorResponse({ kind: "pdf_failed" }),
  {
    status: 500,
    error: "The PDF couldn't be made. Please try again.",
  }
)

async function runPdfChecks() {
  const full = await generateAgreementPdf({
    practiceName: "Test Practice",
    title: "Client agreement",
    versionNumber: 1,
    isDraft: true,
    blocks: AGREEMENT_V1_BLOCKS,
    acceptance: {
      acceptedName: "Test Person",
      acceptedAt,
      acceptanceId: "00000000-0000-4000-8000-000000000001",
      bodySha256: AGREEMENT_V1_FINGERPRINT,
    },
  })
  assert.ok(full.buffer.toString("utf8", 0, 4) === "%PDF", "PDF magic")
  check("v1 PDF page count after footers", full.pageChrome.length, 4)
  assert.ok(
    full.pageChrome.every(
      (page) => page.draftBanner === AGREEMENT_PDF_DRAFT_BANNER
    ),
    "draft banner on every page"
  )
  console.log("ok — draft PDF chrome")

  const short = await generateAgreementPdf({
    practiceName: "Test Practice",
    title: "Client agreement",
    versionNumber: 1,
    isDraft: false,
    blocks: [
      {
        type: "paragraph",
        runs: [{ text: "A short agreement for one page." }],
      },
    ],
    acceptance: {
      acceptedName: "Test Person",
      acceptedAt,
      acceptanceId: "00000000-0000-4000-8000-000000000002",
      bodySha256: AGREEMENT_V1_FINGERPRINT,
    },
  })
  check("short non-draft PDF page count", short.pageChrome.length, 1)
  assert.ok(
    short.pageChrome.every((page) => page.draftBanner === null),
    "no draft banner when not draft"
  )
  console.log("ok — non-draft PDF chrome")
}

runPdfChecks()
  .then(() => {
    console.log("agreement.selftest.ts: ok")
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
