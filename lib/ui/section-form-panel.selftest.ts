import assert from "node:assert/strict"

import {
  SECTION_SAVE_HIGHLIGHT_MS,
  discardSectionFormCopy,
  isSectionFormDirty,
  resolveReturnFocusTarget,
  resolveSaveHighlightTarget,
  sectionSaveHighlightClass,
} from "@/lib/ui/section-form-panel"
import { statusColours } from "@/lib/ui/status-colours"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

// --- Dirty check ---
check(
  "identical snapshots are not dirty",
  isSectionFormDirty(
    { firstName: "Tom", bornInAustralia: null, ids: ["p1", "p2"] },
    { firstName: "Tom", bornInAustralia: null, ids: ["p1", "p2"] }
  ),
  false
)

check(
  "different key order with same values is not dirty",
  isSectionFormDirty(
    { a: 1, b: { x: "yes", y: false } },
    { b: { y: false, x: "yes" }, a: 1 }
  ),
  false
)

check(
  "changed string field is dirty",
  isSectionFormDirty({ firstName: "Tom" }, { firstName: "Thomas" }),
  true
)

check(
  "changed nullable boolean is dirty",
  isSectionFormDirty({ bornInAustralia: null }, { bornInAustralia: false }),
  true
)

check(
  "changed array item is dirty",
  isSectionFormDirty(
    { takingMedication: "yes", supervisingProfessionalId: "p1" },
    { takingMedication: "yes", supervisingProfessionalId: "p2" }
  ),
  true
)

check(
  "changed back to saved value is not dirty",
  isSectionFormDirty(
    { takingMedication: "no", supervisingProfessionalId: null },
    { takingMedication: "no", supervisingProfessionalId: null }
  ),
  false
)

// --- Discard copy (FM-13, PN-5) ---
check("discard copy names the form title", discardSectionFormCopy("Personal details"), {
  title: "Discard changes?",
  description: "Your changes to Personal details won't be saved.",
  cancelLabel: "Keep editing",
  confirmLabel: "Discard",
})

check("discard copy for Medical supervision", discardSectionFormCopy("Medical supervision"), {
  title: "Discard changes?",
  description: "Your changes to Medical supervision won't be saved.",
  cancelLabel: "Keep editing",
  confirmLabel: "Discard",
})

// --- Focus return target ---
check(
  "explicit opener ref wins over activeAtOpen and fallback",
  resolveReturnFocusTarget({
    explicitTarget: "row-btn",
    activeAtOpen: "other-btn",
    fallbackTarget: "section-card",
  }),
  "row-btn"
)

check(
  "activeAtOpen used when no explicit target",
  resolveReturnFocusTarget({
    explicitTarget: null,
    activeAtOpen: "edit-btn",
    fallbackTarget: "section-card",
  }),
  "edit-btn"
)

check(
  "fallback used when neither explicit nor activeAtOpen exists",
  resolveReturnFocusTarget({
    explicitTarget: null,
    activeAtOpen: null,
    fallbackTarget: "section-card",
  }),
  "section-card"
)

check(
  "null when no focus target exists",
  resolveReturnFocusTarget({ explicitTarget: null, activeAtOpen: null }),
  null
)

// --- Post-save highlight ---
check(
  "Save highlights section target",
  resolveSaveHighlightTarget({
    closeReason: "save",
    sectionTarget: "section-1",
    openerTarget: "row-phone",
  }),
  "section-1"
)

check(
  "Save falls back to opener when no section target",
  resolveSaveHighlightTarget({
    closeReason: "save",
    sectionTarget: null,
    openerTarget: "row-phone",
  }),
  "row-phone"
)

check(
  "Cancel does not highlight",
  resolveSaveHighlightTarget({
    closeReason: "cancel",
    sectionTarget: "section-1",
    openerTarget: "row-phone",
  }),
  null
)

check(
  "Discard does not highlight",
  resolveSaveHighlightTarget({
    closeReason: "discard",
    sectionTarget: "section-1",
    openerTarget: "row-phone",
  }),
  null
)

check("highlight duration is ~1.5s", SECTION_SAVE_HIGHLIGHT_MS, 1500)
check("active highlight uses statusColours token", sectionSaveHighlightClass(true), statusColours.attention.soft)
check("inactive highlight is empty", sectionSaveHighlightClass(false), "")

console.log("section-form-panel.selftest.ts: ok")
