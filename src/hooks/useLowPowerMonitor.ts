// useLowPowerMonitor.ts
// Mirrors OS battery state (battery saver + battery level) into the store and
// applies the effective low-power mode to BLE polling rate and the UI throttle.

import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Battery from 'expo-battery';
import { useVescStore } from '../store/useVescStore';
import {
  NORMAL_REFRESH_HZ,
  LOW_POWER_REFRESH_HZ,
  pollHzFor,
  resolveLowPowerActive,
} from '../utils/lowPower';
import VescBLE from '../ble/VescBLE';
import { setRefreshRateHint } from '../native/BitDriveDisplay';

/** How often the OS battery state is re-read while the app is open. */
const POWER_STATE_POLL_MS = 20000;

export function useLowPowerMonitor(): void {
  const setting = useVescStore((s) => s.settings.low_power_mode ?? 'auto');
  const systemLowPower = useVescStore((s) => s.systemLowPower);
  const batteryLevel = useVescStore((s) => s.batteryLevel);
  const setLowPowerInputs = useVescStore((s) => s.setLowPowerInputs);

  // Read OS signals and keep them updated.
  useEffect(() => {
    let mounted = true;

    const readPowerState = () =>
      Battery.getPowerStateAsync()
        .then((state) => {
          if (!mounted) return;
          setLowPowerInputs({
            systemLowPower: state.lowPowerMode,
            batteryLevel: state.batteryLevel >= 0 ? state.batteryLevel : null,
          });
        })
        .catch(() => {});

    readPowerState();
    // Battery events can be missed or arrive late, so also re-read on resume and periodically
    // while the app is open. The read is a cheap sticky-intent query.
    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') readPowerState();
    });
    const pollId = setInterval(readPowerState, POWER_STATE_POLL_MS);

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
      appStateSub.remove();
      clearInterval(pollId);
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

  // Apply the panel refresh-rate hint. Re-applied when the app returns to the foreground:
  // Android and vendor skins can reset window attributes when the activity is recreated.
  useEffect(() => {
    const apply = () => {
      // Ask for the lowest practical rate; Android snaps it to what the panel supports.
      setRefreshRateHint(active ? LOW_POWER_REFRESH_HZ : NORMAL_REFRESH_HZ)
        .then((info) => {
          if (!info) {
            console.warn('[LOWPOWER] refresh hint skipped: native module unavailable');
            return;
          }
          console.log(
            `[LOWPOWER] refresh hint requested=${info.requested ?? 'default'} ` +
              `window=[${info.windowMin},${info.windowMax}] ` +
              `display=${info.displayRefreshRate}Hz`,
          );
        })
        .catch((err) => console.warn('[LOWPOWER] refresh hint failed:', err?.message));
    };

    apply();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') apply();
    });
    return () => sub.remove();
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
