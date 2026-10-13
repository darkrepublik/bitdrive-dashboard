// DashboardScreen.tsx
// High-visibility, full-screen retro digital telemetry dashboard.
// Replicates the exact Davega hardware UI layout with high-fidelity,
// including a 52px thick horizontal battery indicator bar at the bottom,
// neon-lime speed numbers, and a borderless compact 3x2 telemetry grid.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { ConnectionStatusPill } from '../components/ConnectionStatusPill';
import { FaultBanner } from '../components/FaultBanner';
import { SessionBar } from '../components/SessionBar';
import { BitDriveLogo } from '../components/BitDriveLogo';
import { Gt3DashboardView } from '../components/Gt3DashboardView';
import { MinimalDashboardView } from '../components/MinimalDashboardView';
import { TRANSLATIONS } from '../utils/translations';
import { erpmToKmh, calculateRemainingRangeKm } from '../utils/speedCalculator';
import {
  calculateBatteryPercentage,
  calculatePackEnergyWh,
  kmToMi,
  whPerKmToWhPerMi,
  DASHBOARD_INDICATOR_IDS,
  DashboardIndicatorId,
  getPixelatedLayoutMetrics,
  calculatePixelatedSpeedPixelSize,
} from '../utils/constants';

// Uniform pixel size for every bottom-grid indicator value so digits line up consistently
const GRID_PIXEL_SIZE = 4;

// 5x7 Dot Matrix Bitmaps for Adafruit_GFX / ILI9225 Emulation
const BITMAPS: Record<string, number[][]> = {
  '0': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ],
  '1': [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
  ],
  '2': [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
  ],
  '3': [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ],
  '4': [
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
  ],
  '5': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ],
  '6': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ],
  '7': [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
  ],
  '8': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ],
  '9': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ],
  '-': [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ],
  '.': [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [1, 1],
  ],
  ':': [
    [0, 0],
    [0, 1],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 1],
    [0, 0],
  ],
  ' ': [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ],
};

interface PixelTextProps {
  text: string;
  pixelSize?: number;
  color?: string;
  gap?: number;
}

