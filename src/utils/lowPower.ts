// lowPower.ts
// Pure helpers for the low-power (battery saver) mode. No React or native imports,
// so the decision logic stays unit-testable.

export type LowPowerSetting = 'auto' | 'on' | 'off';

/** Battery fraction (0-1) below which 'auto' turns low-power mode on. */
export const LOW_POWER_BATTERY_THRESHOLD = 0.2;

/** BLE telemetry polling rate in normal mode (matches the historical value). */
export const NORMAL_POLL_HZ = 10;

/** BLE telemetry polling rate in low-power mode. */
export const LOW_POWER_POLL_HZ = 5;

/** Dashboard UI update interval in low-power mode (10 updates per second). */
export const LOW_POWER_UI_INTERVAL_MS = 100;

/**
 * Panel refresh-rate hint in low-power mode (Hz).
 * We always ask for the lowest practical rate and let Android snap it to what the panel
 * supports: it does not report the real list to apps (Display.supportedModes shows only the
 * physical modes). Measured on a Galaxy Z Fold 8 (Android 17, variable refresh): hints of
 * 10, 15 and 1 Hz all resolve to 20 Hz, the lowest rate the display service exposes.
 */
export const LOW_POWER_REFRESH_HZ = 10;

/** Panel refresh-rate hint to restore the system default. */
export const NORMAL_REFRESH_HZ = 0;

/**
 * Decides whether low-power mode is active.
 * - 'on' / 'off' are manual overrides.
 * - 'auto' turns on when the OS battery saver is enabled or the battery is below threshold.
 * A negative or non-finite battery level means "unknown" and never triggers the threshold.
 */
export function resolveLowPowerActive(
  setting: LowPowerSetting,
  systemLowPower: boolean,
  batteryLevel: number | null,
): boolean {
  if (setting === 'on') return true;
  if (setting === 'off') return false;
  const knownLevel = batteryLevel !== null && Number.isFinite(batteryLevel) && batteryLevel >= 0;
  const lowBattery = knownLevel && (batteryLevel as number) < LOW_POWER_BATTERY_THRESHOLD;
  return systemLowPower || lowBattery;
}

/** BLE polling rate for the given mode. */
export function pollHzFor(active: boolean): number {
  return active ? LOW_POWER_POLL_HZ : NORMAL_POLL_HZ;
}

/** UI throttle interval for the given mode; null means "no throttling". */
export function uiIntervalFor(active: boolean): number | null {
  return active ? LOW_POWER_UI_INTERVAL_MS : null;
}
