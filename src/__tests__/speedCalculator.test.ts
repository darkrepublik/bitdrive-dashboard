import {
  erpmToKmh,
  erpmToSpeed,
  kmhToErpm,
  getMaxSpeedDisplay,
  getSpeedTicks,
  estimateConsumptionRateWhPerKm,
  calculateRemainingRangeKm,
  DEFAULT_CONSUMPTION_WH_PER_KM,
  kmhToSpeed,
  speedToKmh,
} from '../utils/speedCalculator';
import { HistorySnapshot } from '../store/useVescStore';

describe('speedCalculator — erpmToKmh', () => {
  // Default settings: 14 poles, 4.2 gear ratio, 107mm wheel
  const DEFAULT_POLES = 14;
  const DEFAULT_RATIO = 4.2;
  const DEFAULT_WHEEL = 107;

  it('returns 0 for 0 ERPM', () => {
    expect(erpmToKmh(0, DEFAULT_POLES, DEFAULT_RATIO, DEFAULT_WHEEL)).toBe(0);
  });

  it('returns positive speed for positive ERPM', () => {
    const speed = erpmToKmh(15000, DEFAULT_POLES, DEFAULT_RATIO, DEFAULT_WHEEL);
    expect(speed).toBeGreaterThan(0);
    expect(speed).toBeLessThan(100);
  });

  it('returns positive speed for negative ERPM (reversing)', () => {
    const speed = erpmToKmh(-15000, DEFAULT_POLES, DEFAULT_RATIO, DEFAULT_WHEEL);
    expect(speed).toBeGreaterThan(0); // uses Math.abs
  });

  it('speed is proportional to ERPM', () => {
    const speed1 = erpmToKmh(7500, DEFAULT_POLES, DEFAULT_RATIO, DEFAULT_WHEEL);
    const speed2 = erpmToKmh(15000, DEFAULT_POLES, DEFAULT_RATIO, DEFAULT_WHEEL);
    expect(speed2).toBeCloseTo(speed1 * 2, 0);
  });

  it('more poles = lower speed at same ERPM', () => {
    const speed14pole = erpmToKmh(15000, 14, DEFAULT_RATIO, DEFAULT_WHEEL);
    const speed28pole = erpmToKmh(15000, 28, DEFAULT_RATIO, DEFAULT_WHEEL);
    expect(speed28pole).toBeLessThan(speed14pole);
  });

  it('higher gear ratio = lower speed', () => {
    const speed42 = erpmToKmh(15000, DEFAULT_POLES, 4.2, DEFAULT_WHEEL);
    const speed84 = erpmToKmh(15000, DEFAULT_POLES, 8.4, DEFAULT_WHEEL);
    expect(speed84).toBeCloseTo(speed42 / 2, 1);
  });

  it('larger wheel = higher speed', () => {
    const speed107 = erpmToKmh(15000, DEFAULT_POLES, DEFAULT_RATIO, 107);
    const speed200 = erpmToKmh(15000, DEFAULT_POLES, DEFAULT_RATIO, 200);
    expect(speed200).toBeGreaterThan(speed107);
  });
});

describe('speedCalculator — erpmToSpeed', () => {
  const settingsKmh = {
    motor_poles: 14,
    gear_ratio: 4.2,
    wheel_diameter_mm: 107,
    speed_unit: 'kmh' as const,
  } as any;

  const settingsMph = { ...settingsKmh, speed_unit: 'mph' as const };

  it('returns kmh when unit is kmh', () => {
    const kmh = erpmToSpeed(15000, settingsKmh);
    const mph = erpmToSpeed(15000, settingsMph);
    expect(mph).toBeLessThan(kmh);
    // mph should be ~0.62 * kmh
    expect(mph).toBeCloseTo(kmh * 0.621371, 1);
  });
});

describe('speedCalculator — kmhToErpm', () => {
  it('is the exact inverse of erpmToKmh', () => {
    const originalErpm = 15000;
    const kmh = erpmToKmh(originalErpm, 14, 4.2, 107);
    expect(kmh).toBeGreaterThan(0);
    const backToErpm = kmhToErpm(kmh, 14, 4.2, 107);
    expect(Math.abs(backToErpm - originalErpm)).toBeLessThan(5);
  });

  it('returns 0 for 0 speed', () => {
    expect(kmhToErpm(0, 14, 4.2, 107)).toBe(0);
  });

  it('produces positive ERPM for positive speed', () => {
    const erpm = kmhToErpm(20, 14, 4.2, 107);
    expect(erpm).toBeGreaterThan(0);
    expect(erpm).toBeLessThan(100000);
  });
});

