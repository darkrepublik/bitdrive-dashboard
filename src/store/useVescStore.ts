// useVescStore.ts
// Zustand store for managing VESC telemetry state, historical data buffers, and configurations.

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VescValues, VescMcConfig, VescAppConfig, VescMcConfTemp } from '../ble/VescPacket';
import VescBLE from '../ble/VescBLE';
import { erpmToKmh, erpmToSpeed } from '../utils/speedCalculator';
import {
  MAX_HISTORY_SAMPLES,
  ROLLING_WINDOW_MS,
  ROLLING_SNAPSHOT_INTERVAL_MS,
  calculateBatteryPercentage,
  DashboardIndicatorId,
  DEFAULT_DASHBOARD_INDICATORS,
  DashboardTheme,
  normalizeDashboardTheme,
  normalizeDashboardIndicators,
} from '../utils/constants';
import BitDriveNative from '../native/BitDriveNative';
import type { LowPowerSetting } from '../utils/lowPower';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Accelerometer } from 'expo-sensors';
import { resolvePolledEscIds } from '../utils/escIds';

export interface VescSettings {
  motor_poles: number;
  gear_ratio: number;
  wheel_diameter_mm: number;
  speed_unit: 'kmh' | 'mph';
  temp_fet_warning: number;
  temp_fet_danger: number;
  temp_motor_warning: number;
  temp_motor_danger: number;
  voltage_warning_per_cell: number;
  voltage_danger_per_cell: number;
  battery_voltage_cutoff_total?: number;
  current_warning: number;
  current_danger: number;
  battery_cells: number;
  battery_cells_parallel: number;
  cell_capacity_ah: number;
  theme?: 'dark' | 'light';
  language?: 'en' | 'es';
  amoled_mode?: boolean;
  keep_screen_awake?: boolean;
  use_gps_speed?: boolean;
  auto_record_logs?: boolean;
  /** Skip the "saved permanently in the VESC" notice before changing traction control. */
  tc_confirm_skip?: boolean;
  /** Shows a small badge with the panel refresh rate and the frames drawn per second. */
  show_display_meter?: boolean;
  auto_connect_last_device?: boolean;
  use_gforce?: boolean;
  gforce_only_connected?: boolean;
  dashboard_theme?: DashboardTheme;
  dashboard_indicators?: DashboardIndicatorId[];
  low_power_mode?: LowPowerSetting;
}

export interface HistorySnapshot {
  timestamp: number;
  wattHours: number;
  distance: number;
}

export interface VescHistory {
  speed: number[];
  current: number[];
  temp: number[];
  voltage: number[];
}

export interface DriveModeProfile {
  current_scale: number; // e.g. 45%
  brake_scale: number; // e.g. 60%
  max_watt: number; // e.g. 800 W
  max_speed: number; // km/h, 0 for unrestricted
}

export const DEFAULT_DRIVE_MODE_PROFILES: Record<1 | 2 | 3, DriveModeProfile> = {
  1: { current_scale: 45, brake_scale: 60, max_watt: 800, max_speed: 25 },
  2: { current_scale: 75, brake_scale: 85, max_watt: 2200, max_speed: 45 },
  3: { current_scale: 100, brake_scale: 100, max_watt: 1500000, max_speed: 0 },
};

interface VescState {
  connectionState: 'connected' | 'disconnected' | 'connecting' | 'error';
  devices: any[];
  activeEscId: number;
  polledEscIds: number[];
  values: Record<number, VescValues>;
  history: Record<number, VescHistory>;
  rollingHistory5Min: HistorySnapshot[];
  sessionDistance: number; // km
  sessionDuration: number; // seconds
  lastUpdateTime: number | null;
  settings: VescSettings;
  isScanning: boolean;
  odo: number; // total accumulated km
  sessionMaxPower: number; // peak watts in this session
  sessionTopSpeed: number; // peak speed in km/h
  lastSavedOdo: number; // throttle anchor
  gpsSpeedKmh: number;
  gpsError: 'permission_denied' | 'disabled' | null;
  gForce: number;
  driveMode: 1 | 2 | 3 | 0;
  driveModeProfiles: Record<1 | 2 | 3, DriveModeProfile>;
  tractionControlEnabled: boolean;
  /** Reason the last traction control change failed (null when it succeeded). */
  tractionControlError: string | null;
  /** Real CAN ID (controller_id) of the controller the phone is connected to, if known. */
  localCanId: number | null;
  mcConfigs: Record<number, VescMcConfig>;
  appConfigs: Record<number, VescAppConfig>;
  isConfigLoading: boolean;

