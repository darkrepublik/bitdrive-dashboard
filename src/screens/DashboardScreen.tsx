// DashboardScreen.tsx
// High-visibility, full-screen retro digital telemetry dashboard.
// Replicates the exact Davega hardware UI layout with high-fidelity,
// including a 52px thick horizontal battery indicator bar at the bottom,
// neon-lime speed numbers, and a borderless compact 3x2 telemetry grid.

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Battery from 'expo-battery';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { ConnectionStatusPill } from '../components/ConnectionStatusPill';
import { FaultBanner } from '../components/FaultBanner';
import { SessionBar } from '../components/SessionBar';
import { BitDriveLogo } from '../components/BitDriveLogo';
import { Gt3DashboardView } from '../components/Gt3DashboardView';
import { TRANSLATIONS } from '../utils/translations';
import * as Location from 'expo-location';
import appJson from '../../app.json';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// 5x7 Dot Matrix Bitmaps for Adafruit_GFX / ILI9225 Emulation
const BITMAPS: Record<string, number[][]> = {
  '0': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1]
  ],
  '1': [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0]
  ],
  '2': [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1]
  ],
  '3': [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1]
  ],
  '4': [
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1]
  ],
  '5': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1]
  ],
  '6': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1]
  ],
  '7': [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1]
  ],
  '8': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1]
  ],
  '9': [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1]
  ],
  '-': [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0]
  ],
  '.': [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
    [1, 1]
  ],
  ':': [
    [0, 0],
    [0, 1],
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 1],
    [0, 0]
  ],
  ' ': [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0]
  ]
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
              marginRight: charIdx < chars.length - 1 ? gap * pixelSize : 0
            }}
          >
            {bitmap.map((row, rowIdx) => (
              <View 
                key={`row-${rowIdx}`} 
                style={{ 
                  flexDirection: 'row', 
                  position: 'absolute', 
                  top: rowIdx * pixelSize, 
                  left: 0 
                }}
              >
                {row.map((pixel, colIdx) => (
                  <View 
                    key={`col-${colIdx}`} 
                    style={{ 
                      width: pixelSize, 
                      height: pixelSize, 
                      backgroundColor: pixel === 1 ? color : 'transparent' 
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
  const activeEscId = useVescStore((state) => state.activeEscId);
  const values = useVescStore((state) => state.values[activeEscId]);
  const settings = useVescStore((state) => state.settings);
  const connectionState = useVescStore((state) => state.connectionState);
  const sessionDistance = useVescStore((state) => state.sessionDistance);
  const odo = useVescStore((state) => state.odo);
  const sessionMaxPower = useVescStore((state) => state.sessionMaxPower);
  const sessionTopSpeed = useVescStore((state) => state.sessionTopSpeed);
  const polledEscIds = useVescStore((state) => state.polledEscIds);
  const rollingHistory5Min = useVescStore((state) => state.rollingHistory5Min);
  const gpsSpeedKmh = useVescStore((state) => state.gpsSpeedKmh);
  const gpsError = useVescStore((state) => state.gpsError);
  const gForce = useVescStore((state) => state.gForce);

  // Dynamic theme colors (AMOLED = pure black backgrounds)
  const isLight = settings.theme === 'light';
  const isAmoled = !isLight && (settings.amoled_mode === true);
  const themeBg = isLight ? '#FFFFFF' : '#000000';
  const themeText = isLight ? '#000000' : '#FFFFFF';
  const themeSubText = isLight ? '#555566' : '#888899';
  const themeBorder = isLight ? '#E2E2EC' : (isAmoled ? '#111116' : '#111116');
  const themeCardBg = isLight ? '#F5F5FA' : (isAmoled ? '#000000' : '#05050A');
  const themeUnitText = isLight ? '#444455' : '#8888AA';

  // Translation helpers
  const lang = settings.language || 'en';
  const t = TRANSLATIONS[lang];

  // Phone Battery State
  const [phoneBatteryLevel, setPhoneBatteryLevel] = useState<number | null>(null);
  
  // Real-time Uptime Tracker
  const [sessionStartTime] = useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    Battery.getBatteryLevelAsync().then(setPhoneBatteryLevel);
    const subscription = Battery.addBatteryLevelListener(({ batteryLevel }) => {
      setPhoneBatteryLevel(batteryLevel);
    });
    
    // Live timer
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - sessionStartTime) / 1000));
    }, 1000);

    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, [sessionStartTime]);

  // Local GPS subscription removed; now handled globally in useVescStore.

  // Telemetry variables formatting
  const voltage = values ? values.v_in : 0;
  const wattHours = values ? values.watt_hours : 0;

  // Speed math calculation calibrated to settings parameters
  const erpm = values?.rpm || 0;
  const rawSpeedKmh = Math.abs(
    (erpm / (settings.motor_poles / 2)) *
      (60 / settings.gear_ratio) *
      ((settings.wheel_diameter_mm * Math.PI) / 1000.0) /
      1000.0
  );
  const isMph = settings.speed_unit === 'mph';
  const speedVal = settings.use_gps_speed
    ? gpsSpeedKmh * (isMph ? 0.621371 : 1.0)
    : (connectionState === 'connected' ? rawSpeedKmh * (isMph ? 0.621371 : 1.0) : 0);

  // Real-time energy consumption (Wh/km or Wh/mi)
  const whPerKm = sessionDistance > 0.02 ? (wattHours / sessionDistance) : 0;
  const displayEnergy = isMph ? whPerKm * 1.60934 : whPerKm;

  const activeModeVal = settings.active_mode ?? 0;
  const activeModeLabel = activeModeVal === 0 ? 'ECO' : (activeModeVal === 1 ? 'SPORT' : 'PRO');
  const modeButtonLabel = lang === 'es' ? `MODO: ${activeModeLabel}` : `MODE: ${activeModeLabel}`;

  // Peak Kilowatts calculation
  const topKw = sessionMaxPower / 1000.0;

  // Active Drive Mode kW Limit (PRO mode with 0.0 or undefined means unlimited)
  const activeKwLimit = activeModeVal === 0 
    ? (settings.mode_eco_kw ?? 1.0) 
    : (activeModeVal === 1 ? (settings.mode_sport_kw ?? 2.5) : (settings.mode_pro_kw ?? 0.0));

  // Current power in kW
  const currentKw = connectionState === 'connected' ? (voltage * (values?.current_input || 0)) / 1000.0 : 0;
  const isKwExceeded = connectionState === 'connected' && activeKwLimit > 0 && currentKw > activeKwLimit;

  // Flashing red alert state when limit is exceeded
  const [flashRed, setFlashRed] = useState(false);
  useEffect(() => {
    let interval: any = null;
    if (isKwExceeded) {
      interval = setInterval(() => {
        setFlashRed(f => !f);
      }, 250);
    } else {
      setFlashRed(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isKwExceeded]);

  // Trigger haptic alert every 2 seconds if limit is exceeded in real telemetry
  useEffect(() => {
    let interval: any = null;
    if (isKwExceeded) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      } catch (e) {}
      interval = setInterval(() => {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } catch (e) {}
      }, 2000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isKwExceeded]);

  // Unit-adapted session values
  const displayTrip = sessionDistance * (isMph ? 0.621371 : 1.0);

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

  // Battery percentage scaling
  const getBatteryPercentage = (v: number) => {
    if (v === 0) return 0;
    const cells = settings.battery_cells || 12;
    const minV = cells * 3.0; // 3.0V per cell min
    const maxV = cells * 4.2; // 4.2V per cell max
    const pct = (v - minV) / (maxV - minV);
    return Math.min(100, Math.max(0, Math.round(pct * 100)));
  };

  // ERPM & Duty Cycle Color Logic
  const dutyCyclePct = connectionState === 'connected' && values ? Math.min(100, Math.max(0, Math.abs(values.duty_now) * 100)) : 0;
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

  const batteryPct = getBatteryPercentage(voltage);

  // Remaining range: based on actual 5-minute rolling energy consumption rate
  const totalPackWh = (settings.battery_cells || 12) * (settings.battery_cells_parallel || 4) * (settings.cell_capacity_ah || 4.0) * 3.6;
  const remainingWh = totalPackWh * (batteryPct / 100.0);
  
  // Calculate average consumption rate of the last 5 minutes from rollingHistory5Min
  let consumptionRate = 15.0; // Default fallback Wh/km
  if (rollingHistory5Min && rollingHistory5Min.length >= 2) {
    const first = rollingHistory5Min[0];
    const last = rollingHistory5Min[rollingHistory5Min.length - 1];
    const deltaWh = last.wattHours - first.wattHours;
    const deltaDist = last.distance - first.distance;
    
    if (deltaDist > 0.05) {
      const rollingRate = deltaWh / deltaDist;
      consumptionRate = Math.min(100.0, Math.max(5.0, rollingRate));
    } else if (sessionDistance > 0.1 && wattHours > 0.5) {
      consumptionRate = Math.min(100.0, Math.max(5.0, wattHours / sessionDistance));
    }
  } else if (sessionDistance > 0.1 && wattHours > 0.5) {
    consumptionRate = Math.min(100.0, Math.max(5.0, wattHours / sessionDistance));
  }

  const remainingKm = remainingWh / consumptionRate;
  const displayRemainingRange = remainingKm * (isMph ? 0.621371 : 1.0);

  // Top speed display (converted from km/h stored in store)
  const displayTopSpeed = sessionTopSpeed * (isMph ? 0.621371 : 1.0);

  // Phone Battery representation icon
  const getBatteryIcon = () => {
    if (phoneBatteryLevel === null) return 'battery-unknown';
    const pct = Math.round(phoneBatteryLevel * 100);
    if (pct >= 85) return 'battery';
    if (pct >= 50) return 'battery-50';
    if (pct >= 20) return 'battery-30';
    return 'battery-alert';
  };

  // Render Horizontal segmented battery bar matching the photo layout
  const renderHorizontalBattery = () => {
    const activeBlocks = Math.ceil(batteryPct / 10);
    
    // Color spectrum matching the physical screen from full (left) to empty (right)
    const colors = [
      '#00E676', // Green
      '#76FF03', // Light Green
      '#AEEA00', // Lime
      '#CCFF00', // Lime-Yellow
      '#FFD600', // Yellow
      '#FFAB00', // Amber
      '#FF9100', // Orange
      '#FF6D00', // Dark Orange
      '#FF3D5A', // Red
      '#FF1744', // Bright Red
    ];

    return (
      <View style={styles.horizontalBatteryOuter}>
        {colors.map((color, idx) => {
          const blockIndex = idx + 1;
          // Lit from left to right (green/full side to red/empty side)
          const isLit = blockIndex <= activeBlocks && connectionState === 'connected';
          
          // Style unlit blocks with very dim colors instead of bright outlines
          const blockBg = isLit ? color : (isLight ? '#F5F5FA' : '#12121A');
          const blockBorder = isLit ? color : (isLight ? '#D8D8E5' : '#22222E');

          return (
            <View
              key={`hbat-${idx}`}
              style={[
                styles.horizontalBatteryBlock,
                {
                  backgroundColor: blockBg,
                  borderColor: blockBorder,
                }
              ]}
            />
          );
        })}
      </View>
    );
  };

  const speedStr = (settings.use_gps_speed || connectionState === 'connected') ? speedVal.toFixed(0) : '0';
  // Massive speed sizes: 38 (1 digit), 35 (2 digits), dynamically reducing to 22 (3 digits) to prevent overflow
  const speedPixelSize = speedStr.length > 2 ? 22 : (speedStr.length === 1 ? 38 : 35);

  const speedColor = isLight ? '#7E9B00' : '#D4FF00'; // Olive/lime vs neon-lime
  const valueTextColor = isLight ? '#000000' : '#FFFFFF';
  const peakPowerColor = isLight ? '#008B00' : '#00E676'; // Dark green vs neon green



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
              ? (lang === 'es' ? 'Permiso GPS denegado. Actívalo en ajustes.' : 'GPS Permission denied. Enable in settings.')
              : (lang === 'es' ? 'Ubicación desactivada. Activa el GPS del teléfono.' : 'Location disabled. Enable phone GPS.')}
          </Text>
        </View>
      )}

      {/* Embedded Touch Action Toolbar */}
      <View style={[styles.embeddedToolbar, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
        {/* Active ESC ID cycler button */}
        <Pressable 
          style={({ pressed }) => [styles.toolbarButton, { backgroundColor: isLight ? '#FFFFFF' : '#11111E', borderColor: isLight ? '#E2E2EC' : '#26263A' }, pressed && styles.toolbarButtonPressed]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const polledIds = polledEscIds || [0];
            const currentIndex = polledIds.indexOf(activeEscId);
            const nextIndex = (currentIndex + 1) % polledIds.length;
            useVescStore.getState().setActiveEscId(polledIds[nextIndex] || 0);
          }}
        >
          <MaterialCommunityIcons name="swap-horizontal" size={14} color={isLight ? '#555566' : '#A0A0C0'} />
          <Text style={[styles.toolbarButtonText, { color: isLight ? '#333344' : '#A0A0C0' }]}>{t.escId}: {activeEscId}</Text>
        </Pressable>

        {/* Reset trip distance button */}
        <Pressable 
          style={({ pressed }) => [styles.toolbarButton, { backgroundColor: isLight ? '#FFFFFF' : '#11111E', borderColor: isLight ? '#E2E2EC' : '#26263A' }, pressed && styles.toolbarButtonPressed]}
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
          style={({ pressed }) => [styles.toolbarButton, { backgroundColor: isLight ? '#FFFFFF' : '#11111E', borderColor: isLight ? '#E2E2EC' : '#26263A' }, pressed && styles.toolbarButtonPressed]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const newUnit = settings.speed_unit === 'kmh' ? 'mph' : 'kmh';
            useVescStore.getState().updateSettings({ speed_unit: newUnit });
          }}
        >
          <MaterialCommunityIcons name="speedometer" size={14} color={isLight ? '#555566' : '#A0A0C0'} />
          <Text style={[styles.toolbarButtonText, { color: isLight ? '#333344' : '#A0A0C0' }]}>{isMph ? 'MPH' : 'KM/H'}</Text>
        </Pressable>

        {/* Drive Mode cycler button */}
        <Pressable 
          style={({ pressed }) => [styles.toolbarButton, { backgroundColor: isLight ? '#FFFFFF' : '#11111E', borderColor: isLight ? '#E2E2EC' : '#26263A' }, pressed && styles.toolbarButtonPressed]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const currentMode = settings.active_mode ?? 0;
            const nextMode = (currentMode + 1) % 3;
            useVescStore.getState().updateSettings({ active_mode: nextMode });
          }}
        >
          <MaterialCommunityIcons name="flash" size={14} color="#6C63FF" />
          <Text style={[styles.toolbarButtonText, { color: '#6C63FF' }]}>{modeButtonLabel}</Text>
        </Pressable>
      </View>

      {/* Full-Screen Dashboard Layout based on Theme selection */}
      {settings.dashboard_theme === 'gt3' ? (
        <Gt3DashboardView
          voltage={voltage}
          batteryPct={batteryPct}
          speedStr={speedStr}
          speedVal={speedVal}
          speedUnit={settings.speed_unit || 'kmh'}
          erpm={erpm}
          erpmStr={erpmStr}
          currentInput={values?.current_input || 0}
          currentMotor={values?.current_motor || 0}
          tempFet={values?.temp_fet || 0}
          displayEnergy={displayEnergy}
          displayRemainingRange={displayRemainingRange}
          displayTrip={displayTrip}
          connectionState={connectionState}
          activeEscId={activeEscId}
          topSpeed={displayTopSpeed}
          topKw={topKw}
          settings={settings}
          t={t}
          isLight={isLight}
          isAmoled={isAmoled}
          isKwExceeded={isKwExceeded}
        />
      ) : (
        <View style={[styles.lcdDashboard, { backgroundColor: themeBg }]}>
          {/* Massive Speed Display Area */}
          <View style={[styles.lcdSpeedBox, { backgroundColor: themeBg }]}>
            {/* Header Row */}
            <View style={styles.speedHeaderRow}>
              <Text style={[styles.speedVersionText, { color: isLight ? '#888899' : '#555566' }]}>v{appJson?.expo?.version || '1.0.1'}</Text>
              <Text style={[styles.speedUnitText, { color: isLight ? '#888899' : '#555566' }]}>
                {isMph ? 'MPH' : 'KPH'} ({settings.use_gps_speed ? 'GPS' : 'VESC'})
              </Text>
            </View>
            
            {/* Centered Speed numbers */}
            <View style={styles.speedNumContainer}>
              <PixelText text={speedStr} pixelSize={speedPixelSize} color={speedColor} gap={0.5} />
            </View>
          </View>

          {/* Telemetry Grid — 3 Columns × 3 Rows */}
          <View style={[styles.lcdGridContainer, { backgroundColor: themeBg }]}>

            {/* Row 1: Battery V | Top Speed | Peak Power */}
            <View style={styles.lcdGridRow}>
              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.batteryV}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? voltage.toFixed(1) : '0.0'}
                    pixelSize={4.4}
                    color={valueTextColor}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>V</Text>
                </View>
              </View>

              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.topSpeed}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? displayTopSpeed.toFixed(0) : '0'}
                    pixelSize={4.4}
                    color={speedColor}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>{isMph ? 'mph' : 'kph'}</Text>
                </View>
              </View>

              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.peakPower}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? topKw.toFixed(2) : '0.00'}
                    pixelSize={4.4}
                    color={flashRed ? '#FF3D5A' : peakPowerColor}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>kW</Text>
                </View>
              </View>
            </View>

            {/* Row 2: ERPM | Battery A | Efficiency */}
            <View style={styles.lcdGridRow}>
              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>ERPM</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={erpmStr}
                    pixelSize={3.6}
                    color={erpmColor}
                    gap={0.32}
                  />
                </View>
              </View>

              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.batteryAmps}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? (values?.current_input || 0).toFixed(1) : '0.0'}
                    pixelSize={4.4}
                    color={valueTextColor}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>A</Text>
                </View>
              </View>

              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.motorAmps}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? (values?.current_motor || 0).toFixed(1) : '0.0'}
                    pixelSize={4.4}
                    color={valueTextColor}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>A</Text>
                </View>
              </View>
            </View>

            {/* Row 3: Range Rem | ESC Temp | Battery % */}
            <View style={styles.lcdGridRow}>
              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.rangeRemaining}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? displayRemainingRange.toFixed(1) : '0.0'}
                    pixelSize={4.4}
                    color={valueTextColor}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>{isMph ? t.rangeUnitMi : t.rangeUnitKm}</Text>
                </View>
              </View>

              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.escTemp}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? (values?.temp_fet || 0).toFixed(1) : '0.0'}
                    pixelSize={4.4}
                    color={values?.temp_fet && values.temp_fet >= settings.temp_fet_danger ? '#FF3D5A' : (values?.temp_fet && values.temp_fet >= settings.temp_fet_warning ? '#FFB300' : valueTextColor)}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>°C</Text>
                </View>
              </View>

              <View style={styles.lcdGridCell}>
                <Text style={[styles.lcdCellLabel, { color: themeSubText }]}>{t.efficiency}</Text>
                <View style={styles.pixelValRow}>
                  <PixelText
                    text={connectionState === 'connected' ? displayEnergy.toFixed(1) : '0.0'}
                    pixelSize={4.4}
                    color={valueTextColor}
                    gap={0.4}
                  />
                  <Text style={[styles.lcdCellUnit, { color: themeUnitText }]}>Wh/{isMph ? 'mi' : 'km'}</Text>
                </View>
              </View>
            </View>

          </View>

          {/* 52px horizontal segmented battery bar at the very bottom of the screen */}
          {renderHorizontalBattery()}
        </View>
      )}

      {/* Fixed session summary strip above bottom tabs */}
      <SessionBar />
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
  appName: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '800',
    color: '#E0E0FF',
    letterSpacing: 0.5,
  },
  appNameSub: {
    color: '#6C63FF',
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phoneBatteryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 2,
  },
  phoneBatteryText: {
    fontFamily: 'monospace',
    fontSize: 10,
    color: '#8888AA',
    marginLeft: 4,
    fontWeight: '500',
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
    height: SCREEN_HEIGHT * 0.38,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  speedHeaderRow: {
    position: 'absolute',
    top: 6,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  speedVersionText: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '900',
    color: '#555566',
  },
  speedUnitText: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '900',
    color: '#555566',
  },
  speedNumContainer: {
    flex: 1,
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

  // Telemetry Grid — 3 Columns × 3 Rows
  lcdGridContainer: {
    flex: 1,
    backgroundColor: '#000000',
    marginTop: 2,
    marginBottom: 8,        // slightly more margin at the bottom for clean separation from battery bar
    justifyContent: 'flex-end',
    rowGap: 16,             // tightly packed space between rows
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
