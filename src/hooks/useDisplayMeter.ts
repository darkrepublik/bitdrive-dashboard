// useDisplayMeter.ts
// Samples the panel refresh rate and the frames the app draws, once per second, while enabled.

import { useEffect, useState } from 'react';
import {
  getRefreshRateInfo,
  readFrameCounter,
  startFrameCounter,
  stopFrameCounter,
} from '../native/BitDriveDisplay';
import { computeFps, formatDisplayMeter } from '../utils/displayMeter';

export interface DisplayMeterReading {
  hz: number | null;
  fps: number | null;
}

export function useDisplayMeter(enabled: boolean): DisplayMeterReading {
  const [reading, setReading] = useState<DisplayMeterReading>({ hz: null, fps: null });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    startFrameCounter().catch(() => {});
    const id = setInterval(async () => {
      try {
        const [info, frames] = await Promise.all([getRefreshRateInfo(), readFrameCounter()]);
        if (cancelled) return;
        const next = {
          hz: info?.displayRefreshRate ?? null,
          fps: frames ? computeFps(frames.frames, frames.elapsedMs) : null,
        };
        console.log(`[METER] ${formatDisplayMeter(next.hz, next.fps)}`);
        setReading(next);
      } catch {
        // Meter is diagnostic only: ignore transient native errors.
      }
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(id);
      stopFrameCounter().catch(() => {});
    };
  }, [enabled]);

  return reading;
}