  // Actions
  setConnectionState: (state: 'connected' | 'disconnected' | 'connecting' | 'error') => void;
  // Low-power inputs from the OS (not persisted). Use resolveLowPowerActive for the decision.
  systemLowPower: boolean;
  batteryLevel: number | null; // 0-1, null when unknown
  setLowPowerInputs: (inputs: { systemLowPower?: boolean; batteryLevel?: number | null }) => void;
  setDevices: (devices: any[]) => void;
  setIsScanning: (scanning: boolean) => void;
  setActiveEscId: (escId: number) => void;
  setPolledEscIds: (escIds: number[]) => void;
  addConfiguredEscId: (escId: number) => Promise<void>;
  removeConfiguredEscId: (escId: number) => Promise<void>;
  scanCanDevices: () => Promise<number[]>;
  updateValues: (escId: number, incomingValues: VescValues) => void;
  triggerFault: (escId: number, faultCode: number) => void;
  updateSettings: (settings: Partial<VescSettings>) => Promise<void>;
  loadSettings: () => Promise<void>;
  resetSession: () => void;
  setDriveMode: (mode: 1 | 2 | 3 | 0, targetEscId?: number | 'all') => Promise<boolean>;
  updateDriveModeProfile: (mode: 1 | 2 | 3, profile: Partial<DriveModeProfile>) => Promise<void>;
  fetchMcConfig: (escId: number) => Promise<VescMcConfig | null>;
  applyMcConfig: (
    escId: number,
    currents: {
      current_max?: number;
      current_min?: number;
      in_current_max?: number;
      in_current_min?: number;
    },
  ) => Promise<boolean>;
  fetchAppConfig: (escId: number) => Promise<VescAppConfig | null>;
  setTractionControl: (escId: number | 'all', enabled: boolean) => Promise<boolean>;
  toggleTractionControl: (escId?: number | 'all') => Promise<boolean>;
  syncHardwareOnConnect: () => Promise<void>;
}

const DEFAULT_SETTINGS: VescSettings = {
  motor_poles: 14,
  gear_ratio: 4.2,
  wheel_diameter_mm: 107,
  speed_unit: 'kmh',
  temp_fet_warning: 65,
  temp_fet_danger: 80,
  temp_motor_warning: 80,
  temp_motor_danger: 100,
  voltage_warning_per_cell: 3.4,
  voltage_danger_per_cell: 3.1,
  battery_voltage_cutoff_total: 37.2,
  current_warning: 50,
  current_danger: 70,
  battery_cells: 12,
  battery_cells_parallel: 4,
  cell_capacity_ah: 4.0,
  theme: 'dark',
  language: 'en',
  amoled_mode: false,
  keep_screen_awake: true,
  low_power_mode: 'auto',
  use_gps_speed: false,
  auto_record_logs: false,
  tc_confirm_skip: false,
  show_display_meter: false,
  auto_connect_last_device: false,
  use_gforce: true,
  gforce_only_connected: true,
  dashboard_theme: 'pixelated',
  dashboard_indicators: [...DEFAULT_DASHBOARD_INDICATORS],
};

const createEmptyHistory = (): VescHistory => ({
  speed: Array(MAX_HISTORY_SAMPLES).fill(0),
  current: Array(MAX_HISTORY_SAMPLES).fill(0),
  temp: Array(MAX_HISTORY_SAMPLES).fill(0),
  voltage: Array(MAX_HISTORY_SAMPLES).fill(0),
});

let gpsSubscription: any = null;
let accelSubscription: any = null;

// Widget update throttle — at most once per second
let lastWidgetUpdate = 0;

// Edge-tracking for haptic alerts — fire only when a threshold is first crossed,
// not on every telemetry sample (polling runs ~10Hz, which would buzz continuously).
type HapticSeverity = 'none' | 'warning' | 'danger';
let lastHapticSeverity: HapticSeverity = 'none';
let lastHapticFaultCode = 0;

