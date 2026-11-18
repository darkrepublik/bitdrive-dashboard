// BitDriveDisplay.ts
// JS bridge for the native refresh-rate hint (Android only). No-ops elsewhere.

import { NativeModules, Platform } from 'react-native';

export interface RefreshRateInfo {
  requested?: number;
  windowMin?: number;
  windowMax?: number;
  windowRate?: number;
  displayRefreshRate?: number;
  displayMode?: string;
  supportedRefreshRates?: number[];
}

const native = Platform.OS === 'android' ? NativeModules.BitDriveDisplay : null;

export const isDisplayModuleAvailable = Boolean(native?.setRefreshRateHint);

if (Platform.OS === 'android') {
  console.log(
    `[BitDriveDisplay] refresh-rate module ${isDisplayModuleAvailable ? 'available' : 'NOT available'}`,
  );
}

/**
 * Requests a refresh-rate range for the current window.
 * `0` restores the system default. Android may snap the request to a supported mode.
 */
export async function setRefreshRateHint(hz: number): Promise<RefreshRateInfo | null> {
  if (!native?.setRefreshRateHint) return null;
  return native.setRefreshRateHint(hz);
}

/** Reads the current window hint and the panel's active refresh rate. */
export async function getRefreshRateInfo(): Promise<RefreshRateInfo | null> {
  if (!native?.getRefreshRateInfo) return null;
  return native.getRefreshRateInfo();
}

export interface FrameCounterReading {
  frames: number;
  elapsedMs: number;
}

/** Starts counting the frames the app draws (Android only). Resolves false when unavailable. */
export async function startFrameCounter(): Promise<boolean> {
  if (!native?.startFrameCounter) return false;
  return native.startFrameCounter();
}

export async function stopFrameCounter(): Promise<boolean> {
  if (!native?.stopFrameCounter) return false;
  return native.stopFrameCounter();
}

/** Frames drawn since the previous read, with the elapsed time. */
export async function readFrameCounter(): Promise<FrameCounterReading | null> {
  if (!native?.readFrameCounter) return null;
  return native.readFrameCounter();
}
