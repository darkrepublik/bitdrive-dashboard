import {
  calculateBatteryPercentage,
  calculatePackEnergyWh,
  getPackVoltageWarning,
  getPackVoltageDanger,
  CELL_MIN_VOLTAGE,
  CELL_MAX_VOLTAGE,
  DEFAULT_BATTERY_CELLS,
  normalizeDashboardTheme,
  normalizeDashboardIndicators,
  getPixelatedLayoutMetrics,
  calculatePixelatedSpeedPixelSize,
} from '../utils/constants';

describe('constants — CELL voltages', () => {
  it('CELL_MIN_VOLTAGE is 3.0V', () => {
    expect(CELL_MIN_VOLTAGE).toBe(3.0);
  });
  it('CELL_MAX_VOLTAGE is 4.2V', () => {
    expect(CELL_MAX_VOLTAGE).toBe(4.2);
  });
});

describe('calculateBatteryPercentage', () => {
  it('returns 100% at maximum voltage (12S)', () => {
    const maxV = 12 * CELL_MAX_VOLTAGE; // 50.4V
    expect(calculateBatteryPercentage(maxV, 12)).toBe(100);
  });

  it('returns 0% at minimum voltage (12S)', () => {
    const minV = 12 * CELL_MIN_VOLTAGE; // 36.0V
    expect(calculateBatteryPercentage(minV, 12)).toBe(0);
  });

  it('returns ~50% at midpoint (12S)', () => {
    const midV = 12 * 3.6; // 43.2V = exactly 50% between 36.0V and 50.4V
    const pct = calculateBatteryPercentage(midV, 12);
    expect(pct).toBe(50);
  });

  it('clamps to 100% above max voltage', () => {
    expect(calculateBatteryPercentage(60, 12)).toBe(100);
  });

  it('clamps to 0% below min voltage', () => {
    expect(calculateBatteryPercentage(30, 12)).toBe(0);
  });

  it('returns 0 for zero voltage', () => {
    expect(calculateBatteryPercentage(0, 12)).toBe(0);
  });

  it('returns 0 for negative voltage', () => {
    expect(calculateBatteryPercentage(-10, 12)).toBe(0);
  });

  it('returns 0 for zero cells', () => {
    expect(calculateBatteryPercentage(40, 0)).toBe(0);
  });

  it('works for different cell counts', () => {
    // 36V is exactly the midpoint of a 10S pack (30V min, 42V max)
    const pct10S = calculateBatteryPercentage(36, 10);
    expect(pct10S).toBe(50);
    // 43.2V is exactly the midpoint of a 12S pack (36V min, 50.4V max)
    const pct12S = calculateBatteryPercentage(43.2, 12);
    expect(pct12S).toBe(50);
  });

  it('calculates battery percentage with custom minCellVoltage cutoff', () => {
    // 20S pack with 3.1V min cutoff (e.g. BMS cutoff at 62.0V, max 84.0V, span 22.0V)
    expect(calculateBatteryPercentage(62.0, 20, 3.1)).toBe(0);
    expect(calculateBatteryPercentage(84.0, 20, 3.1)).toBe(100);
    // 70.4V: (70.4 - 62.0) / 22.0 = 8.4 / 22.0 = 38.18% -> 38%
    expect(calculateBatteryPercentage(70.4, 20, 3.1)).toBe(38);
    // Below 62V cutoff clamps to 0%
    expect(calculateBatteryPercentage(61.0, 20, 3.1)).toBe(0);
  });

  it('calculates battery percentage with explicit packMinVoltage total override', () => {
    // 20S pack with explicit 62.0V BMS cutoff override
    // Full charge = 20 * 4.2V = 84.0V, Range = 22.0V
    expect(calculateBatteryPercentage(62.0, 20, 3.1, 4.2, 62.0)).toBe(0);
    expect(calculateBatteryPercentage(84.0, 20, 3.1, 4.2, 62.0)).toBe(100);
    // At 69.6V: (69.6 - 62.0) / (84.0 - 62.0) = 7.6 / 22.0 = 34.545% -> 35%
    expect(calculateBatteryPercentage(69.6, 20, 3.1, 4.2, 62.0)).toBe(35);
    // At 70.4V: (70.4 - 62.0) / 22.0 = 38%
    expect(calculateBatteryPercentage(70.4, 20, 3.1, 4.2, 62.0)).toBe(38);
    // Below 62.0V clamps to 0%
    expect(calculateBatteryPercentage(61.5, 20, 3.1, 4.2, 62.0)).toBe(0);
  });
});