const sendWidgetUpdate = (state: ReturnType<typeof useVescStore.getState>) => {
  try {
    const now = Date.now();
    if (now - lastWidgetUpdate < 1000) return;
    lastWidgetUpdate = now;

    const activeId = state.activeEscId;
    const values = state.values[activeId];
    if (!values || typeof values.rpm !== 'number' || typeof values.v_in !== 'number') return;

    // Guard against division by zero in speed calc
    if (
      !state.settings.motor_poles ||
      !state.settings.gear_ratio ||
      !state.settings.wheel_diameter_mm
    )
      return;

    const speedKmh = erpmToSpeed(values.rpm, state.settings);
    if (!isFinite(speedKmh)) return;

    const batteryCells = state.settings.battery_cells || 12;
    const minCellVoltage = state.settings.voltage_danger_per_cell || 3.1;
    const packCutoff = state.settings.battery_voltage_cutoff_total;
    const batteryPct = calculateBatteryPercentage(
      values.v_in,
      batteryCells,
      minCellVoltage,
      undefined,
      packCutoff,
    );

    if (BitDriveNative && typeof BitDriveNative.updateWidgetData === 'function') {
      BitDriveNative.updateWidgetData(
        speedKmh.toFixed(0),
        state.settings.speed_unit === 'mph' ? 'MPH' : 'KM/H',
        values.v_in.toFixed(1),
        batteryPct.toString(),
        values.temp_fet.toFixed(0),
        state.connectionState === 'connected',
      );
    }
  } catch (e) {
    // Silently ignore widget errors — don't crash the app
  }
};

const startGpsTracking = async () => {
  if (gpsSubscription) return;
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      console.warn('[GPS STORE] Foreground location permissions denied');
      useVescStore.setState({ gpsError: 'permission_denied', gpsSpeedKmh: 0 });
      return;
    }

    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) {
      console.warn('[GPS STORE] Location services disabled');
      useVescStore.setState({ gpsError: 'disabled', gpsSpeedKmh: 0 });
      return;
    }

    useVescStore.setState({ gpsError: null });

    gpsSubscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 400,
        distanceInterval: 0,
      },
      (location) => {
        const speedMs = location.coords.speed;
        if (speedMs !== null && speedMs >= 0.278) {
          // Filter out jitter below ~1 km/h
          const speedKmh = speedMs * 3.6;
          useVescStore.setState({ gpsSpeedKmh: speedKmh, gpsError: null });
        } else {
          useVescStore.setState({ gpsSpeedKmh: 0 });
        }
      },
    );
  } catch (err) {
    console.error('[GPS STORE] watchPositionAsync error:', err);
    useVescStore.setState({ gpsError: 'disabled', gpsSpeedKmh: 0 });
  }
};

const stopGpsTracking = () => {
  if (gpsSubscription) {
    gpsSubscription.remove();
    gpsSubscription = null;
  }
  useVescStore.setState({ gpsSpeedKmh: 0, gpsError: null });
};

let lastMagnitude = 1.0;
const startAccelerometer = () => {
  if (accelSubscription) return;
  Accelerometer.setUpdateInterval(100); // 10Hz
  accelSubscription = Accelerometer.addListener((data) => {
    const magnitude = Math.sqrt(data.x * data.x + data.y * data.y + data.z * data.z);
    const alpha = 0.08; // Stronger low-pass filter (smaller = smoother, filters road jitter)
    lastMagnitude = alpha * magnitude + (1 - alpha) * lastMagnitude;

    // Subtract gravity (1.0G) to show net force on the device
    const netG = Math.abs(lastMagnitude - 1.0);
    // Apply a deadzone threshold of 0.05G to ignore small road noise/engine jitter
    const filteredG = netG < 0.05 ? 0.0 : netG;
    useVescStore.setState({ gForce: filteredG });
  });
};

const stopAccelerometer = () => {
  if (accelSubscription) {
    accelSubscription.remove();
    accelSubscription = null;
  }
  useVescStore.setState({ gForce: 0 });
};

const syncGForceTracker = () => {
  const state = useVescStore.getState();
  const shouldRun =
    state.settings.use_gforce &&
    (!state.settings.gforce_only_connected || state.connectionState === 'connected');
  if (shouldRun) {
    startAccelerometer();
  } else {
    stopAccelerometer();
  }
};

/**
 * Pushes the active gear mode (1-3) to the VESC as temporary RAM limits.
 * Mode 0 (off) needs no push. Throws if the BLE write fails.
 */
async function pushActiveDriveMode(): Promise<void> {
  const { driveMode, driveModeProfiles, settings } = useVescStore.getState();
  if (!driveMode || driveMode < 1 || driveMode > 3) return;
  await VescBLE.setDriveMode(driveMode, 'all', driveModeProfiles[driveMode], {
    motor_poles: settings.motor_poles,
    gear_ratio: settings.gear_ratio,
    wheel_diameter_mm: settings.wheel_diameter_mm,
  });
  console.log(`[STORE] Hardware gear mode ${driveMode} parameters established in RAM`);
}

