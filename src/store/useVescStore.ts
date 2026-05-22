// useVescStore.ts
// Zustand store for managing VESC telemetry state, historical data buffers, and configurations.

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VescValues } from '../ble/VescPacket';
import * as Haptics from 'expo-haptics';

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

interface VescState {
  connectionState: 'connected' | 'disconnected' | 'connecting' | 'error';
  devices: any[];
  activeEscId: number;
  polledEscIds: number[];
  values: Record<number, VescValues>;
  history: Record<number, VescHistory>;
  rollingHistory3Min: HistorySnapshot[];
  sessionDistance: number; // km
  sessionDuration: number; // seconds
  lastUpdateTime: number | null;
  settings: VescSettings;
  isScanning: boolean;
  odo: number; // total accumulated km
  sessionMaxPower: number; // peak watts in this session
  sessionTopSpeed: number; // peak speed in km/h
  lastSavedOdo: number; // throttle anchor

  // Actions
  setConnectionState: (state: 'connected' | 'disconnected' | 'connecting' | 'error') => void;
  setDevices: (devices: any[]) => void;
  setIsScanning: (scanning: boolean) => void;
  setActiveEscId: (escId: number) => void;
  setPolledEscIds: (escIds: number[]) => void;
  updateValues: (escId: number, incomingValues: VescValues) => void;
  triggerFault: (escId: number, faultCode: number) => void;
  updateSettings: (settings: Partial<VescSettings>) => Promise<void>;
  loadSettings: () => Promise<void>;
  resetSession: () => void;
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
  current_warning: 50,
  current_danger: 70,
  battery_cells: 12,
  battery_cells_parallel: 4,
  cell_capacity_ah: 4.0,
  theme: 'dark',
  language: 'en',
  amoled_mode: false,
  keep_screen_awake: true,
  use_gps_speed: false,
  auto_record_logs: false,
};

const MAX_HISTORY_SAMPLES = 1200; // 60 seconds at 20Hz

const createEmptyHistory = (): VescHistory => ({
  speed: Array(MAX_HISTORY_SAMPLES).fill(0),
  current: Array(MAX_HISTORY_SAMPLES).fill(0),
  temp: Array(MAX_HISTORY_SAMPLES).fill(0),
  voltage: Array(MAX_HISTORY_SAMPLES).fill(0),
});

