# Low-power mode (phase 1, JS only)
Objective: reduce battery use of the dashboard on the phone (LTPO display, BLE polling, UI rendering).
Branch: feat/low-power-mode. Delivery: single-pr. Test runner: `npx jest`, types: `npx tsc --noEmit`.
Native refresh-rate hint (Android `preferredRefreshRate`) is OUT of scope: the Kotlin sources are not in this checkout (`.android_backup/` absent). Pending.

## Specs
- S1: Setting `low_power_mode`: `auto` (default) | `on` | `off`. Auto turns on with the OS battery saver or battery below 20 %.
- S2: Low-power active: BLE telemetry polling 5 Hz instead of 10 Hz; dashboard values sampled at 10 updates/s.
- S3: Low-power active: progress animations snap instead of springing; the connection pulse loop stops; background forced to pure black.
- S4: Monochrome palette: NOT in phase 1 (123 hardcoded colors across 3 files need a token refactor). Pending decision.
- S5: Manual choice in Settings with three options; the choice persists and is included in the full-save path.

## Tasks
- T1 (S1): `src/utils/lowPower.ts` pure decision + constants. Tests: `src/__tests__/lowPower.test.ts`. Route: inline.
- T2 (S1,S5): store field, Settings selector, translations EN/ES. Route: inline.
- T3 (S1,S2): OS monitor hook, live polling update, DevicesScreen rate. Route: inline.
- T4 (S2): `useThrottledValue` + DashboardScreen wiring. Tests: `src/__tests__/useThrottledValue.test.ts`. Route: inline.
- T5 (S3): snap animations (DualCard, SpeedGauge, Gt3DashboardView), pulse loop stop, black background. Route: inline.

## Log
- L1 (user, verbatim): "Puedes revisar que opciones tenemos de implementar alguna función que sea low battery y que funcione a bajos fps la pantalla así también como a blanco y negro así como se ve en los mapas de Google maps que la pantallas Ltpo bajan hasta 10hz puedes investigar que formas tenemos para implementar"
- L2 (user): "Tengo equipo con LTPO" / "Zfold 8" / "Si procede" (accepted defaults: manual + auto with battery saver and <20 %; BLE 5 Hz in low power).
- L3: Baseline before change: 60 tests pass, tsc clean. After: 72 tests pass, tsc clean. Lint errors in App.tsx are pre-existing prettier issues outside the changed lines.
- L4: Tests were written after the implementation; RED was not observed for T1/T4. Device verification pending on Galaxy Z Fold 8.
