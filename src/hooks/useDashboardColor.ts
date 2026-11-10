// useDashboardColor.ts
// Returns a color resolver for dashboard views: decorative colors turn gray in low-power mode.

import { useCallback } from 'react';
import { colorForMode } from '../utils/monochrome';
import { useLowPowerActive } from './useLowPowerMonitor';

export function useDashboardColor(): (hex: string) => string {
  const lowPower = useLowPowerActive();
  return useCallback((hex: string) => colorForMode(hex, lowPower), [lowPower]);
}
