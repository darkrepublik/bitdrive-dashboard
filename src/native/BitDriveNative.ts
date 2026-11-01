// BitDriveNative.ts
// Bridge to native Android module for background BLE service and widget data.
// On web/iOS, gracefully degrades to no-op stubs.

import { Platform, NativeModules } from 'react-native';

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
  canRequestPackageInstalls(): boolean;
  openInstallPermissionSettings(): void;
  installApk(fileUri: string): Promise<string>;
}

const noop: BitDriveNativeInterface = {
  startBackgroundService() {},
  stopBackgroundService() {},
  updateWidgetData() {},
  canRequestPackageInstalls() {
    return true;
  },
  openInstallPermissionSettings() {},
  async installApk() {
    return 'NOOP';
  },
};

const BitDriveNative: BitDriveNativeInterface = NativeModules.BitDriveNative || noop;

if (NativeModules.BitDriveNative) {
  console.log('[BitDriveNative] Native module loaded');
} else {
  console.log('[BitDriveNative] Native module not available, using no-op');
}

export default BitDriveNative;
