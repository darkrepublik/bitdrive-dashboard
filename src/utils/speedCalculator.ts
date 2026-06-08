// speedCalculator.ts
// Shared utility for VESC telemetry speed calculations.
// Single source of truth — used by store, dashboard, gauge, and logger.

import { VescSettings } from '../store/useVescStore';

/**
 * Converts VESC ERPM to speed in km/h using the configured mechanical parameters.
 * Formula: speed_kmh = (erpm / (poles/2)) * (60/gear_ratio) * (wheel_mm * PI / 1000) / 1000
 */
export function erpmToKmh(
  erpm: number,
  motorPoles: number,
  gearRatio: number,
  wheelDiameterMm: number
): number {
  return Math.abs(
    (erpm / (motorPoles / 2)) *
      (60 / gearRatio) *
      ((wheelDiameterMm * Math.PI) / 1000.0) /
      1000.0
  );
}

/**
 * Converts ERPM to speed using full settings object.
 */
export function erpmToSpeed(
  erpm: number,
  settings: VescSettings
): number {
  const kmh = erpmToKmh(
    erpm,
    settings.motor_poles,
    settings.gear_ratio,
    settings.wheel_diameter_mm
  );
  return kmh * (settings.speed_unit === 'mph' ? 0.621371 : 1.0);
}

/**
 * Converts speed in km/h to ERPM using the configured mechanical parameters.
 * Used for mock telemetry simulation.
 */
export function kmhToErpm(
  kmh: number,
  motorPoles: number,
  gearRatio: number,
  wheelDiameterMm: number
): number {
  return Math.round(
    (kmh * motorPoles * gearRatio * 1000000) / (120 * wheelDiameterMm * Math.PI)
  );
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
