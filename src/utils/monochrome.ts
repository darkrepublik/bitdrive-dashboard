// monochrome.ts
// Low-power palette: decorative hues become neutral gray, status colors keep their hue.
// Status colors (temperature, battery, RPM zones, LEDs, faults) must stay readable at a glance.

/** Upper-case status hues used by the dashboards. These are never grayed out. */
export const STATUS_HUES: ReadonlySet<string> = new Set([
  '#00E676', // ok / green
  '#76FF03',
  '#AEEA00',
  '#CCFF00',
  '#27D17F',
  '#008B00',
  '#D4A000', // caution / yellow
  '#FFD600',
  '#FFB300',
  '#FFAB00',
  '#E65100', // warning / orange
  '#FF9100',
  '#FF6D00',
  '#FF1744', // danger / red
  '#FF3D5A',
  '#D50000',
  '#00D4FF', // cold temperature
  '#D4FF00', // speed readout (dark theme): must stay lime, not gray
  '#7E9B00', // speed readout (light theme)
]);

/** Converts a 6-digit hex color to its luminance-equivalent gray. Other formats pass through. */
export function toMonochrome(hex: string): string {
  const match = /^#([0-9A-Fa-f]{6})$/.exec(hex);
  if (!match) return hex;
  const n = parseInt(match[1], 16);
  const r = (n >> 16) & 0xff;
  const g = (n >> 8) & 0xff;
  const b = n & 0xff;
  const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  const h = y.toString(16).padStart(2, '0');
  return `#${h}${h}${h}`;
}

/** Returns the color for the current mode: grayscale for decorative hues in low-power mode. */
export function colorForMode(hex: string, lowPower: boolean): string {
  if (!lowPower) return hex;
  if (STATUS_HUES.has(hex.toUpperCase())) return hex;
  return toMonochrome(hex);
}
