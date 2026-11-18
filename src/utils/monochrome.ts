// monochrome.ts
// Low-power palette: every color becomes a luminance-equivalent gray (white and grays only).
// This includes status colors (temperature, battery, RPM zones, LEDs, faults) and the speed
// readout, by explicit user request: low-power mode is fully monochrome.

const clampChannel = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));

const luminance = (r: number, g: number, b: number): number =>
  clampChannel(0.299 * r + 0.587 * g + 0.114 * b);

/**
 * Converts a color to its luminance-equivalent gray. Supports #RRGGBB, #RGB, rgb() and
 * rgba() (alpha is kept). Anything else (named colors, 'transparent', malformed values)
 * passes through unchanged.
 */
export function toMonochrome(color: string): string {
  const hex6 = /^#([0-9A-Fa-f]{6})$/.exec(color);
  const hex3 = /^#([0-9A-Fa-f]{3})$/.exec(color);
  if (hex6 || hex3) {
    const digits = hex6 ? hex6[1] : hex3![1].replace(/(.)/g, '$1$1');
    const n = parseInt(digits, 16);
    const y = luminance((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
    const h = y.toString(16).padStart(2, '0');
    return `#${h}${h}${h}`;
  }

  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(
    color,
  );
  if (rgb) {
    const y = luminance(Number(rgb[1]), Number(rgb[2]), Number(rgb[3]));
    return rgb[4] !== undefined ? `rgba(${y}, ${y}, ${y}, ${rgb[4]})` : `rgb(${y}, ${y}, ${y})`;
  }

  return color;
}

/** Returns the color for the current mode: grayscale in low-power mode, unchanged otherwise. */
export function colorForMode(color: string, lowPower: boolean): string {
  return lowPower ? toMonochrome(color) : color;
}
