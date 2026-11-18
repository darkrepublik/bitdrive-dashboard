import { toMonochrome, colorForMode, STATUS_HUES } from '../utils/monochrome';

describe('toMonochrome', () => {
  it('maps a hex color to its luminance gray', () => {
    expect(toMonochrome('#000000')).toBe('#000000');
    expect(toMonochrome('#FFFFFF')).toBe('#ffffff');
    expect(toMonochrome('#6C63FF')).toBe('#777777'); // 0.299*108 + 0.587*99 + 0.114*255 = 119.5 → 119
  });

  it('keeps black and white unchanged', () => {
    expect(toMonochrome('#000000')).toBe('#000000');
    expect(toMonochrome('#FFFFFF')).toBe('#ffffff');
  });

  it('passes through non-6-digit formats', () => {
    expect(toMonochrome('#FFF')).toBe('#FFF');
    expect(toMonochrome('rgba(0,0,0,0.5)')).toBe('rgba(0,0,0,0.5)');
  });
});

describe('colorForMode', () => {
  it('returns the original color when low-power is off', () => {
    expect(colorForMode('#6C63FF', false)).toBe('#6C63FF');
  });

  it('grays decorative hues in low-power mode', () => {
    expect(colorForMode('#6C63FF', true)).toBe(toMonochrome('#6C63FF'));
  });

  it('keeps every status hue in low-power mode', () => {
    for (const hue of STATUS_HUES) {
      expect(colorForMode(hue, true)).toBe(hue);
    }
  });

  it('keeps the speed readout color (lime) in low-power mode instead of graying it', () => {
    expect(colorForMode('#D4FF00', true)).toBe('#D4FF00'); // dark theme speed
    expect(colorForMode('#7E9B00', true)).toBe('#7E9B00'); // light theme speed
  });

  it('matches status hues case-insensitively', () => {
    expect(colorForMode('#ff1744', true)).toBe('#ff1744');
  });
});
