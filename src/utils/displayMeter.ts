// displayMeter.ts
// Pure helpers for the optional on-screen display meter (panel Hz + frames drawn per second).

/** Frames per second from a frame count measured over `elapsedMs`. Invalid input gives 0. */
export function computeFps(frames: number, elapsedMs: number): number {
  if (!Number.isFinite(frames) || !Number.isFinite(elapsedMs) || frames < 0 || elapsedMs <= 0) {
    return 0;
  }
  return (frames * 1000) / elapsedMs;
}

/** Label for the meter, e.g. "20 Hz · 10 fps". Unknown values show "--". */
export function formatDisplayMeter(hz: number | null, fps: number | null): string {
  const hzText = hz === null || !Number.isFinite(hz) ? '--' : String(Math.round(hz));
  const fpsText = fps === null || !Number.isFinite(fps) ? '--' : String(Math.round(fps));
  return `${hzText} Hz · ${fpsText} fps`;
}
