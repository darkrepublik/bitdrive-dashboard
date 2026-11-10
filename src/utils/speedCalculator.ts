// speedCalculator.ts
// Shared utility for VESC telemetry speed calculations.
// Single source of truth — used by store, dashboard, gauge, and logger.

import { VescSettings, HistorySnapshot } from '../store/useVescStore';
import { KM_TO_MI } from './constants';

/** Fallback consumption rate (Wh/km) used when there isn't enough data to estimate one. */
export const DEFAULT_CONSUMPTION_WH_PER_KM = 15.0;
const MIN_CONSUMPTION_WH_PER_KM = 5.0;
const MAX_CONSUMPTION_WH_PER_KM = 100.0;

/**
 * Converts VESC ERPM to speed in km/h using the configured mechanical parameters.
 * Formula: speed_kmh = (erpm / (poles/2)) * (60/gear_ratio) * (wheel_mm * PI / 1000) / 1000
 */
export function erpmToKmh(
  erpm: number,
  motorPoles: number,
  gearRatio: number,
  wheelDiameterMm: number,
): number {
  return Math.abs(
    ((erpm / (motorPoles / 2)) * (60 / gearRatio) * ((wheelDiameterMm * Math.PI) / 1000.0)) /
      1000.0,
  );
}

/**
 * Converts ERPM to speed using full settings object.
 */
export function erpmToSpeed(erpm: number, settings: VescSettings): number {
  const kmh = erpmToKmh(
    erpm,
    settings.motor_poles,
    settings.gear_ratio,
    settings.wheel_diameter_mm,
  );
  return kmh * (settings.speed_unit === 'mph' ? KM_TO_MI : 1.0);
}

/**
 * Converts a speed in km/h to the display unit (mph when configured).
 * Pure unit conversion: no mechanical parameters involved.
 */
export function kmhToSpeed(kmh: number, settings: Pick<VescSettings, 'speed_unit'>): number {
  return kmh * (settings.speed_unit === 'mph' ? KM_TO_MI : 1.0);
}

/**
 * Converts a speed in the display unit back to km/h.
 * Inverse of kmhToSpeed.
 */
export function speedToKmh(speed: number, settings: Pick<VescSettings, 'speed_unit'>): number {
  return speed / (settings.speed_unit === 'mph' ? KM_TO_MI : 1.0);
}

/**
 * Converts speed in km/h to ERPM using the configured mechanical parameters.
 * Used for mock telemetry simulation.
 */
export function kmhToErpm(
  kmh: number,
  motorPoles: number,
  gearRatio: number,
  wheelDiameterMm: number,
): number {
  return Math.round((kmh * motorPoles * gearRatio * 1000000) / (120 * wheelDiameterMm * Math.PI));
}

/**
 * Returns the maximum speed display value for the gauge based on unit.
 */
export function getMaxSpeedDisplay(unit: 'kmh' | 'mph'): number {
  return unit === 'mph' ? 40 : 60;
}

/**
 * Returns the tick marks array for the gauge based on unit.
 */
export function getSpeedTicks(unit: 'kmh' | 'mph'): number[] {
  return unit === 'mph' ? [0, 10, 20, 30, 40] : [0, 10, 20, 30, 40, 50, 60];
}

/**
 * Estimates the current energy consumption rate (Wh/km), preferring the
 * 5-minute rolling window and falling back to the whole-session average.
 * Returns DEFAULT_CONSUMPTION_WH_PER_KM if neither source has enough data yet.
 */
export function estimateConsumptionRateWhPerKm(
  rollingHistory: HistorySnapshot[],
  sessionDistanceKm: number,
  wattHours: number,
): number {
  if (rollingHistory && rollingHistory.length >= 2) {
    const first = rollingHistory[0];
    const last = rollingHistory[rollingHistory.length - 1];
    const deltaWh = last.wattHours - first.wattHours;
    const deltaDist = last.distance - first.distance;
    if (deltaDist > 0.05) {
      return Math.min(
        MAX_CONSUMPTION_WH_PER_KM,
        Math.max(MIN_CONSUMPTION_WH_PER_KM, deltaWh / deltaDist),
      );
    }
  }
  if (sessionDistanceKm > 0.1 && wattHours > 0.5) {
    return Math.min(
      MAX_CONSUMPTION_WH_PER_KM,
      Math.max(MIN_CONSUMPTION_WH_PER_KM, wattHours / sessionDistanceKm),
    );
  }
  return DEFAULT_CONSUMPTION_WH_PER_KM;
}

/**
 * Calculates the estimated remaining range in km from the battery's remaining
 * energy and the current consumption rate. Returns null until there's enough
 * riding data (≥0.1 km) to produce a non-default consumption estimate.
 */
export function calculateRemainingRangeKm(
  rollingHistory: HistorySnapshot[],
  sessionDistanceKm: number,
  wattHours: number,
  remainingWh: number,
): number | null {
  if (sessionDistanceKm < 0.1) return null;
  const consumptionRate = estimateConsumptionRateWhPerKm(
    rollingHistory,
    sessionDistanceKm,
    wattHours,
  );
  if (consumptionRate === DEFAULT_CONSUMPTION_WH_PER_KM) return null;
  return remainingWh / consumptionRate;
}
