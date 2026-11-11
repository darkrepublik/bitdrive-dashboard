import {
  resolveLowPowerActive,
  pollHzFor,
  uiIntervalFor,
  LOW_POWER_BATTERY_THRESHOLD,
  LOW_POWER_POLL_HZ,
  NORMAL_POLL_HZ,
  LOW_POWER_UI_INTERVAL_MS,
  LOW_POWER_REFRESH_HZ,
  NORMAL_REFRESH_HZ,
  MIN_REFRESH_HZ,
  pickLowPowerRefreshRate,
} from '../utils/lowPower';

describe('resolveLowPowerActive', () => {
  it('manual "on" is active regardless of OS signals', () => {
    expect(resolveLowPowerActive('on', false, null)).toBe(true);
    expect(resolveLowPowerActive('on', false, 1)).toBe(true);
  });

  it('manual "off" is inactive even with battery saver and low battery', () => {
    expect(resolveLowPowerActive('off', true, 0.05)).toBe(false);
  });

  it('auto follows the OS battery saver', () => {
    expect(resolveLowPowerActive('auto', true, 0.9)).toBe(true);
  });

  it('auto turns on below the battery threshold', () => {
    expect(resolveLowPowerActive('auto', false, LOW_POWER_BATTERY_THRESHOLD - 0.01)).toBe(true);
  });

  it('auto stays off at or above the threshold', () => {
    expect(resolveLowPowerActive('auto', false, LOW_POWER_BATTERY_THRESHOLD)).toBe(false);
    expect(resolveLowPowerActive('auto', false, 0.8)).toBe(false);
  });

  it('unknown battery level (-1 or null) never triggers the threshold', () => {
    expect(resolveLowPowerActive('auto', false, -1)).toBe(false);
    expect(resolveLowPowerActive('auto', false, null)).toBe(false);
  });

  it('non-finite battery level never triggers the threshold', () => {
    expect(resolveLowPowerActive('auto', false, Number.NaN)).toBe(false);
  });
});

describe('pollHzFor / uiIntervalFor', () => {
  it('uses 10 Hz normally and 5 Hz in low-power mode', () => {
    expect(NORMAL_POLL_HZ).toBe(10);
    expect(LOW_POWER_POLL_HZ).toBe(5);
    expect(pollHzFor(false)).toBe(10);
    expect(pollHzFor(true)).toBe(5);
  });

  it('does not throttle the UI normally and samples at 10 updates/s in low-power mode', () => {
    expect(uiIntervalFor(false)).toBeNull();
    expect(uiIntervalFor(true)).toBe(LOW_POWER_UI_INTERVAL_MS);
    expect(LOW_POWER_UI_INTERVAL_MS).toBe(100);
  });
});

describe('refresh-rate hints', () => {
  it('requests 10 Hz in low-power mode and 0 (system default) otherwise', () => {
    expect(LOW_POWER_REFRESH_HZ).toBe(10);
    expect(NORMAL_REFRESH_HZ).toBe(0);
  });
});

describe('pickLowPowerRefreshRate', () => {
  it('picks the lowest supported rate at or above 10 Hz', () => {
    // Galaxy Z Fold 8 panel modes
    expect(pickLowPowerRefreshRate([120, 80, 60, 48, 40, 34.28, 30, 26.67, 24, 21.8, 20])).toBe(20);
    expect(pickLowPowerRefreshRate([120, 90, 60])).toBe(60);
  });

  it('falls back to 10 Hz when the list is unknown or empty', () => {
    expect(pickLowPowerRefreshRate(undefined)).toBe(MIN_REFRESH_HZ);
    expect(pickLowPowerRefreshRate(null)).toBe(MIN_REFRESH_HZ);
    expect(pickLowPowerRefreshRate([])).toBe(MIN_REFRESH_HZ);
  });

  it('rounds to two decimals and ignores invalid entries', () => {
    expect(pickLowPowerRefreshRate([NaN, 0, 11.111111, 60])).toBe(11.11);
  });
});
