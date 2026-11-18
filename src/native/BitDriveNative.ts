// BitDriveNative.ts
// Bridge to native Android module for background BLE service and widget data.
// On web/iOS, gracefully degrades to no-op stubs.

import { Platform, NativeModules } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

interface BitDriveNativeInterface {
  startBackgroundService(): void;
  stopBackgroundService(): void;
  updateWidgetData(
    speed: string,
    speedUnit: string,
    voltage: string,
    batteryPct: string,
    tempFet: string,
    connected: boolean,
  ): void;
  canRequestPackageInstalls(): Promise<boolean>;
  openInstallPermissionSettings(): void;
  installApk(fileUri: string): Promise<string>;
}

const noop: BitDriveNativeInterface = {
  startBackgroundService() {},
  stopBackgroundService() {},
  updateWidgetData() {},
  async canRequestPackageInstalls() {
    return true;
  },
  openInstallPermissionSettings() {},
  async installApk() {
    return 'NOOP';
  },
};

let nativeModule: BitDriveNativeInterface | null = null;
try {
  nativeModule = requireOptionalNativeModule<BitDriveNativeInterface>('BitDriveNative');
} catch {
  // Graceful fallback for environments without Expo Modules (tests/web)
}

const BitDriveNative: BitDriveNativeInterface =
  nativeModule || NativeModules.BitDriveNative || noop;

if (nativeModule || NativeModules.BitDriveNative) {
  console.log('[BitDriveNative] Native module loaded');
} else {
  console.log('[BitDriveNative] Native module not available, using no-op');
}

export default BitDriveNative;
