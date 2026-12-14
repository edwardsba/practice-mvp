/**
 * PG-1: current section from scroll positions (one-page long forms).
 */

import assert from "node:assert/strict"

import {
  currentSectionFromPositions,
  currentSectionFromViewport,
} from "@/lib/section-current"

function check(label: string, actual: unknown, expected: unknown) {
  assert.equal(actual, expected, label)
}

const tops = [120, 600, 1100, 1600] as const

check(
  "top of page → first",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 0,
    viewportHeight: 700,
    documentHeight: 2400,
  }),
  0
)

check(
  "look line still above first section top → first",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 10,
    viewportHeight: 700,
    documentHeight: 2400,
  }),
  0
)

check(
  "mid-scroll → section under the header",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 520,
    viewportHeight: 700,
    documentHeight: 2400,
  }),
  1
)

check(
  "further mid-scroll → third section",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 1020,
    viewportHeight: 700,
    documentHeight: 2400,
  }),
  2
)

check(
  "tapped chip wins while pinned (even at top)",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 0,
    viewportHeight: 700,
    documentHeight: 2400,
    pinnedIndex: 3,
  }),
  3
)

check(
  "pin ignored when out of range → derive from scroll",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 520,
    viewportHeight: 700,
    documentHeight: 2400,
    pinnedIndex: 99,
  }),
  1
)

check(
  "after pin cleared, mid-scroll wins again",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 520,
    viewportHeight: 700,
    documentHeight: 2400,
    pinnedIndex: null,
  }),
  1
)

check(
  "bottom of page → last on screen",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 1700,
    viewportHeight: 700,
    documentHeight: 2400,
  }),
  3
)

check(
  "bottom with only later sections on screen → last of those",
  currentSectionFromPositions({
    sectionTops: [100, 2000, 2800],
    headerHeight: 80,
    scrollY: 2500,
    viewportHeight: 700,
    documentHeight: 3200,
  }),
  2
)

check(
  "single section → 0",
  currentSectionFromPositions({
    sectionTops: [200],
    headerHeight: 80,
    scrollY: 400,
    viewportHeight: 700,
    documentHeight: 1200,
  }),
  0
)

check(
  "empty tops → 0",
  currentSectionFromPositions({
    sectionTops: [],
    headerHeight: 80,
    scrollY: 0,
    viewportHeight: 700,
    documentHeight: 700,
  }),
  0
)

// Short page (everything fits — e.g. folded interview): never use the bottom rule.
const shortTops = [100, 160, 220, 280, 340, 400, 460, 520, 580] as const
check(
  "page fits on screen, top → first section",
  currentSectionFromPositions({
    sectionTops: shortTops,
    headerHeight: 96,
    scrollY: 0,
    viewportHeight: 900,
    documentHeight: 700,
  }),
  0
)

check(
  "page fits on screen, pinned chip 5 → 5",
  currentSectionFromPositions({
    sectionTops: shortTops,
    headerHeight: 96,
    scrollY: 0,
    viewportHeight: 900,
    documentHeight: 700,
    pinnedIndex: 5,
  }),
  5
)

check(
  "page fits on screen, after pin clears → section under header (first)",
  currentSectionFromPositions({
    sectionTops: shortTops,
    headerHeight: 96,
    scrollY: 0,
    viewportHeight: 900,
    documentHeight: 700,
    pinnedIndex: null,
  }),
  0
)

check(
  "long page at the very bottom → last on screen (unchanged)",
  currentSectionFromPositions({
    sectionTops: tops,
    headerHeight: 96,
    scrollY: 1700,
    viewportHeight: 700,
    documentHeight: 2400,
  }),
  3
)

// PG.2: top-quarter look line = scrollY + headerHeight + (viewportHeight - headerHeight) * 0.25
// headerHeight = 100, viewportHeight = 500 → visible = 400, quarter = 100.
// At scrollY = 200, look line = 200 + 100 + 100 = 400.
check(
  "PG.2 threshold: section top just below look line (401 > 400) → still previous section",
  currentSectionFromPositions({
    sectionTops: [100, 401, 900],
    headerHeight: 100,
    scrollY: 200,
    viewportHeight: 500,
    documentHeight: 2000,
  }),
  0
)

check(
  "PG.2 threshold: section top exactly on look line (400 <= 400) → switches to next section",
  currentSectionFromPositions({
    sectionTops: [100, 400, 900],
    headerHeight: 100,
    scrollY: 200,
    viewportHeight: 500,
    documentHeight: 2000,
  }),
  1
)

check(
  "PG.2 threshold: section top just above look line (399 <= 400) → next section",
  currentSectionFromPositions({
    sectionTops: [100, 399, 900],
    headerHeight: 100,
    scrollY: 200,
    viewportHeight: 500,
    documentHeight: 2000,
  }),
  1
)

check(
  "scrolled into section 2 of 4 with a sticky header gives index 1",
  currentSectionFromViewport({
    sectionTops: [-200, 180, 520, 860],
    headerHeight: 96,
    viewportHeight: 700,
    atBottom: false,
  }),
  1
)

check(
  "scrolled to the bottom gives the last section",
  currentSectionFromViewport({
    sectionTops: [-900, -520, -180, 40],
    headerHeight: 96,
    viewportHeight: 700,
    atBottom: true,
  }),
  3
)

check(
  "pinned, then cleared, then scrolled to the last section gives the last index",
  (() => {
    const pinned = currentSectionFromViewport({
      sectionTops: [-40, 220, 480, 760],
      headerHeight: 96,
      viewportHeight: 700,
      atBottom: false,
      pinnedIndex: 1,
    })
    if (pinned !== 1) return pinned
    return currentSectionFromViewport({
      sectionTops: [-900, -520, -180, 40],
      headerHeight: 96,
      viewportHeight: 700,
      atBottom: true,
      pinnedIndex: null,
    })
  })(),
  3
)

console.log("section-current.selftest.ts: ok")
