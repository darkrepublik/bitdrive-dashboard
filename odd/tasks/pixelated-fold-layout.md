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
- [ ] PXL-03 (delegated): Restore only the missing source-controlled Android scaffold/native inputs from the preserved recovery checkout, build a debug APK without release signing, and install/verify it on the explicitly authorized ADB endpoint.

## Progress
- Route: delegated direct. Trigger evidence: changes span multiple non-trivial files; reading and testing require context compression.
- Engram mirror: pending — runtime session identity is unavailable, so no attributed memory write is permitted.
- Expo docs: read the SDK 54 versioned reference before coding; project uses Expo `~54.0.33`.
- TDD: RED observed in `npm test -- --runInBand src/__tests__/constants.test.ts` (6 new behavior tests failed because the helpers did not exist); GREEN observed after implementation (focused suite passed, 24 tests).
- Verification: `npm test -- --runInBand` passed (6 suites, 67 tests); `npx tsc --noEmit` passed; focused ESLint passed with 0 errors and 74 warnings; `npx prettier --check` passed; `git diff --check` passed.
- Runtime/device UI walkthrough: not run; no foldable/simulator runtime was available in this delegated task.
- Work-unit commit: `574f642c1857c9a7e273f3a7d3f75e8661acb032` (`feat(dashboard): optimize Pixelated fold layout and indicator counts`).
- PXL-03 verification: TDD exception — recovery/build/install infrastructure has no meaningful deterministic RED test; prove source restoration, `:app:assembleDebug`, APK metadata/package identity, authorized ADB install, and installed package identity instead.
- PXL-03 restoration: recovered `android/.gitignore`, root Gradle config/wrapper, app ProGuard rules, Android manifests, Kotlin sources, and drawable/layout/mipmap/value/xml resources from `/Users/ronnyr/dev/bitdrive-dashboard-corrupt-20261007`; preserved the active `android/app/build.gradle` after confirming it matched the recovery copy. Excluded `.gradle`, `.cxx`, build outputs, `local.properties`, debug/release keystores, and release signing material. Restored Android inputs were ignored by the root `/android` rule and will be force-added as reproducible source.
- PXL-03 tooling/build: used installed JDK 17 and SDK at `/opt/homebrew/share/android-commandlinetools` (API/build-tools 36, NDK 27.1.12297006); wrapper downloaded Gradle 8.14.3. First build stopped at `:app:validateSigningDebug` because this checkout's debug key was absent. Generated an ephemeral local-only `android/app/debug.keystore` and reran `./gradlew :app:assembleDebug`: `BUILD SUCCESSFUL` (382 actionable tasks; 124 executed, 258 up-to-date). Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk` (222 MB, SHA-256 `9cabe45406e5edf75029bf1c73c8170e6e1cdcb3093874c6d6ce6655c163978a`); `aapt dump badging` reports `com.bitdrive.dashboard`, version `1.0.18`, target SDK 36; `apksigner verify --verbose` succeeds with v2 signing.
- PXL-03 device install: attempted `adb connect 10.0.0.14:41963` twice; both attempts returned `failed to connect`, and endpoint-specific `adb get-state` returned connection reset / device not found. Per scope, did not inspect other devices or retry further. APK installation and on-device package verification remain blocked pending the authorized endpoint becoming reachable.
- PXL-03 work-unit rollback boundary: reverting this Android scaffold commit removes only the restored Android build inputs and the associated PXL-03 task evidence; the pre-existing `android/app/build.gradle` and Pixelated UI commit remain untouched.
- PXL-03 scaffold/build work-unit commit: `e6038688557f1d29be12e27293b20e932c939332` (`build(android): restore debug build scaffold`).
- Next step: install and verify the already-built debug APK when the authorized endpoint is reachable; then close PXL-03. The parent owns review and delivery decisions.