export const useVescStore = create<VescState>((set, get) => ({
  connectionState: 'disconnected',
  devices: [],
  activeEscId: 0,
  polledEscIds: [0],
  values: {},
  history: {
    0: createEmptyHistory(),
  },
  rollingHistory3Min: [],
  sessionDistance: 0,
  sessionDuration: 0,
  lastUpdateTime: null,
  settings: DEFAULT_SETTINGS,
  isScanning: false,
  odo: 0,
  sessionMaxPower: 0,
  sessionTopSpeed: 0,
  lastSavedOdo: 0,

  setConnectionState: (state) => {
    set({ connectionState: state });
    if (state === 'connected') {
      get().resetSession();
    }
  },

  setDevices: (devices) => set({ devices }),
  
  setIsScanning: (isScanning) => set({ isScanning }),

  setActiveEscId: (activeEscId) => set({ activeEscId }),

  setPolledEscIds: (polledEscIds) => {
    const history = { ...get().history };
    polledEscIds.forEach(id => {
      if (!history[id]) {
        history[id] = createEmptyHistory();
      }
    });
    set({ polledEscIds, history });
  },

  updateValues: (escId, incomingValues) => {
    const now = Date.now();
    const state = get();
    const currentValues = { ...state.values, [escId]: incomingValues };

    // Calculate speed in kmh using configured settings
    const speedKmh = Math.abs(
      (incomingValues.rpm / (state.settings.motor_poles / 2)) *
        (60 / state.settings.gear_ratio) *
        ((state.settings.wheel_diameter_mm * Math.PI) / 1000.0) /
        1000.0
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

    // Dynamic threshold safety alert vibrations
    if (escId === state.activeEscId) {
      const thresholds = state.settings;
      if (
        incomingValues.temp_fet >= thresholds.temp_fet_danger ||
        incomingValues.temp_motor >= thresholds.temp_motor_danger ||
        incomingValues.current_motor >= thresholds.current_danger
      ) {
        // Trigger a notification heavy haptic feedback on critical hazard
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else if (
        incomingValues.temp_fet >= thresholds.temp_fet_warning ||
        incomingValues.temp_motor >= thresholds.temp_motor_warning ||
        incomingValues.current_motor >= thresholds.current_warning
      ) {
        // Trigger warning alert feedback
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
    }

    // Track peak power in Watts
    const powerW = incomingValues.v_in * incomingValues.current_input;
    const nextMaxPower = Math.max(state.sessionMaxPower, powerW);

    // Track session top speed (km/h) – only on active ESC
    const nextTopSpeed = escId === state.activeEscId
      ? Math.max(state.sessionTopSpeed, speedKmh)
      : state.sessionTopSpeed;

    // Record rolling history snapshot for 3-minute average range calculations (only on active ESC)
    let updatedRollingHistory = state.rollingHistory3Min;
    if (escId === state.activeEscId) {
      const lastSnapshot = state.rollingHistory3Min[state.rollingHistory3Min.length - 1];
      if (!lastSnapshot || now - lastSnapshot.timestamp >= 1000) {
        const newSnapshot = {
          timestamp: now,
          wattHours: incomingValues.watt_hours,
          distance: state.sessionDistance + addedDistance,
        };
        const threeMinutesAgo = now - 180 * 1000;
        updatedRollingHistory = [...state.rollingHistory3Min, newSnapshot].filter(
          s => s.timestamp >= threeMinutesAgo
        );
      }
    }

    // Accumulate total odometer (odo) and throttle AsyncStorage write
    const nextOdo = state.odo + addedDistance;
    if (nextOdo - state.lastSavedOdo > 0.01) {
      AsyncStorage.setItem('vesc_odo', nextOdo.toString());
      set({
        values: currentValues,
        history: updatedHistory,
        rollingHistory3Min: updatedRollingHistory,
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
        rollingHistory3Min: updatedRollingHistory,
        sessionDistance: state.sessionDistance + addedDistance,
        sessionDuration: state.sessionDuration + addedDuration,
        lastUpdateTime: newLastUpdateTime,
        sessionMaxPower: nextMaxPower,
        sessionTopSpeed: nextTopSpeed,
        odo: nextOdo,
      });
    }
  },

  triggerFault: (escId, faultCode) => {
    if (faultCode !== 0 && escId === get().activeEscId) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      console.warn(`[VESC STORE] Fault Code Detected on ESC ${escId}: ${faultCode}`);
    }
  },

  updateSettings: async (newSettings) => {
    const updated = { ...get().settings, ...newSettings };
    set({ settings: updated });
    await AsyncStorage.setItem('vesc_settings', JSON.stringify(updated));
  },

  loadSettings: async () => {
    try {
      const savedSettings = await AsyncStorage.getItem('vesc_settings');
      const savedOdo = await AsyncStorage.getItem('vesc_odo');
      
      const loadedState: Partial<VescState> = {};
      if (savedSettings) {
        loadedState.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) };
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
      set(loadedState);
    } catch (e) {
      console.error('Failed to load local storage configurations:', e);
    }
  },

  resetSession: () => {
    const history: Record<number, VescHistory> = {};
    get().polledEscIds.forEach(id => {
      history[id] = createEmptyHistory();
    });
    set({
      sessionDistance: 0,
      sessionDuration: 0,
      lastUpdateTime: null,
      sessionMaxPower: 0,
      sessionTopSpeed: 0,
      history,
      rollingHistory3Min: [],
    });
  },

}));
