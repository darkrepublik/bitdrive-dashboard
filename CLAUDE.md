# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project Overview

BitDrive Dashboard is an Expo/React Native app (Expo SDK 54, React Native 0.81, React 19) that provides real-time BLE telemetry monitoring for VESC (Vedder ESC) motor controllers, used in e-skates/e-bikes. The app is **read-only/monitoring only** — it never sends motor control commands, only telemetry polling commands.

## Commands

- `npm run start` — start Expo dev server (use Expo Go or a dev client to test)
- `npm run android` / `npm run ios` — run on device/emulator via Expo
- `npm run web` — run in browser (BLE features fall back to mock mode)
- `npm test` — run Jest test suite (`jest --passWithNoTests`)
- `npm run test:watch` — Jest watch mode
- `npm run test:coverage` — Jest with coverage
- Run a single test file: `npx jest src/__tests__/VescPacket.test.ts`
- `npm run lint` / `npm run lint:fix` — ESLint over `src/**/*.{ts,tsx}`
- `npm run format` — Prettier over `src/**/*.{ts,tsx}`

Tests live in `src/__tests__/` and use `jest-expo` preset (see `jest.config.js`).

## Architecture

### BLE / Protocol layer (`src/ble/`)
- **VescPacket.ts** — Pure encode/decode of the VESC UART protocol: CRC16-CCITT framing (start byte `0x02`/`0x03`, length, payload, CRC, stop byte `0x03`), packet builders (`buildGetValues`, `buildForwardCan`, `buildAlive`, `buildPingCan`), and `parseGetValues` for `COMM_GET_VALUES` (cmdId 4) telemetry payloads.
- **VescBLE.ts** — Singleton `VescBLEManager` (exported as default instance) wrapping `react-native-ble-plx`:
  - Custom base64 <-> Uint8Array conversion (no `atob`/`btoa` in Hermes).
  - Dynamically resolves UART service/characteristic UUIDs across hardware variants (standard VESC, Nordic NUS, HM-10).
  - Reassembles fragmented BLE notifications into complete protocol frames (`reassemblePacket`).
  - Polls one or more ESC IDs on a timer; ESC ID `0` = local controller, others go through `COMM_FORWARD_CAN` (cmdId 33) for CAN-bus multi-ESC setups.
  - Exposes `onValues`/`onFault`/`onConnectionChange`/`onCanScanResults` callbacks that the store wires up.
  - Has exponential-backoff auto-reconnect (unless `disconnect()` was called intentionally).
  - **Mock mode**: if `BleManager` fails to construct (e.g. simulator/web) or device ID starts with `MOCK-`, runs `startMockTelemetry` — a 40-second simulated ride cycle (accel/cruise/brake/idle) feeding realistic `VescValues`, including a periodic simulated fault every ~25-28s.

### State (`src/store/useVescStore.ts`)
Single Zustand store, the hub for all app state:
- `values: Record<escId, VescValues>` and per-ESC circular `history` buffers (`MAX_HISTORY_SAMPLES` = 1200, from `src/utils/constants.ts`).
- `settings: VescSettings` — user-configurable thresholds (temp/current/voltage warning & danger levels), battery pack config (cells, parallel, capacity), units, theme (`dashboard_theme: 'pixelated' | 'gt3'`), language, GPS/G-force toggles. Persisted to `AsyncStorage` under `vesc_settings`, merged with `DEFAULT_SETTINGS` on load (with per-field validation/fallback in `loadSettings`).
- Session tracking: `sessionDistance`, `sessionDuration`, `sessionMaxPower`, `sessionTopSpeed`, plus a 5-minute `rollingHistory5Min` snapshot buffer for range/efficiency calcs. `odo` (lifetime odometer) is persisted to `AsyncStorage` (`vesc_odo`) and throttled to avoid excessive writes.
- Speed is computed from ERPM via `erpmToKmh`/`erpmToSpeed` (`src/utils/speedCalculator.ts`) using `motor_poles`, `gear_ratio`, `wheel_diameter_mm`, unless `use_gps_speed` is enabled (then GPS speed via `expo-location` is used, with jitter filtering).
- G-force tracking via `expo-sensors` Accelerometer with a low-pass filter + deadzone, gated by `use_gforce`/`gforce_only_connected`.
- Haptic alerts (`expo-haptics`) fire on threshold crossings for temp/current — warning vs. danger severity — only for the `activeEscId`.
- `sendWidgetUpdate` pushes throttled (1/sec) telemetry to the Android home-screen widget via `BitDriveNative`.
- Multi-ESC: `polledEscIds` and `activeEscId` control which controller's data drives session/speed/haptics; `setPolledEscIds` auto-corrects `activeEscId` if it's no longer polled.

