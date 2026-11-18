import { toMonochrome, colorForMode } from '../utils/monochrome';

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

  it('converts 3-digit hex colors', () => {
    expect(toMonochrome('#FFF')).toBe('#ffffff');
    expect(toMonochrome('#F00')).toBe('#4c4c4c'); // 0.299 * 255 = 76.2 → 76
  });

  it('converts rgb() and rgba() colors and keeps their alpha', () => {
    expect(toMonochrome('rgba(255, 0, 0, 0.5)')).toBe('rgba(76, 76, 76, 0.5)');
    expect(toMonochrome('rgb(0, 230, 118)')).toBe('rgb(148, 148, 148)'); // 0.587*230 + 0.114*118 = 148.46
  });

  it('passes through colors it cannot parse', () => {
    expect(toMonochrome('transparent')).toBe('transparent');
    expect(toMonochrome('#12')).toBe('#12');
  });
});

describe('colorForMode', () => {
  it('returns the original color when low-power is off', () => {
    expect(colorForMode('#6C63FF', false)).toBe('#6C63FF');
  });

  it('grays decorative hues in low-power mode', () => {
    expect(colorForMode('#6C63FF', true)).toBe(toMonochrome('#6C63FF'));
  });

  it('grays every color in low-power mode, status and speed colors included', () => {
    const colors = [
      '#00E676', // ok
      '#FFD600', // caution
      '#FF9100', // warning
      '#FF1744', // danger
      '#00D4FF', // cold
      '#D4FF00', // speed (dark theme)
      '#7E9B00', // speed (light theme)
      '#6C63FF',
    ];
    for (const color of colors) {
      const out = colorForMode(color, true);
      expect(out).toBe(toMonochrome(color));
      expect(out).toMatch(/^#([0-9a-f]{2})\1\1$/);
    }
  });

  it('matches colors case-insensitively', () => {
    expect(colorForMode('#ff1744', true)).toBe(toMonochrome('#FF1744'));
  });
});
