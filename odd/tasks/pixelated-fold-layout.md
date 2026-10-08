# Pixelated fold layout

## Objective
Make the Pixelated dashboard responsive for tall/narrow foldable displays, enlarge its speed readout, and let users choose exactly 3 or 6 visible lower indicators.

## Problem
The Pixelated layout uses a fixed lower-indicator presentation that wastes vertical space on tall/narrow screens and currently permits 9 indicators, despite the requested 3-or-6 choice.

## Scope
- Pixelated dashboard layout and speed sizing only.
- Settings and persisted validation for dashboard indicators.
- Focused regression tests for selection normalization and the layout helper boundary.

## Constraints
- Preserve Pixelated and Minimal as separate themes.
- Reuse existing telemetry; do not add controls, data sources, or unsupported actions.
- Follow Expo SDK 54 documentation.
- No remote operations.

## Delivery
- Strategy: ask-on-risk.
- Forecast: ~260 authored changed lines across one work unit.
- Branch: `feat/pixelated-fold-layout`.

## Tasks
- [x] PXL-01 (delegated): Use the current window aspect ratio to tighten Pixelated spacing on tall/narrow layouts, shrink the battery bar/row gaps, and fit the larger speed value from its measured box without a clipping-prone minimum. Existing telemetry remains unchanged.
- [x] PXL-02 (delegated): Restrict indicator counts to 3 or 6, add explicit Settings count controls, preserve valid IDs, and normalize legacy/invalid persisted IDs to a safe count.

## Progress
- Route: delegated direct. Trigger evidence: changes span multiple non-trivial files; reading and testing require context compression.
- Engram mirror: pending — runtime session identity is unavailable, so no attributed memory write is permitted.
- Expo docs: read the SDK 54 versioned reference before coding; project uses Expo `~54.0.33`.
- TDD: RED observed in `npm test -- --runInBand src/__tests__/constants.test.ts` (6 new behavior tests failed because the helpers did not exist); GREEN observed after implementation (focused suite passed, 24 tests).
- Verification: `npm test -- --runInBand` passed (6 suites, 67 tests); `npx tsc --noEmit` passed; focused ESLint passed with 0 errors and 74 warnings; `npx prettier --check` passed; `git diff --check` passed.
- Runtime/device UI walkthrough: not run; no foldable/simulator runtime was available in this delegated task.
- Work-unit commit: `574f642c1857c9a7e273f3a7d3f75e8661acb032` (`feat(dashboard): optimize Pixelated fold layout and indicator counts`).
- Next step: a foldable/simulator walkthrough remains unverified because no runtime device was available; the parent owns any later review and delivery decision.
