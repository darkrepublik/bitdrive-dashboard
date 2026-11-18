# Low-power mode (phase 1, JS only)
Objective: reduce battery use of the dashboard on the phone (LTPO display, BLE polling, UI rendering).
Branch: feat/low-power-mode. Delivery: single-pr. Test runner: `npx jest`, types: `npx tsc --noEmit`.
Native refresh-rate hint implemented through a classic RN module (option B) registered in MainApplication (see L9).

## Specs
- S1: Setting `low_power_mode`: `auto` (default) | `on` | `off`. Auto turns on with the OS battery saver or battery below 20 %.
- S2: Low-power active: BLE telemetry polling 5 Hz instead of 10 Hz; dashboard values sampled at 10 updates/s.
- S3: Low-power active: progress animations snap instead of springing; the connection pulse loop stops; background forced to pure black.
- S4: Monochrome palette (decided: option 2 in L5): decorative saturated hues turn gray in low power; status hues (temperature, battery, RPM zones, LEDs, faults) keep their color. Static StyleSheet colors are not grayed (dark neutrals only).
- S5: Manual choice in Settings with three options; the choice persists and is included in the full-save path.

## Tasks
- T1 (S1): `src/utils/lowPower.ts` pure decision + constants. Tests: `src/__tests__/lowPower.test.ts`. Route: inline.
- T2 (S1,S5): store field, Settings selector, translations EN/ES. Route: inline.
- T3 (S1,S2): OS monitor hook, live polling update, DevicesScreen rate. Route: inline.
- T4 (S2): `useThrottledValue` + DashboardScreen wiring. Tests: `src/__tests__/useThrottledValue.test.ts`. Route: inline.
- T5 (S3, S4): snap animations (DualCard, SpeedGauge, Gt3DashboardView), pulse loop stop, black background. Route: inline.

## Log
- L1 (user, verbatim): "Puedes revisar que opciones tenemos de implementar alguna función que sea low battery y que funcione a bajos fps la pantalla así también como a blanco y negro así como se ve en los mapas de Google maps que la pantallas Ltpo bajan hasta 10hz puedes investigar que formas tenemos para implementar"
- L2 (user): "Tengo equipo con LTPO" / "Zfold 8" / "Si procede" (accepted defaults: manual + auto with battery saver and <20 %; BLE 5 Hz in low power).
- L3: Baseline before change: 60 tests pass, tsc clean. After: 72 tests pass, tsc clean. Lint errors in App.tsx are pre-existing prettier issues outside the changed lines.
- L5 (user): "Procede con el 2" (monochrome that also grays the accent colors; status colors stay).
- L6: After S4: 79 tests pass, tsc clean. MinimalDashboardView test now mocks AsyncStorage (the view reads the store through the palette hook).
- L4: Tests were written after the implementation; RED was not observed for T1/T4. Device verification pending on Galaxy Z Fold 8.

- L7 (release): unified `main`, `feat/pixelated-fold-layout` and `feat/low-power-mode` at v1.0.35 (code 35). Release APK built with the release keystore (cert sha256 ab7c5efa...), published to darkrepublik/BitDrive-Release as v1.0.35 with app-release.apk. Installed over the production app on the Galaxy Z Fold 8 (34 -> 35, signature matched, data preserved).
- L8: fixed the 4 pre-existing type errors (AppUpdater legacy FS, missing kmhToSpeed/speedToKmh, drive mode 0). tsc is now clean; 115 tests pass.

- L9 (refresh rate, option B): new `BitDriveDisplayModule.kt` + `BitDrivePackage.kt`, registered via `add(BitDrivePackage())` in MainApplication. `setRefreshRateHint(hz)` sets `WindowManager.LayoutParams.preferredRefreshRate`; 0 restores the system default. `getRefreshRateInfo()` returns window hint, active display rate and supported modes. Sources are mirrored in `plugins/native/` and the config plugin restores them and re-registers the package after prebuild.
- L10: measured on the Galaxy Z Fold 8 (SM-F971U): panel DDIC modes are [120, 80, 60, 48, 40, 34.28, 30, 26.67, 24, 21.8, 20] but `display.supportedModes` exposes only 120 and 60. Probe (hint 0/10/20/24/30/60) -> display 120 Hz only at hint 0; every other hint lands on 60 Hz. One UI floors app requests at 60 Hz. Final behaviour: low-power requests the lowest supported mode (60 on this panel) and `dumpsys display` shows `frameRateOverride ... 60.00001` for the app uid.
- L11: emulator (Pixel_10_Pro_Fold, API 37) verified the bridge: `[BitDriveDisplay] refresh-rate module available`, `hint=10 applied=10` on battery saver, restore `hint=0` when disabled.
- L12 (refresh rate re-measured, 2026-11-18): Galaxy Z Fold 8 now runs Android 17 (SDK 37) with `hasArrSupport true`; the display service exposes 11 render rates (120, 80, 60, 48, 40, 34.29, 30, 26.67, 24, 21.82, 20) while `Display.supportedModes` still shows only the physical modes, so the old pick-from-list logic chose 60 Hz. Probe on the cover display (window `preferredRefreshRate`): hint 40 -> 40 Hz, 30 -> 30, 20 -> 20, and 15 / 10 / 1 -> 20 Hz (the floor). The API 35 per-view request (`View.setRequestedFrameRate` 30/20/10/1 Hz and category LOW) had no effect (stayed 60 Hz). Decision: low-power always requests 10 Hz and Android snaps it. Not re-measured with the final build (phone went offline after the probe).
