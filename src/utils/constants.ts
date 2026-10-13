// constants.ts
// Shared constants for battery calculations, voltage ranges, and safety thresholds.
// Single source of truth — consumed by dashboard, gauges, and store defaults.

/** Minimum voltage per cell under load (empty) */
export const CELL_MIN_VOLTAGE = 3.0;

/** Maximum voltage per cell fully charged */
export const CELL_MAX_VOLTAGE = 4.2;

/** Default battery cell count if none configured */
export const DEFAULT_BATTERY_CELLS = 12;

/** Default parallel cell count */
export const DEFAULT_PARALLEL_CELLS = 4;

/** Default cell capacity in Ah */
export const DEFAULT_CELL_CAPACITY_AH = 4.0;

/** Default motor poles */
export const DEFAULT_MOTOR_POLES = 14;

/** Default gear ratio */
export const DEFAULT_GEAR_RATIO = 4.2;

/** Default wheel diameter in mm */
export const DEFAULT_WHEEL_DIAMETER_MM = 107;

/** Default speed unit */
export const DEFAULT_SPEED_UNIT = 'kmh' as const;

export const DASHBOARD_THEMES = ['pixelated', 'gt3', 'minimal'] as const;
export type DashboardTheme = (typeof DASHBOARD_THEMES)[number];

export function normalizeDashboardTheme(value: unknown): DashboardTheme {
  return DASHBOARD_THEMES.includes(value as DashboardTheme)
    ? (value as DashboardTheme)
    : 'pixelated';
}

/** Maximum history buffer samples (~60s at 20Hz) */
export const MAX_HISTORY_SAMPLES = 1200;

/** Size of the rolling 5-minute window for range calculations (ms) */
export const ROLLING_WINDOW_MS = 300 * 1000;

/** Snapshots per second for rolling history */
export const ROLLING_SNAPSHOT_INTERVAL_MS = 1000;

/** Maximum ERPM value for GT3 tachometer */
export const MAX_ERPM = 60000;

/** Kilometers-to-miles conversion factor */
export const KM_TO_MI = 0.621371;

/** All selectable bottom-grid indicator IDs for the Pixelated dashboard, in default order */
export const DASHBOARD_INDICATOR_IDS = [
  'battery_v',
  'top_speed',
  'peak_power',
  'erpm',
  'duty_cycle',
  'battery_a',
  'motor_a',
  'range',
  'esc_temp',
  'motor_temp',
  'efficiency',
  'gforce',
  'battery_pct',
] as const;

export type DashboardIndicatorId = (typeof DASHBOARD_INDICATOR_IDS)[number];

/** Minimum number of bottom-grid indicators that must remain enabled */
export const MIN_DASHBOARD_INDICATORS = 3;

/** Maximum number of bottom-grid indicators shown at once (3 per row, up to 2 rows) */
export const MAX_DASHBOARD_INDICATORS = 6;

/** Default indicator selection (first 6 of DASHBOARD_INDICATOR_IDS) */
export const DEFAULT_DASHBOARD_INDICATORS: DashboardIndicatorId[] = DASHBOARD_INDICATOR_IDS.slice(
  0,
  MAX_DASHBOARD_INDICATORS,
);

/** Supported indicator counts preserve either one or two complete grid rows. */
export const VALID_DASHBOARD_INDICATOR_COUNTS = [3, 6] as const;

/** Normalize persisted IDs to one of the supported counts while retaining valid choices. */
export function normalizeDashboardIndicators(
  value: unknown,
  requestedCount?: (typeof VALID_DASHBOARD_INDICATOR_COUNTS)[number],
): DashboardIndicatorId[] {
  const selected = new Set(
    Array.isArray(value)
      ? value.filter((id): id is DashboardIndicatorId =>
          DASHBOARD_INDICATOR_IDS.includes(id as DashboardIndicatorId),
        )
      : [],
  );
  const uniqueSelected = DASHBOARD_INDICATOR_IDS.filter((id) => selected.has(id));
  const targetCount = requestedCount ?? (uniqueSelected.length === 3 ? 3 : 6);
  return DASHBOARD_INDICATOR_IDS.filter((id) => selected.has(id))
    .concat(DASHBOARD_INDICATOR_IDS.filter((id) => !selected.has(id)))
    .slice(0, targetCount);
}

