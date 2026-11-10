// useLowPowerMonitor.ts
// Mirrors OS battery state (battery saver + battery level) into the store and
// applies the effective low-power mode to BLE polling rate and the UI throttle.

import { useEffect } from 'react';
import * as Battery from 'expo-battery';
import { useVescStore } from '../store/useVescStore';
import { pollHzFor, resolveLowPowerActive } from '../utils/lowPower';
import VescBLE from '../ble/VescBLE';

export function useLowPowerMonitor(): void {
  const setting = useVescStore((s) => s.settings.low_power_mode ?? 'auto');
  const systemLowPower = useVescStore((s) => s.systemLowPower);
  const batteryLevel = useVescStore((s) => s.batteryLevel);
  const setLowPowerInputs = useVescStore((s) => s.setLowPowerInputs);

  // Read OS signals and keep them updated.
  useEffect(() => {
    let mounted = true;

    Battery.getPowerStateAsync()
      .then((state) => {
        if (!mounted) return;
        setLowPowerInputs({
          systemLowPower: state.lowPowerMode,
          batteryLevel: state.batteryLevel >= 0 ? state.batteryLevel : null,
        });
      })
      .catch(() => {});

    // Subscriptions may be missing on unsupported platforms (web, some test mocks).
    let powerSub: { remove?: () => void } | undefined;
    let levelSub: { remove?: () => void } | undefined;
    try {
      powerSub = Battery.addLowPowerModeListener((event) => {
        setLowPowerInputs({ systemLowPower: event.lowPowerMode });
      });
      levelSub = Battery.addBatteryLevelListener((event) => {
        setLowPowerInputs({ batteryLevel: event.batteryLevel >= 0 ? event.batteryLevel : null });
      });
    } catch {
      // Battery events unavailable: the mode still works with manual on/off.
    }

    return () => {
      mounted = false;
      powerSub?.remove?.();
      levelSub?.remove?.();
    };
  }, [setLowPowerInputs]);

  // Apply the effective mode to BLE polling. Only restarts polling when the rate changes
  // and a connection is live, so connect/disconnect flows keep their own control.
  const active = resolveLowPowerActive(setting, systemLowPower, batteryLevel);
  useEffect(() => {
    const state = useVescStore.getState();
    if (state.connectionState !== 'connected') return;
    const hz = pollHzFor(active);
    if (VescBLE.getPollingHz() === hz) return;
    VescBLE.startPolling(VescBLE.getPolledEscIds(), hz);
  }, [active]);
}

/** Polling rate for the current effective mode, read outside React (e.g. on connect). */
export function currentPollHz(): number {
  const s = useVescStore.getState();
  return pollHzFor(
    resolveLowPowerActive(s.settings.low_power_mode ?? 'auto', s.systemLowPower, s.batteryLevel),
  );
}

/** Whether low-power mode is currently effective. Primitive result, so selectors stay cheap. */
export function useLowPowerActive(): boolean {
  return useVescStore((s) =>
    resolveLowPowerActive(s.settings.low_power_mode ?? 'auto', s.systemLowPower, s.batteryLevel),
  );
}
