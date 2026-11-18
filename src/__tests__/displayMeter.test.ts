import { computeFps, formatDisplayMeter } from '../utils/displayMeter';

describe('computeFps', () => {
  it('turns a frame count over an interval into frames per second', () => {
    expect(computeFps(10, 1000)).toBe(10);
    expect(computeFps(5, 500)).toBe(10);
    expect(computeFps(30, 2000)).toBe(15);
  });

  it('returns 0 for an empty or invalid interval', () => {
    expect(computeFps(10, 0)).toBe(0);
    expect(computeFps(-3, 1000)).toBe(0);
    expect(computeFps(NaN, 1000)).toBe(0);
  });
});

describe('formatDisplayMeter', () => {
  it('shows the display rate and the drawn frame rate rounded to integers', () => {
    expect(formatDisplayMeter(20.000004, 9.6)).toBe('20 Hz · 10 fps');
    expect(formatDisplayMeter(120.00002, 61.2)).toBe('120 Hz · 61 fps');
  });

  it('shows placeholders when a value is unknown', () => {
    expect(formatDisplayMeter(null, null)).toBe('-- Hz · -- fps');
    expect(formatDisplayMeter(60, null)).toBe('60 Hz · -- fps');
  });
});