describe('calculatePackEnergyWh', () => {
  it('calculates correct energy for 12S4P 4Ah', () => {
    // Energy = cells * parallel * capacity * 3.6V nominal
    // 12 * 4 * 4.0 * 3.6 = 691.2 Wh
    expect(calculatePackEnergyWh(12, 4, 4.0)).toBeCloseTo(691.2, 1);
  });

  it('doubles with double parallel cells', () => {
    const e4p = calculatePackEnergyWh(12, 4, 4.0);
    const e8p = calculatePackEnergyWh(12, 8, 4.0);
    expect(e8p).toBeCloseTo(e4p * 2, 1);
  });
});

describe('getPackVoltageWarning', () => {
  it('calculates total pack warning voltage', () => {
    expect(getPackVoltageWarning(12, 3.4)).toBe(40.8);
    expect(getPackVoltageWarning(10, 3.4)).toBe(34.0);
  });
});

describe('getPackVoltageDanger', () => {
  it('calculates total pack danger voltage', () => {
    expect(getPackVoltageDanger(12, 3.1)).toBe(37.2);
    expect(getPackVoltageDanger(20, 3.1)).toBe(62.0);
  });
});

describe('normalizeDashboardTheme', () => {
  it('preserves the Minimal theme when settings are loaded', () => {
    expect(normalizeDashboardTheme('minimal')).toBe('minimal');
  });

  it('falls back to Pixelated for an unknown persisted theme', () => {
    expect(normalizeDashboardTheme('future-theme')).toBe('pixelated');
  });
});

describe('normalizeDashboardIndicators', () => {
  it('keeps unique valid IDs from a legacy nine-indicator selection and caps it at six', () => {
    expect(
      normalizeDashboardIndicators([
        'battery_v',
        'top_speed',
        'peak_power',
        'erpm',
        'duty_cycle',
        'battery_a',
        'motor_a',
        'range',
        'esc_temp',
      ]),
    ).toEqual(['battery_v', 'top_speed', 'peak_power', 'erpm', 'duty_cycle', 'battery_a']);
  });

  it('fills an invalid selection to six valid IDs while preserving its valid choices', () => {
    expect(normalizeDashboardIndicators(['gforce', 'unknown', 'gforce'])).toEqual([
      'gforce',
      'battery_v',
      'top_speed',
      'peak_power',
      'erpm',
      'duty_cycle',
    ]);
  });

  it('preserves valid three- and six-indicator selections', () => {
    expect(normalizeDashboardIndicators(['battery_v', 'top_speed', 'peak_power'])).toEqual([
      'battery_v',
      'top_speed',
      'peak_power',
    ]);
    expect(
      normalizeDashboardIndicators([
        'battery_v',
        'top_speed',
        'peak_power',
        'erpm',
        'duty_cycle',
        'battery_a',
      ]),
    ).toHaveLength(6);
  });

  it('applies the requested three-or-six count without dropping existing IDs', () => {
    expect(
      normalizeDashboardIndicators(
        ['battery_v', 'top_speed', 'peak_power', 'erpm', 'duty_cycle', 'battery_a'],
        3,
      ),
    ).toEqual(['battery_v', 'top_speed', 'peak_power']);
    expect(normalizeDashboardIndicators(['gforce', 'battery_pct', 'range'], 6)).toEqual([
      'range',
      'gforce',
      'battery_pct',
      'battery_v',
      'top_speed',
      'peak_power',
    ]);
  });
});

describe('Pixelated responsive layout', () => {
  it('reduces horizontal chrome for tall narrow ratios using measured dimensions', () => {
    expect(getPixelatedLayoutMetrics(393, 873)).toEqual({
      isTallNarrow: true,
      horizontalPadding: 12,
      gridRowGap: 10,
      batteryHeight: 40,
    });
  });

  it('keeps the standard layout for wider aspect ratios', () => {
    expect(getPixelatedLayoutMetrics(800, 900)).toEqual({
      isTallNarrow: false,
      horizontalPadding: 20,
      gridRowGap: 16,
      batteryHeight: 52,
    });
  });

  it('sizes speed pixels within measured width and height even on narrow displays', () => {
    const pixelSize = calculatePixelatedSpeedPixelSize(285, 220, 3, 22);
    expect(pixelSize).toBeGreaterThan(0);
    expect(pixelSize * 16).toBeLessThanOrEqual(285);
    expect(pixelSize * 7).toBeLessThanOrEqual(220 - 22);
  });
});