export interface PixelatedLayoutMetrics {
  isTallNarrow: boolean;
  horizontalPadding: number;
  gridRowGap: number;
  batteryHeight: number;
}

/** Derive Pixelated spacing from the current window aspect ratio, not a device model. */
export function getPixelatedLayoutMetrics(width: number, height: number): PixelatedLayoutMetrics {
  const isTallNarrow = width > 0 && height > 0 && width / height < 0.55;
  return isTallNarrow
    ? { isTallNarrow, horizontalPadding: 12, gridRowGap: 10, batteryHeight: 40 }
    : { isTallNarrow, horizontalPadding: 20, gridRowGap: 16, batteryHeight: 52 };
}

/** Fit a pixel-font speed value to its measured box, including narrow three-digit values. */
export function calculatePixelatedSpeedPixelSize(
  width: number,
  height: number,
  characterCount: number,
  unitRowHeight: number,
): number {
  const safeCharacterCount = Math.max(1, characterCount);
  const fontWidthUnits = safeCharacterCount * 5 + (safeCharacterCount - 1) * 0.5;
  const pixelSizeByHeight = Math.floor((Math.max(0, height - unitRowHeight) * 0.98) / 7);
  const pixelSizeByWidth = Math.floor((Math.max(0, width) * 0.98) / fontWidthUnits);
  return Math.max(1, Math.min(pixelSizeByHeight, pixelSizeByWidth));
}

/**
 * Converts a km-based value (distance, speed, Wh/km) to its mile-based equivalent.
 */
export function kmToMi(valueKm: number): number {
  return valueKm * KM_TO_MI;
}

/**
 * Converts a Wh/km efficiency value to Wh/mi.
 */
export function whPerKmToWhPerMi(whPerKm: number): number {
  return whPerKm / KM_TO_MI;
}

/**
 * Calculates battery percentage from voltage using the configured cell count and cell cutoff range.
 */
export function calculateBatteryPercentage(
  voltage: number,
  batteryCells: number,
  minCellVoltage: number = CELL_MIN_VOLTAGE,
  maxCellVoltage: number = CELL_MAX_VOLTAGE,
  packMinVoltage?: number,
  packMaxVoltage?: number,
): number {
  if (voltage <= 0 || batteryCells <= 0) return 0;
  const safeMin = minCellVoltage > 0 ? minCellVoltage : CELL_MIN_VOLTAGE;
  const safeMax = maxCellVoltage > safeMin ? maxCellVoltage : CELL_MAX_VOLTAGE;
  const minV = packMinVoltage && packMinVoltage > 0 ? packMinVoltage : batteryCells * safeMin;
  const maxV = packMaxVoltage && packMaxVoltage > minV ? packMaxVoltage : batteryCells * safeMax;
  if (voltage <= minV) return 0;
  if (voltage >= maxV) return 100;
  const pct = (voltage - minV) / (maxV - minV);
  return Math.min(100, Math.max(0, Math.round(pct * 100)));
}

/**
 * Calculates total pack energy in Wh.
 */
export function calculatePackEnergyWh(
  batteryCells: number,
  parallelCells: number,
  cellCapacityAh: number,
): number {
  return batteryCells * parallelCells * cellCapacityAh * 3.6;
}

/**
 * Returns the pack voltage warning threshold (total V, not per-cell).
 */
export function getPackVoltageWarning(batteryCells: number, warningPerCell: number): number {
  return batteryCells * warningPerCell;
}

/**
 * Returns the pack voltage danger threshold (total V, not per-cell).
 */
export function getPackVoltageDanger(batteryCells: number, dangerPerCell: number): number {
  return batteryCells * dangerPerCell;
}