describe('speedCalculator — getMaxSpeedDisplay', () => {
  it('returns 60 for kmh', () => {
    expect(getMaxSpeedDisplay('kmh')).toBe(60);
  });
  it('returns 40 for mph', () => {
    expect(getMaxSpeedDisplay('mph')).toBe(40);
  });
});

describe('speedCalculator — getSpeedTicks', () => {
  it('returns 7 ticks for kmh', () => {
    const ticks = getSpeedTicks('kmh');
    expect(ticks).toHaveLength(7);
    expect(ticks).toEqual([0, 10, 20, 30, 40, 50, 60]);
  });

  it('returns 5 ticks for mph', () => {
    const ticks = getSpeedTicks('mph');
    expect(ticks).toHaveLength(5);
    expect(ticks).toEqual([0, 10, 20, 30, 40]);
  });
});

describe('speedCalculator — estimateConsumptionRateWhPerKm', () => {
  const makeSnapshot = (wattHours: number, distance: number): HistorySnapshot => ({
    timestamp: Date.now(),
    wattHours,
    distance,
  });

  it('returns the default rate when there is no history and not enough session distance', () => {
    expect(estimateConsumptionRateWhPerKm([], 0, 0)).toBe(DEFAULT_CONSUMPTION_WH_PER_KM);
  });

  it('uses the rolling 5-minute window when it covers enough distance', () => {
    const history = [makeSnapshot(10, 0), makeSnapshot(30, 1)]; // 20 Wh over 1 km
    expect(estimateConsumptionRateWhPerKm(history, 1, 30)).toBeCloseTo(20, 5);
  });

  it('clamps the rolling rate to the configured min/max bounds', () => {
    const tinyConsumption = [makeSnapshot(0, 0), makeSnapshot(0.1, 1)]; // ~0.1 Wh/km
    expect(estimateConsumptionRateWhPerKm(tinyConsumption, 1, 0.1)).toBe(5.0);

    const hugeConsumption = [makeSnapshot(0, 0), makeSnapshot(500, 1)]; // 500 Wh/km
    expect(estimateConsumptionRateWhPerKm(hugeConsumption, 1, 500)).toBe(100.0);
  });

  it('falls back to the whole-session average when the rolling window has too little distance', () => {
    const history = [makeSnapshot(0, 0), makeSnapshot(1, 0.01)]; // < 0.05km delta
    expect(estimateConsumptionRateWhPerKm(history, 0.2, 5)).toBeCloseTo(25, 5); // 5 Wh / 0.2 km
  });

  it('falls back to the default rate when the session is too short', () => {
    const history = [makeSnapshot(0, 0), makeSnapshot(1, 0.01)];
    expect(estimateConsumptionRateWhPerKm(history, 0.05, 0.2)).toBe(DEFAULT_CONSUMPTION_WH_PER_KM);
  });
});

describe('speedCalculator — calculateRemainingRangeKm', () => {
  const makeSnapshot = (wattHours: number, distance: number): HistorySnapshot => ({
    timestamp: Date.now(),
    wattHours,
    distance,
  });

  it('returns null before 0.1km of riding data is available', () => {
    expect(calculateRemainingRangeKm([], 0.05, 1, 500)).toBeNull();
  });

  it('returns null when the consumption rate could not be estimated', () => {
    expect(calculateRemainingRangeKm([], 0.2, 0.1, 500)).toBeNull();
  });

  it('divides remaining energy by the estimated consumption rate', () => {
    const history = [makeSnapshot(10, 0), makeSnapshot(30, 1)]; // 20 Wh/km
    const remainingKm = calculateRemainingRangeKm(history, 1, 30, 200);
    expect(remainingKm).toBeCloseTo(10, 5); // 200 Wh / 20 Wh/km
  });
});

describe('kmhToSpeed / speedToKmh', () => {
  it('keeps km/h unchanged in metric mode', () => {
    expect(kmhToSpeed(45, { speed_unit: 'kmh' })).toBe(45);
    expect(speedToKmh(45, { speed_unit: 'kmh' })).toBe(45);
  });

  it('converts km/h to mph and back', () => {
    const mph = kmhToSpeed(100, { speed_unit: 'mph' });
    expect(mph).toBeCloseTo(62.1371, 3);
    expect(speedToKmh(mph, { speed_unit: 'mph' })).toBeCloseTo(100, 6);
  });

  it('round-trips display values within integer rounding', () => {
    const kmh = 32;
    const rounded = Math.round(kmhToSpeed(kmh, { speed_unit: 'mph' }));
    expect(Math.round(speedToKmh(rounded, { speed_unit: 'mph' }))).toBe(32);
  });
});