// Renders string characters as sharp, pixelated square grids
const PixelText = ({ text, pixelSize = 4, color = '#FFFFFF', gap = 0.5 }: PixelTextProps) => {
  const chars = text.split('');

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {chars.map((char, charIdx) => {
        const bitmap = BITMAPS[char] || BITMAPS[' '];
        const rows = bitmap.length;
        const cols = bitmap[0].length;

        return (
          <View
            key={`char-${charIdx}`}
            style={{
              width: cols * pixelSize,
              height: rows * pixelSize,
              marginRight: charIdx < chars.length - 1 ? gap * pixelSize : 0,
            }}
          >
            {bitmap.map((row, rowIdx) => (
              <View
                key={`row-${rowIdx}`}
                style={{
                  flexDirection: 'row',
                  position: 'absolute',
                  top: rowIdx * pixelSize,
                  left: 0,
                }}
              >
                {row.map((pixel, colIdx) => (
                  <View
                    key={`col-${colIdx}`}
                    style={{
                      width: pixelSize,
                      height: pixelSize,
                      backgroundColor: pixel === 1 ? color : 'transparent',
                    }}
                  />
                ))}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
};

export const DashboardScreen = () => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const pixelatedLayout = getPixelatedLayoutMetrics(windowWidth, windowHeight);
  const activeEscId = useVescStore((state) => state.activeEscId);
  const values = useVescStore((state) => state.values[activeEscId]);
  const settings = useVescStore((state) => state.settings);
  const connectionState = useVescStore((state) => state.connectionState);
  const sessionDistance = useVescStore((state) => state.sessionDistance);
  const sessionDuration = useVescStore((state) => state.sessionDuration);
  const odometer = useVescStore((state) => state.odo);
  const sessionMaxPower = useVescStore((state) => state.sessionMaxPower);
  const sessionTopSpeed = useVescStore((state) => state.sessionTopSpeed);
  const rollingHistory5Min = useVescStore((state) => state.rollingHistory5Min);
  const gpsSpeedKmh = useVescStore((state) => state.gpsSpeedKmh);
  const gpsError = useVescStore((state) => state.gpsError);
  const gForce = useVescStore((state) => state.gForce);

  // Actual rendered size of the speed display box, measured at runtime so the
  // speedometer number scales to fill whatever space the flex layout grants it
  // on any screen size, rather than relying on a guessed percentage of SCREEN_HEIGHT.
  const [speedBoxSize, setSpeedBoxSize] = useState({ width: 0, height: 0 });
  const onSpeedBoxLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== speedBoxSize.width || height !== speedBoxSize.height) {
      setSpeedBoxSize({ width, height });
    }
  };

  // Dynamic theme colors (AMOLED = pure black backgrounds)
  const isLight = settings.theme === 'light';
  const isAmoled = !isLight && settings.amoled_mode === true;
  const themeBg = isLight ? '#FFFFFF' : '#000000';
  const themeSubText = isLight ? '#555566' : '#888899';
  const themeBorder = isLight ? '#E2E2EC' : isAmoled ? '#111116' : '#111116';
  const themeCardBg = isLight ? '#F5F5FA' : isAmoled ? '#000000' : '#05050A';
  const themeUnitText = isLight ? '#444455' : '#8888AA';

  // Translation helpers
  const lang = settings.language || 'en';
  const t = TRANSLATIONS[lang];

  // Telemetry variables formatting
  const voltage = values ? values.v_in : 0;
  const wattHours = values ? values.watt_hours : 0;

  // Speed math calculation calibrated to settings parameters
  const erpm = values?.rpm || 0;
  const rawSpeedKmh = erpmToKmh(
    erpm,
    settings.motor_poles,
    settings.gear_ratio,
    settings.wheel_diameter_mm,
  );
  const isMph = settings.speed_unit === 'mph';
  const speedVal = settings.use_gps_speed
    ? isMph
      ? kmToMi(gpsSpeedKmh)
      : gpsSpeedKmh
    : connectionState === 'connected'
      ? isMph
        ? kmToMi(rawSpeedKmh)
        : rawSpeedKmh
      : 0;

  // Real-time energy consumption (Wh/km or Wh/mi)
  const whPerKm = sessionDistance > 0.02 ? wattHours / sessionDistance : 0;
  const displayEnergy = isMph ? whPerKmToWhPerMi(whPerKm) : whPerKm;

  // Peak Kilowatts calculation
  const topKw = sessionMaxPower / 1000.0;

  // Unit-adapted session values
  const displayTrip = isMph ? kmToMi(sessionDistance) : sessionDistance;

  // Format elapsed seconds as MM:SS (or H:MM:SS if > 1 hour)
  const formatUptime = (totalSecs: number) => {
    const hours = Math.floor(totalSecs / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // ERPM & Duty Cycle Color Logic
  const dutyCyclePct =
    connectionState === 'connected' && values
      ? Math.min(100, Math.max(0, Math.abs(values.duty_now) * 100))
      : 0;
  const getLoadColor = (pct: number, isLightMode: boolean) => {
    if (isLightMode) {
      if (pct > 80) return '#D50000'; // Red
      if (pct > 60) return '#E65100'; // Orange
      if (pct > 30) return '#D4A000'; // Yellow/Gold
      return '#008B00'; // Green
    } else {
      if (pct > 80) return '#FF1744'; // Red
      if (pct > 60) return '#FF9100'; // Orange
      if (pct > 30) return '#FFD600'; // Yellow
      return '#00E676'; // Green
    }
  };
  const erpmColor = getLoadColor(dutyCyclePct, isLight);
  const erpmStr = connectionState === 'connected' ? erpm.toFixed(0) : '0';

  const batteryPct = calculateBatteryPercentage(
    voltage,
    settings.battery_cells,
    settings.voltage_danger_per_cell,
    undefined,
    settings.battery_voltage_cutoff_total,
  );

  // Remaining range: based on actual 5-minute rolling energy consumption rate
  const totalPackWh = calculatePackEnergyWh(
    settings.battery_cells || 12,
    settings.battery_cells_parallel || 4,
    settings.cell_capacity_ah || 4.0,
  );
  const remainingWh = totalPackWh * (batteryPct / 100.0);

  // Remaining range, based on the 5-minute rolling (or whole-session) consumption rate
  const remainingRangeKm = calculateRemainingRangeKm(
    rollingHistory5Min,
    sessionDistance,
    wattHours,
    remainingWh,
  );
  const displayRemainingRange =
    remainingRangeKm !== null ? (isMph ? kmToMi(remainingRangeKm) : remainingRangeKm) : null;

  // Top speed display (converted from km/h stored in store)
  const displayTopSpeed = isMph ? kmToMi(sessionTopSpeed) : sessionTopSpeed;

  // Render Horizontal segmented battery bar matching the photo layout
  const renderHorizontalBattery = () => {
    const activeBlocks = Math.ceil(batteryPct / 10);

    // Color spectrum from empty (left/red) to full (right/green)
    const colors = [
      '#FF1744', // Bright Red (0-10%)
      '#FF3D5A', // Red (10-20%)
      '#FF6D00', // Dark Orange (20-30%)
      '#FF9100', // Orange (30-40%)
      '#FFAB00', // Amber (40-50%)
      '#FFD600', // Yellow (50-60%)
      '#CCFF00', // Lime-Yellow (60-70%)
      '#AEEA00', // Lime (70-80%)
      '#76FF03', // Light Green (80-90%)
      '#00E676', // Green (90-100%)
    ];

    return (
      <View
        style={[
          styles.horizontalBatteryOuter,
          { marginTop: pixelatedLayout.isTallNarrow ? 8 : 15, marginBottom: 5 },
        ]}
      >
        {colors.map((color, idx) => {
          const blockIndex = idx + 1;
          // Lit from left to right (red/empty side to green/full side)
          const isLit = blockIndex <= activeBlocks && connectionState === 'connected';

          // Style unlit blocks with very dim colors instead of bright outlines
          const blockBg = isLit ? color : isLight ? '#F5F5FA' : '#12121A';
          const blockBorder = isLit ? color : isLight ? '#D8D8E5' : '#22222E';

          return (
            <View
              key={`hbat-${idx}`}
              style={[
                styles.horizontalBatteryBlock,
                {
                  backgroundColor: blockBg,
                  borderColor: blockBorder,
                  height: pixelatedLayout.batteryHeight,
                },
              ]}
            />
          );
        })}
      </View>
    );
  };

  const speedColor = isLight ? '#7E9B00' : '#D4FF00'; // Olive/lime vs neon-lime
  const valueTextColor = isLight ? '#000000' : '#FFFFFF';
  const peakPowerColor = isLight ? '#008B00' : '#00E676'; // Dark green vs neon green

  const tempColor =
    values?.temp_fet && values.temp_fet >= settings.temp_fet_danger
      ? '#FF3D5A'
      : values?.temp_fet && values.temp_fet >= settings.temp_fet_warning
        ? '#FFB300'
        : valueTextColor;

  // Compact "X.XK"/"XXK" format for Peak Power, keeping the value short with the "K" unit
  const formatPeakPower = (kw: number): string =>
    kw < 10 ? kw.toFixed(1) : Math.round(kw).toString();

  // All selectable bottom-grid indicators, keyed by id (see DASHBOARD_INDICATOR_IDS)
  const motorTempColor =
    values?.temp_motor && values.temp_motor >= settings.temp_motor_danger
      ? '#FF3D5A'
      : values?.temp_motor && values.temp_motor >= settings.temp_motor_warning
        ? '#FFB300'
        : valueTextColor;

  const ALL_INDICATOR_DEFS: Record<
    DashboardIndicatorId,
    { label: string; value: string; unit: string; color: string }
  > = {
    battery_v: {
      label: t.batteryV,
      value: connectionState === 'connected' ? voltage.toFixed(1) : '0.0',
      unit: 'V',
      color: valueTextColor,
    },
    top_speed: {
      label: t.topSpeed,
      value: connectionState === 'connected' ? displayTopSpeed.toFixed(0) : '0',
      unit: isMph ? 'mph' : 'kph',
      color: speedColor,
    },
    peak_power: {
      label: t.peakPower,
      value: connectionState === 'connected' ? formatPeakPower(topKw) : '0.0',
      unit: 'K',
      color: peakPowerColor,
    },
    erpm: { label: 'ERPM', value: erpmStr, unit: '', color: erpmColor },
    duty_cycle: {
      label: t.dutyCycle,
      value: connectionState === 'connected' ? dutyCyclePct.toFixed(0) : '0',
      unit: '%',
      color: erpmColor,
    },
    battery_a: {
      label: t.batteryAmps,
      value: connectionState === 'connected' ? (values?.current_input || 0).toFixed(1) : '0.0',
      unit: 'A',
      color: valueTextColor,
    },
    motor_a: {
      label: t.motorAmps,
      value: connectionState === 'connected' ? (values?.current_motor || 0).toFixed(1) : '0.0',
      unit: 'A',
      color: valueTextColor,
    },
    range: {
      label: t.rangeRemaining,
      value:
        connectionState === 'connected'
          ? displayRemainingRange !== null
            ? displayRemainingRange.toFixed(1)
            : '---'
          : '0.0',
      unit: isMph ? t.rangeUnitMi : t.rangeUnitKm,
      color: valueTextColor,
    },
    esc_temp: {
      label: t.escTemp,
      value: connectionState === 'connected' ? (values?.temp_fet || 0).toFixed(1) : '0.0',
      unit: '°C',
      color: tempColor,
    },
    motor_temp: {
      label: t.motorTempIndicator,
      value: connectionState === 'connected' ? (values?.temp_motor || 0).toFixed(1) : '0.0',
      unit: '°C',
      color: motorTempColor,
    },
    efficiency: {
      label: t.efficiency,
      value: connectionState === 'connected' ? displayEnergy.toFixed(1) : '0.0',
      unit: `Wh/${isMph ? 'mi' : 'km'}`,
      color: valueTextColor,
    },
    gforce: { label: t.gForce, value: gForce.toFixed(2), unit: 'G', color: valueTextColor },
    battery_pct: {
      label: t.batteryPct,
      value: connectionState === 'connected' ? batteryPct.toFixed(0) : '0',
      unit: '%',
      color: valueTextColor,
    },
  };

  const enabledIndicatorIds =
    settings.dashboard_indicators && settings.dashboard_indicators.length >= 3
      ? settings.dashboard_indicators.filter((id) => ALL_INDICATOR_DEFS[id])
      : DASHBOARD_INDICATOR_IDS;
  const indicators = enabledIndicatorIds
    .map((id) => ({ id, ...ALL_INDICATOR_DEFS[id] }))
    .filter(Boolean);
  const indicatorRows: (typeof indicators)[] = [];
  for (let i = 0; i < indicators.length; i += 3) {
    indicatorRows.push(indicators.slice(i, i + 3));
  }

  const speedStr =
    settings.use_gps_speed || connectionState === 'connected' ? speedVal.toFixed(0) : '0';
  const connected = connectionState === 'connected';
  const livePowerWatts = connected && values ? voltage * values.current_input : 0;
  const displayOdometer = isMph ? kmToMi(odometer) : odometer;

  // Dynamic pixel size calculation based on the speed box's actual measured size,
  // so the number fills all available space — including any freed up when fewer
  // indicator rows are shown — on any screen size. 3-digit speeds (100+) get a
  // smaller pixel size automatically since they need more horizontal room.
  const speedUnitRowHeight = pixelatedLayout.isTallNarrow ? 18 : 22;

  const numChars = speedStr.length;
  const speedPixelSize = calculatePixelatedSpeedPixelSize(
    speedBoxSize.width,
    speedBoxSize.height,
    numChars,
    speedUnitRowHeight,
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeBg }]} edges={['top']}>
      {/* Top Header: Logo + Connection Status */}
      <View style={[styles.header, { backgroundColor: themeBg, borderColor: themeBorder }]}>
        <BitDriveLogo theme={settings.theme || 'dark'} />
        <View style={styles.headerRightContainer}>
          <ConnectionStatusPill />
        </View>
      </View>

      {/* Fault diagnostic banner overlay */}
      <FaultBanner />

      {/* GPS Warning overlay banner */}
      {gpsError && settings.use_gps_speed && (
        <View style={styles.gpsWarningBanner}>
          <MaterialCommunityIcons name="alert" size={16} color="#FFFFFF" />
          <Text style={styles.gpsWarningText}>
            {gpsError === 'permission_denied'
              ? lang === 'es'
                ? 'Permiso GPS denegado. Actívalo en ajustes.'
                : 'GPS Permission denied. Enable in settings.'
              : lang === 'es'
                ? 'Ubicación desactivada. Activa el GPS del teléfono.'
                : 'Location disabled. Enable phone GPS.'}
          </Text>
        </View>
      )}

      {/* Embedded Touch Action Toolbar (Hidden in Minimal cockpit theme) */}
      {settings.dashboard_theme !== 'minimal' && (
        <View
          style={[
            styles.embeddedToolbar,
            { backgroundColor: themeCardBg, borderColor: themeBorder },
          ]}
        >
          {/* Reset trip distance button */}
          <Pressable
            style={({ pressed }) => [
              styles.toolbarButton,
              {
                backgroundColor: isLight ? '#FFFFFF' : '#11111E',
                borderColor: isLight ? '#E2E2EC' : '#26263A',
              },
              pressed && styles.toolbarButtonPressed,
            ]}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              useVescStore.getState().resetSession();
            }}
          >
            <MaterialCommunityIcons name="refresh" size={14} color="#FF6D00" />
            <Text style={[styles.toolbarButtonText, { color: '#FF9100' }]}>{t.resetTrip}</Text>
          </Pressable>

          {/* Dynamic unit switcher button */}
          <Pressable
            style={({ pressed }) => [
              styles.toolbarButton,
              {
                backgroundColor: isLight ? '#FFFFFF' : '#11111E',
                borderColor: isLight ? '#E2E2EC' : '#26263A',
              },
              pressed && styles.toolbarButtonPressed,
            ]}
            onPress={() => {
              Haptics.selectionAsync();
              useVescStore.getState().updateSettings({
                speed_unit: isMph ? 'kmh' : 'mph',
              });
            }}
          >
            <MaterialCommunityIcons
              name="speedometer"
              size={14}
              color={isLight ? '#555566' : '#A0A0C0'}
            />
            <Text style={[styles.toolbarButtonText, { color: isLight ? '#333344' : '#A0A0C0' }]}>
              {isMph ? 'MPH' : 'KM/H'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Full-Screen Dashboard Layout based on Theme selection */}
      {settings.dashboard_theme === 'minimal' ? (
        <MinimalDashboardView
          speedStr={speedStr}
          speedUnit={settings.speed_unit || 'kmh'}
          regenWatts={Math.max(0, -livePowerWatts)}
          powerWatts={Math.max(0, livePowerWatts)}
          odometer={displayOdometer}
          tempFet={connected ? values?.temp_fet || 0 : 0}
          tempMotor={connected ? values?.temp_motor || 0 : 0}
          batteryPct={connected ? batteryPct : 0}
          displayRemainingRange={connected ? displayRemainingRange : null}
          elapsedTime={formatUptime(Math.floor(sessionDuration))}
          displayTrip={displayTrip}
          connected={connected}
          isLight={isLight}
          isAmoled={isAmoled}
          labels={{
            regen: t.minimalRegen,
            power: t.minimalPower,
            odometer: t.minimalOdometer,
            controller: t.minimalController,
            motor: t.minimalMotor,
            battery: t.minimalBattery,
            range: t.minimalRange,
            elapsed: t.minimalElapsed,
            trip: t.minimalTrip,
          }}
          indicators={indicators}
          onEndRide={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            useVescStore.getState().resetSession();
          }}
        />
      ) : settings.dashboard_theme === 'gt3' ? (
        <Gt3DashboardView
          voltage={voltage}
          batteryPct={batteryPct}
          speedStr={speedStr}
          speedVal={speedVal}
          speedUnit={settings.speed_unit || 'kmh'}
          erpm={erpm}
          erpmStr={erpmStr}
          tempFet={values?.temp_fet || 0}
          displayRemainingRange={displayRemainingRange}
          displayTrip={displayTrip}
          connectionState={connectionState}
          activeEscId={activeEscId}
          settings={settings}
          t={t}
          isLight={isLight}
          isAmoled={isAmoled}
          indicators={indicators}
        />
      ) : (
        <View
          style={[
            styles.lcdDashboard,
            { backgroundColor: themeBg, paddingHorizontal: pixelatedLayout.horizontalPadding },
          ]}
        >
          {/* Massive Speed Display Area */}
          <View
            style={[styles.lcdSpeedBox, { backgroundColor: themeBg }]}
            onLayout={onSpeedBoxLayout}
          >
            {/* Centered Speed numbers — grows to fill all available space */}
            <View style={styles.speedNumContainer}>
              <PixelText text={speedStr} pixelSize={speedPixelSize} color={speedColor} gap={0.5} />
            </View>

            {/* Unit row, placed below the number so it never sits behind it */}
            <View style={[styles.speedUnitRow, { height: speedUnitRowHeight }]}>
              <Text style={[styles.speedUnitText, { color: isLight ? '#888899' : '#555566' }]}>
                {isMph ? 'MPH' : 'KPH'} ({settings.use_gps_speed ? 'GPS' : 'VESC'})
              </Text>
            </View>
          </View>

          {/* Telemetry Grid — configurable 3 or 6 indicators, 3 per row */}
          <View
            style={[
              styles.lcdGridContainer,
              { backgroundColor: themeBg, rowGap: pixelatedLayout.gridRowGap },
            ]}
          >
            {indicatorRows.map((row, rowIdx) => (
              <View key={`grid-row-${rowIdx}`} style={styles.lcdGridRow}>
                {row.map((indicator, colIdx) => (
                  <View key={`grid-cell-${rowIdx}-${colIdx}`} style={styles.lcdGridCell}>
                    <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>
                      {indicator.label}
                    </Text>
                    <View style={styles.pixelValRow}>
                      <PixelText
                        text={indicator.value}
                        pixelSize={GRID_PIXEL_SIZE}
                        color={indicator.color}
                        gap={0.4}
                      />
                      {!!indicator.unit && (
                        <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>
                          {indicator.unit}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>

          {/* 52px horizontal segmented battery bar at the very bottom of the screen */}
          {renderHorizontalBattery()}
        </View>
      )}

      {/* Fixed session summary strip above bottom tabs */}
      {settings.dashboard_theme !== 'minimal' && <SessionBar />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#111116',
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  /* EMBEDDED TOOLBAR */
  embeddedToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#05050A',
    borderBottomWidth: 1,
    borderColor: '#1A1A26',
    gap: 6,
  },
  toolbarButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#11111E',
    borderColor: '#26263A',
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 6,
  },
  toolbarButtonPressed: {
    backgroundColor: '#08080C',
    borderColor: '#131320',
  },
  toolbarButtonText: {
    fontFamily: 'monospace',
    fontSize: 10.5,
    fontWeight: '800',
    color: '#A0A0C0',
  },

  /* FULL-SCREEN LCD DASHBOARD */
  lcdDashboard: {
    flex: 1,
    backgroundColor: '#000000',
    paddingHorizontal: 20, // Despegado del borde de la pantalla por 20px
    paddingVertical: 10,
    justifyContent: 'space-between',
  },

  // Speed box layout
  lcdSpeedBox: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  speedUnitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedUnitText: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '900',
    color: '#555566',
  },
  speedNumContainer: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Thick Horizontal battery indicator at the bottom of the screen (Matches reference image)
  horizontalBatteryOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 2,
    marginTop: 15,
    marginBottom: 5,
    gap: 3.5, // Space between grids
  },
  horizontalBatteryBlock: {
    flex: 1,
    height: 52, // Mega thickness (52px)
    borderWidth: 2.5, // Crisp block borders matching the GFX style
    borderRadius: 2,
  },

  // Telemetry Grid — sized to its content (1-3 rows), so the speed box above
  // can flex to fill all remaining vertical space
  lcdGridContainer: {
    backgroundColor: '#000000',
    marginTop: 2,
    marginBottom: 8, // slightly more margin at the bottom for clean separation from battery bar
    rowGap: 16, // tightly packed space between rows
  },
  lcdGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  lcdGridCell: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  lcdCellLabel: {
    fontFamily: 'monospace',
    fontSize: 10,
    fontWeight: '900',
    color: '#888899',
    letterSpacing: 0.3,
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  pixelValRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  lcdCellUnit: {
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '800',
    color: '#8888AA',
    marginBottom: 2,
  },
  gpsWarningBanner: {
    backgroundColor: '#FF8F00',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginHorizontal: 15,
    marginTop: 8,
    gap: 8,
  },
  gpsWarningText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
  },
});
