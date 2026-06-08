import { erpmToKmh, erpmToSpeed, kmhToErpm, getMaxSpeedDisplay, getSpeedTicks } from '../utils/speedCalculator';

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