### Native bridge (`src/native/BitDriveNative.ts`)
Thin wrapper around `NativeModules.BitDriveNative` (Android-only, classic RN module `com.bitdrive.dashboard.BitDriveNativeModule`, registered through `BitDrivePackage` in `MainApplication`; it is NOT an Expo Module, so it is not autolinked). Provides `startBackgroundService`/`stopBackgroundService` (foreground service for background BLE) and `updateWidgetData`. Falls back to a no-op stub on platforms where the native module isn't present (iOS/web), so call sites can call it unconditionally.

### Screens & components (`src/screens/`, `src/components/`)
- **App.tsx** — entry point: loads custom fonts (Inter, JetBrains Mono, Orbitron, Chakra Petch, plus a local `Minecraft.ttf`) with a 10s timeout fallback, handles onboarding (`OnboardingScreen`, gated by `AsyncStorage` key `onboarding_done`), manages dark/light/AMOLED theming for `NavigationContainer`, controls `expo-keep-awake` based on settings, and auto-starts/stops `SessionLogger` recording based on `auto_record_logs` + connection state. Renders a bottom tab navigator: Dashboard, Devices, Logs, Settings.
- **DashboardScreen.tsx** — main telemetry cockpit; supports two visual themes (`pixelated` vs `gt3`, see `Gt3DashboardView.tsx`), `SpeedGauge` (Skia-based animated gauge), `MetricCard`/`DualCard` for individual metrics, `FaultBanner` for decoded VESC fault codes, `EscSelector` for switching the active ESC, `SessionBar` for distance/time summary.
- **DevicesScreen.tsx** — BLE scanner UI, connection management, multi-ESC CAN discovery.
- **LogsScreen.tsx** — stacked `victory-native` charts (speed/current/temp/voltage) plus saved session log management.
- **ErrorBoundary.tsx** — wraps the whole app to catch render errors.

### Session logging (`src/utils/SessionLogger.ts`)
Snapshots telemetry every 500ms in memory; a CSV checkpoint is written to internal app storage (`bitdrive-logs/` via `expo-file-system`) every 15s and on stop, with a matching `vesc_session_history` entry kept up to date so a killed app doesn't lose the in-progress session. "Export CSV" in Logs > History uses `expo-sharing` to let the user save/share the file (e.g. to Downloads).

### Shared constants (`src/utils/constants.ts`)
Single source of truth for battery cell voltage ranges, default settings, history buffer sizes, rolling window timing, and helpers (`calculateBatteryPercentage`, `calculatePackEnergyWh`, `getPackVoltageWarning`/`Danger`). Consumed by the store, dashboard, and gauges — update here rather than duplicating thresholds.

## Conventions

- All app strings should support `en`/`es` via `src/utils/translations.ts` (`settings.language`).
- ESLint config extends `@react-native` with Prettier as an error-level rule; `no-console` and `no-inline-styles` are warnings only. Unused vars prefixed with `_` are allowed.
- When adding native-module-dependent calls, follow `BitDriveNative.ts`'s pattern: provide a no-op fallback so web/iOS builds don't crash.
- BLE/mock-mode code paths must stay in sync — any new telemetry field added to `VescValues`/`parseGetValues` should also be populated in `VescBLE.startMockTelemetry` so the simulator remains representative.