export const useVescStore = create<VescState>((set, get) => ({
  connectionState: 'disconnected',
  devices: [],
  activeEscId: 0,
  polledEscIds: [0],
  values: {},
  history: {
    0: createEmptyHistory(),
  },
  rollingHistory5Min: [],
  sessionDistance: 0,
  sessionDuration: 0,
  lastUpdateTime: null,
  settings: DEFAULT_SETTINGS,
  isScanning: false,
  odo: 0,
  sessionMaxPower: 0,
  sessionTopSpeed: 0,
  lastSavedOdo: 0,
  gpsSpeedKmh: 0,
  gpsError: null,
  gForce: 0,
  driveMode: 3,
  driveModeProfiles: DEFAULT_DRIVE_MODE_PROFILES,
  tractionControlEnabled: true,
  tractionControlError: null,
  localCanId: null,
  mcConfigs: {},
  appConfigs: {},
  isConfigLoading: false,

  systemLowPower: false,
  batteryLevel: null,

  setLowPowerInputs: (inputs) => {
    set({
      ...(inputs.systemLowPower !== undefined ? { systemLowPower: inputs.systemLowPower } : {}),
      ...(inputs.batteryLevel !== undefined ? { batteryLevel: inputs.batteryLevel } : {}),
    });
  },

  setConnectionState: (state) => {
    set({ connectionState: state });
    // Clear widget on disconnect
    if (state === 'disconnected') {
      try {
        BitDriveNative.updateWidgetData('--', 'KM/H', '--', '--', '--', false);
      } catch (e) {}
    }
    syncGForceTracker();
  },

  setDevices: (devices) => set({ devices }),

  setIsScanning: (isScanning) => set({ isScanning }),

  setActiveEscId: (activeEscId) => set({ activeEscId }),

  setPolledEscIds: (polledEscIds) => {
    const uniqueIds = Array.from(new Set(polledEscIds)).sort((a, b) => a - b);
    const history = { ...get().history };
    uniqueIds.forEach((id) => {
      if (!history[id]) {
        history[id] = createEmptyHistory();
      }
    });

    const currentActive = get().activeEscId;
    let nextActive = currentActive;
    if (uniqueIds.length > 0 && !uniqueIds.includes(currentActive)) {
      nextActive = uniqueIds[0];
    }

    set({ polledEscIds: uniqueIds, history, activeEscId: nextActive });
    AsyncStorage.setItem('vesc_polled_esc_ids', JSON.stringify(uniqueIds)).catch(() => {});
  },

  addConfiguredEscId: async (escId: number) => {
    const current = get().polledEscIds;
    if (!current.includes(escId)) {
      const updated = Array.from(new Set([...current, escId])).sort((a, b) => a - b);
      get().setPolledEscIds(updated);
      if (get().connectionState === 'connected') {
        VescBLE.startPolling(updated, 10);
      }
    }
  },

  removeConfiguredEscId: async (escId: number) => {
    if (escId === 0) return; // Master ESC 0 cannot be removed
    const current = get().polledEscIds;
    const updated = current.filter((id) => id !== escId);
    get().setPolledEscIds(updated);
    if (get().connectionState === 'connected') {
      VescBLE.startPolling(updated, 10);
    }
  },

  scanCanDevices: async () => {
    try {
      const detected = await VescBLE.scanCanDevices();
      // Keep master (0) and ONLY the actual responding CAN bus slave IDs.
      // No answer from the bus keeps the current list untouched.
      const activeEscs = resolvePolledEscIds(detected, get().polledEscIds);
      get().setPolledEscIds(activeEscs);
      if (get().connectionState === 'connected') {
        VescBLE.startPolling(activeEscs, 10);
      }
      return activeEscs;
    } catch (e) {
      console.warn('[STORE] scanCanDevices error:', e);
      return get().polledEscIds;
    }
  },

  updateValues: (escId, incomingValues) => {
    const now = Date.now();
    const state = get();
    const currentValues = { ...state.values, [escId]: incomingValues };

    // Calculate speed in kmh using configured settings or GPS speed
    const speedKmh = state.settings.use_gps_speed
      ? state.gpsSpeedKmh
      : erpmToKmh(
          incomingValues.rpm,
          state.settings.motor_poles,
          state.settings.gear_ratio,
          state.settings.wheel_diameter_mm,
        );

    // Update circular history buffer for this ESC
    const escHistory = state.history[escId] || createEmptyHistory();

    const speedHistory = [...escHistory.speed.slice(1), speedKmh];
    const currentHistory = [...escHistory.current.slice(1), incomingValues.current_motor];
    const tempHistory = [...escHistory.temp.slice(1), incomingValues.temp_fet];
    const voltageHistory = [...escHistory.voltage.slice(1), incomingValues.v_in];

    const updatedHistory = {
      ...state.history,
      [escId]: {
        speed: speedHistory,
        current: currentHistory,
        temp: tempHistory,
        voltage: voltageHistory,
      },
    };

    // Calculate session metrics (distance & time) only from the active ESC
    let addedDistance = 0;
    let addedDuration = 0;
    let newLastUpdateTime = state.lastUpdateTime;

    if (escId === state.activeEscId) {
      if (state.lastUpdateTime !== null) {
        const deltaMs = now - state.lastUpdateTime;
        addedDuration = deltaMs / 1000.0;

        // delta distance = speed_kmh * delta_hours
        const deltaHours = deltaMs / (1000.0 * 3600.0);
        addedDistance = speedKmh * deltaHours;
      }
      newLastUpdateTime = now;
    }

    // Dynamic threshold safety alert vibrations — edge-triggered on crossings only.
    if (escId === state.activeEscId) {
      const thresholds = state.settings;
      let severity: HapticSeverity = 'none';
      if (
        incomingValues.temp_fet >= thresholds.temp_fet_danger ||
        incomingValues.temp_motor >= thresholds.temp_motor_danger ||
        incomingValues.current_motor >= thresholds.current_danger
      ) {
        severity = 'danger';
      } else if (
        incomingValues.temp_fet >= thresholds.temp_fet_warning ||
        incomingValues.temp_motor >= thresholds.temp_motor_warning ||
        incomingValues.current_motor >= thresholds.current_warning
      ) {
        severity = 'warning';
      }

      // Fire on escalation only: none/warning -> danger, or none -> warning.
      if (severity === 'danger' && lastHapticSeverity !== 'danger') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else if (severity === 'warning' && lastHapticSeverity === 'none') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      lastHapticSeverity = severity;

      // Reset fault edge-tracking once the fault clears so the next one re-alerts.
      if (incomingValues.fault_code === 0) {
        lastHapticFaultCode = 0;
      }
    }

    // Track peak power in Watts
    const powerW = incomingValues.v_in * incomingValues.current_input;
    const nextMaxPower = Math.max(state.sessionMaxPower, powerW);

    // Track session top speed (km/h) – only on active ESC
    const nextTopSpeed =
      escId === state.activeEscId
        ? Math.max(state.sessionTopSpeed, speedKmh)
        : state.sessionTopSpeed;

    // Record rolling history snapshot for 5-minute average range calculations (only on active ESC)
    let updatedRollingHistory = state.rollingHistory5Min;
    if (escId === state.activeEscId) {
      const lastSnapshot = state.rollingHistory5Min[state.rollingHistory5Min.length - 1];
      if (!lastSnapshot || now - lastSnapshot.timestamp >= 1000) {
        const newSnapshot = {
          timestamp: now,
          wattHours: incomingValues.watt_hours,
          distance: state.sessionDistance + addedDistance,
        };
        const fiveMinutesAgo = now - 300 * 1000;
        updatedRollingHistory = [...state.rollingHistory5Min, newSnapshot].filter(
          (s) => s.timestamp >= fiveMinutesAgo,
        );
      }
    }

    // Accumulate total odometer (odo) and throttle AsyncStorage write to roughly every 100m
    const nextOdo = state.odo + addedDistance;
    if (nextOdo - state.lastSavedOdo > 0.1) {
      AsyncStorage.setItem('vesc_odo', nextOdo.toString());
      set({
        values: currentValues,
        history: updatedHistory,
        rollingHistory5Min: updatedRollingHistory,
        sessionDistance: state.sessionDistance + addedDistance,
        sessionDuration: state.sessionDuration + addedDuration,
        lastUpdateTime: newLastUpdateTime,
        sessionMaxPower: nextMaxPower,
        sessionTopSpeed: nextTopSpeed,
        odo: nextOdo,
        lastSavedOdo: nextOdo,
      });
    } else {
      set({
        values: currentValues,
        history: updatedHistory,
        rollingHistory5Min: updatedRollingHistory,
        sessionDistance: state.sessionDistance + addedDistance,
        sessionDuration: state.sessionDuration + addedDuration,
        lastUpdateTime: newLastUpdateTime,
        sessionMaxPower: nextMaxPower,
        sessionTopSpeed: nextTopSpeed,
        odo: nextOdo,
      });
    }

    // Update home screen widget
    sendWidgetUpdate(get());
  },

  triggerFault: (escId, faultCode) => {
    // Edge-triggered: alert only when a new/changed fault appears on the active ESC,
    // not on every poll while the same fault persists (which would buzz continuously).
    if (faultCode !== 0 && escId === get().activeEscId && faultCode !== lastHapticFaultCode) {
      lastHapticFaultCode = faultCode;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      console.warn(`[VESC STORE] Fault Code Detected on ESC ${escId}: ${faultCode}`);
    }
  },

  updateSettings: async (newSettings) => {
    const updated = { ...get().settings, ...newSettings };
    set({ settings: updated });

    try {
      await AsyncStorage.setItem('vesc_settings', JSON.stringify(updated));
      console.log(
        '[STORE] Settings saved successfully:',
        updated.battery_cells + 'S, ' + updated.speed_unit,
      );
    } catch (e) {
      console.error('[STORE] AsyncStorage save failed:', e);
      // Continue — settings are in memory even if persist fails
    }

    // Handle GPS dynamic state (web-safe: will fail silently)
    if (newSettings.use_gps_speed !== undefined) {
      try {
        if (newSettings.use_gps_speed) {
          startGpsTracking();
        } else {
          stopGpsTracking();
        }
      } catch (e) {
        /* not available on web */
      }
    }

    // Handle G-Force dynamic state (web-safe)
    try {
      syncGForceTracker();
    } catch (e) {
      /* not available on web */
    }
  },

  loadSettings: async () => {
    try {
      const savedSettings = await AsyncStorage.getItem('vesc_settings');
      const savedOdo = await AsyncStorage.getItem('vesc_odo');

      const loadedState: Partial<VescState> = {};
      if (savedSettings) {
        // Merge defaults FIRST to ensure all new fields exist, then saved values
        const parsed = JSON.parse(savedSettings);
        const s: VescSettings = { ...DEFAULT_SETTINGS, ...parsed };
        // Ensure critical fields are valid numbers (> 0)
        if (typeof s.battery_cells !== 'number' || s.battery_cells < 1) s.battery_cells = 12;
        if (typeof s.battery_cells_parallel !== 'number' || s.battery_cells_parallel < 1)
          s.battery_cells_parallel = 4;
        if (typeof s.cell_capacity_ah !== 'number' || s.cell_capacity_ah <= 0)
          s.cell_capacity_ah = 4.0;
        if (typeof s.motor_poles !== 'number' || s.motor_poles <= 0) s.motor_poles = 14;
        if (typeof s.gear_ratio !== 'number' || s.gear_ratio <= 0) s.gear_ratio = 4.2;
        if (typeof s.wheel_diameter_mm !== 'number' || s.wheel_diameter_mm <= 0)
          s.wheel_diameter_mm = 107;
        if (typeof s.temp_fet_warning !== 'number' || s.temp_fet_warning <= 0)
          s.temp_fet_warning = 65;
        if (typeof s.temp_fet_danger !== 'number' || s.temp_fet_danger <= 0) s.temp_fet_danger = 80;
        if (typeof s.temp_motor_warning !== 'number' || s.temp_motor_warning <= 0)
          s.temp_motor_warning = 80;
        if (typeof s.temp_motor_danger !== 'number' || s.temp_motor_danger <= 0)
          s.temp_motor_danger = 100;
        if (typeof s.current_warning !== 'number' || s.current_warning <= 0) s.current_warning = 50;
        if (typeof s.current_danger !== 'number' || s.current_danger <= 0) s.current_danger = 70;
        if (typeof s.voltage_warning_per_cell !== 'number' || s.voltage_warning_per_cell <= 0)
          s.voltage_warning_per_cell = 3.4;
        if (typeof s.voltage_danger_per_cell !== 'number' || s.voltage_danger_per_cell <= 0) {
          s.voltage_danger_per_cell = 3.1;
        } else if (s.voltage_danger_per_cell < 3.0) {
          s.voltage_danger_per_cell = 3.1;
        }
        if (
          typeof s.battery_voltage_cutoff_total !== 'number' ||
          s.battery_voltage_cutoff_total <= 0
        ) {
          s.battery_voltage_cutoff_total =
            (s.battery_cells || 12) * (s.voltage_danger_per_cell || 3.1);
        }
        s.dashboard_theme = normalizeDashboardTheme(s.dashboard_theme);
        s.dashboard_indicators = normalizeDashboardIndicators(s.dashboard_indicators);
        loadedState.settings = s;
      } else {
        loadedState.settings = DEFAULT_SETTINGS;
      }
      if (savedOdo) {
        const parsedOdo = parseFloat(savedOdo);
        if (!isNaN(parsedOdo)) {
          loadedState.odo = parsedOdo;
          loadedState.lastSavedOdo = parsedOdo;
        }
      }

      const savedDriveMode = await AsyncStorage.getItem('vesc_drive_mode');
      if (savedDriveMode) {
        const modeNum = parseInt(savedDriveMode, 10);
        if (modeNum === 0 || modeNum === 1 || modeNum === 2 || modeNum === 3) {
          loadedState.driveMode = modeNum as 1 | 2 | 3 | 0;
        }
      }

      const savedProfiles = await AsyncStorage.getItem('vesc_drive_mode_profiles');
      if (savedProfiles) {
        try {
          const parsedProfiles = JSON.parse(savedProfiles);
          if (parsedProfiles && parsedProfiles[1] && parsedProfiles[2] && parsedProfiles[3]) {
            loadedState.driveModeProfiles = {
              1: { ...DEFAULT_DRIVE_MODE_PROFILES[1], ...parsedProfiles[1] },
              2: { ...DEFAULT_DRIVE_MODE_PROFILES[2], ...parsedProfiles[2] },
              3: { ...DEFAULT_DRIVE_MODE_PROFILES[3], ...parsedProfiles[3] },
            };
          }
        } catch (_) {}
      }

      const savedTc = await AsyncStorage.getItem('vesc_tc_enabled');
      if (savedTc !== null) {
        loadedState.tractionControlEnabled = savedTc === 'true';
      }

      const savedPolledIds = await AsyncStorage.getItem('vesc_polled_esc_ids');
      if (savedPolledIds) {
        try {
          const parsedIds = JSON.parse(savedPolledIds);
          if (Array.isArray(parsedIds) && parsedIds.length > 0) {
            loadedState.polledEscIds = Array.from(new Set([0, ...parsedIds])).sort((a, b) => a - b);
          }
        } catch (_) {}
      }

      set(loadedState);

      // Start global listeners
      syncGForceTracker();
      if (loadedState.settings?.use_gps_speed) {
        startGpsTracking();
      }
    } catch (e) {
      console.error('Failed to load local storage configurations:', e);
    }
  },

  resetSession: () => {
    // Clear haptic edge-tracking so alerts re-fire fresh in the new session.
    lastHapticSeverity = 'none';
    lastHapticFaultCode = 0;

    const history: Record<number, VescHistory> = {};
    get().polledEscIds.forEach((id) => {
      history[id] = createEmptyHistory();
    });
    set({
      sessionDistance: 0,
      sessionDuration: 0,
      lastUpdateTime: null,
      sessionMaxPower: 0,
      sessionTopSpeed: 0,
      history,
      rollingHistory5Min: [],
    });
  },

  setDriveMode: async (mode: 1 | 2 | 3 | 0, targetEscId: number | 'all' = 'all') => {
    try {
      set({ driveMode: mode });
      await AsyncStorage.setItem('vesc_drive_mode', mode.toString());
      if (mode === 0) {
        // Mode 0: Off / Unrestricted temporary RAM limits
        const success = await VescBLE.setDriveMode(0, targetEscId);
        return success;
      }
      const profile = get().driveModeProfiles[mode];
      const settings = get().settings;
      const success = await VescBLE.setDriveMode(mode, targetEscId, profile, {
        motor_poles: settings.motor_poles,
        gear_ratio: settings.gear_ratio,
        wheel_diameter_mm: settings.wheel_diameter_mm,
      });
      return success;
    } catch (err) {
      console.error('[STORE] Failed to set drive mode:', err);
      return false;
    }
  },

  updateDriveModeProfile: async (mode: 1 | 2 | 3, profile: Partial<DriveModeProfile>) => {
    const current = get().driveModeProfiles;
    const updated = {
      ...current,
      [mode]: { ...current[mode], ...profile },
    };
    set({ driveModeProfiles: updated });
    await AsyncStorage.setItem('vesc_drive_mode_profiles', JSON.stringify(updated)).catch(() => {});
    if (get().driveMode === mode && get().connectionState === 'connected') {
      const settings = get().settings;
      await VescBLE.setDriveMode(mode, 'all', updated[mode], {
        motor_poles: settings.motor_poles,
        gear_ratio: settings.gear_ratio,
        wheel_diameter_mm: settings.wheel_diameter_mm,
      });
    }
  },

  fetchMcConfig: async (escId: number) => {
    try {
      set({ isConfigLoading: true });
      const config = await VescBLE.readMcConf(escId);
      set((state) => ({
        isConfigLoading: false,
        mcConfigs: { ...state.mcConfigs, [escId]: config },
      }));
      return config;
    } catch (err) {
      set({ isConfigLoading: false });
      console.error(`[STORE] Failed to read MCCONF for ESC ${escId}:`, err);
      return null;
    }
  },

  applyMcConfig: async (
    escId: number,
    currents: {
      current_max?: number;
      current_min?: number;
      in_current_max?: number;
      in_current_min?: number;
    },
  ) => {
    try {
      set({ isConfigLoading: true });
      const currentMc = get().mcConfigs[escId];
      const success = await VescBLE.writeMcConf(
        escId,
        currents,
        currentMc?.rawBuffer,
        currentMc
          ? { current_max: currentMc.current_max, current_min: currentMc.current_min }
          : undefined,
      );
      if (success) {
        set((state) => {
          const prev = state.mcConfigs[escId];
          return {
            isConfigLoading: false,
            mcConfigs: {
              ...state.mcConfigs,
              [escId]: prev
                ? {
                    ...prev,
                    current_max: currents.current_max ?? prev.current_max,
                    current_min: currents.current_min ?? prev.current_min,
                    in_current_max: currents.in_current_max ?? prev.in_current_max,
                    in_current_min: currents.in_current_min ?? prev.in_current_min,
                  }
                : {
                    signature: 0,
                    current_max: currents.current_max ?? 65.0,
                    current_min: currents.current_min ?? -55.0,
                    in_current_max: currents.in_current_max ?? 50.0,
                    in_current_min: currents.in_current_min ?? -30.0,
                    rawBuffer: new Uint8Array(0),
                  },
            },
          };
        });
      } else {
        set({ isConfigLoading: false });
      }
      return success;
    } catch (err) {
      set({ isConfigLoading: false });
      console.error(`[STORE] Failed to write MCCONF for ESC ${escId}:`, err);
      return false;
    }
  },

  fetchAppConfig: async (escId: number) => {
    try {
      set({ isConfigLoading: true });
      const config = await VescBLE.readAppConf(escId);
      set((state) => ({
        isConfigLoading: false,
        appConfigs: { ...state.appConfigs, [escId]: config },
      }));
      return config;
    } catch (err) {
      set({ isConfigLoading: false });
      console.error(`[STORE] Failed to read APPCONF for ESC ${escId}:`, err);
      return null;
    }
  },

  setTractionControl: async (escId: number | 'all', enabled: boolean) => {
    // Traction control is an input application feature managed by Master ESC 0.
    // Unlike drive modes (RAM only), this is persisted to flash by the VESC, so the
    // UI only changes once VescBLE.writeAppConf has verified the result by read-back.
    const targetId = escId === 'all' ? 0 : escId;
    set({ isConfigLoading: true, tractionControlError: null });
    try {
      const verified = await VescBLE.writeAppConf(targetId, { tc_enabled: enabled });
      set((state) => ({
        isConfigLoading: false,
        tractionControlEnabled: verified.tc_enabled,
        appConfigs: { ...state.appConfigs, [targetId]: verified },
      }));
      AsyncStorage.setItem('vesc_tc_enabled', verified.tc_enabled ? 'true' : 'false').catch(
        () => {},
      );
      // The firmware re-applies its configuration after an APPCONF write, so push the
      // active gear limits again to keep the controller in sync with the UI.
      await pushActiveDriveMode().catch((modeErr) =>
        console.warn('[STORE] Could not re-apply drive mode after TC change:', modeErr),
      );
      return true;
    } catch (err) {
      set({
        isConfigLoading: false,
        tractionControlError: err instanceof Error ? err.message : String(err),
      });
      console.error('[STORE] Failed to set traction control:', err);
      return false;
    }
  },

  toggleTractionControl: async (escId: number | 'all' = 'all') => {
    const currentVal = get().tractionControlEnabled;
    return get().setTractionControl(escId, !currentVal);
  },

  syncHardwareOnConnect: async () => {
    try {
      console.log('[STORE] Synchronizing hardware gear mode on connect...');
      // Establish drive mode / gear limits on VESC RAM strictly temporarily if active
      await pushActiveDriveMode();

      // Pre-fetch Master ESC 0 App Configuration (TC) so UI accurately reflects hardware TC
      try {
        const appCfg = await VescBLE.readAppConf(0);
        set((s) => ({
          appConfigs: { ...s.appConfigs, [0]: appCfg },
          tractionControlEnabled: appCfg.tc_enabled,
          localCanId: appCfg.controller_id ?? null,
        }));
        console.log('[STORE] Pre-fetched APPCONF for ESC 0, TC is:', appCfg.tc_enabled);
      } catch (appErr) {
        console.warn('[STORE] Could not pre-fetch APPCONF on connect:', appErr);
      }
    } catch (err) {
      console.warn('[STORE] syncHardwareOnConnect error:', err);
    }
  },
}));
