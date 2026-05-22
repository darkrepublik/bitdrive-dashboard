import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Pressable } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { VescSettings } from '../store/useVescStore';

interface Gt3DashboardViewProps {
  voltage: number;
  batteryPct: number;
  speedStr: string;
  speedVal: number;
  speedUnit: string;
  erpm: number;
  erpmStr: string;
  currentInput: number;
  currentMotor: number;
  tempFet: number;
  gForce: number;
  displayRemainingRange: number;
  displayTrip: number;
  connectionState: 'connected' | 'disconnected' | 'connecting' | 'error';
  activeEscId: number;
  topSpeed: number;
  topKw: number;
  settings: VescSettings;
  t: any;
  isLight: boolean;
  isAmoled: boolean;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DASH_WIDTH = SCREEN_WIDTH - 40;

export const Gt3DashboardView = ({
  voltage,
  batteryPct,
  speedStr,
  speedVal,
  speedUnit,
  erpm,
  erpmStr,
  currentInput,
  currentMotor,
  tempFet,
  gForce,
  displayRemainingRange,
  displayTrip,
  connectionState,
  activeEscId,
  topSpeed,
  topKw,
  settings,
  t,
  isLight,
  isAmoled,
}: Gt3DashboardViewProps) => {
  // Theme styling overrides
  const themeBg = isLight ? '#FFFFFF' : '#000000';
  const themeText = isLight ? '#000000' : '#FFFFFF';
  const themeSubText = isLight ? '#555566' : '#888899';
  const themeBorder = isLight ? '#E2E2EC' : '#161622';
  const themeCardBg = isLight ? '#F5F5FA' : '#09090E';

  // Dynamic Shift Lights (Symmetrical outside-to-inside)
  const dutyCyclePct = connectionState === 'connected' ? Math.min(100, Math.max(0, (erpm / 75000) * 100)) : 0;
  const [flashOn, setFlashOn] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (dutyCyclePct >= 90 && connectionState === 'connected') {
      interval = setInterval(() => {
        setFlashOn((f) => !f);
      }, 120);
    } else {
      setFlashOn(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [dutyCyclePct, connectionState]);

  // Symmetrical pair active logic (0 to 5 active pairs)
  // Low load = 0-20% (no lights), active starts above 20%
  const activePairs = connectionState === 'connected' ? Math.min(5, Math.floor((dutyCyclePct - 15) / 15)) : 0;
  const isCritical = dutyCyclePct >= 90;

  // Symmetrical LED definitions
  // 10 LEDs: Left side (1,2,3,4,5) and Right side (6,7,8,9,10)
  // Outer pair (1 & 10): Green
  // Mid-outer pair (2 & 9): Green
  // Mid pair (3 & 8): Yellow
  // Mid-inner pair (4 & 7): Yellow
  // Center pair (5 & 6): Red
  const leds = [
    { id: 1, color: '#00E676', pair: 1 },
    { id: 2, color: '#00E676', pair: 2 },
    { id: 3, color: '#FFD600', pair: 3 },
    { id: 4, color: '#FFD600', pair: 4 },
    { id: 5, color: '#FF1744', pair: 5 },
    { id: 6, color: '#FF1744', pair: 5 },
    { id: 7, color: '#FFD600', pair: 4 },
    { id: 8, color: '#FFD600', pair: 3 },
    { id: 9, color: '#00E676', pair: 2 },
    { id: 10, color: '#00E676', pair: 1 },
  ];

  // Skia Tachometer Path Geometry (Ford GT style)
  // Starts lower-left, curves up-right, then runs straight horizontal to the right edge.
  const pts = [
    { x: 15, y: 130 },
    { x: 25, y: 95 },
    { x: 45, y: 60 },
    { x: 75, y: 35 },
    { x: 110, y: 20 },
    { x: DASH_WIDTH - 20, y: 20 },
  ];

  const trackPath = Skia.Path.Make();
  trackPath.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    trackPath.lineTo(pts[i].x, pts[i].y);
  }

  // Precompute static ticks for layout alignment
  const getStaticTicks = (width: number) => {
    const lengths: number[] = [];
    let totalLength = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dy = pts[i + 1].y - pts[i].y;
      const len = Math.sqrt(dx * dx + dy * dy);
      lengths.push(len);
      totalLength += len;
    }

    const tickConfigs = [
      { label: '1', p: 0.05 },
      { label: '2', p: 0.20 },
      { label: '3', p: 0.38 },
      { label: '4', p: 0.54 },
      { label: '5', p: 0.70 },
      { label: '6', p: 0.86 },
      { label: '7', p: 1.0, isRed: true },
    ];

    return tickConfigs.map((config) => {
      const targetLen = config.p * totalLength;
      let accumulated = 0;
      let x = pts[0].x;
      let y = pts[0].y;
      let rotateDeg = 90;

      for (let i = 0; i < lengths.length; i++) {
        if (accumulated + lengths[i] >= targetLen || i === lengths.length - 1) {
          const remaining = targetLen - accumulated;
          const ratio = lengths[i] > 0 ? Math.min(1.0, Math.max(0.0, remaining / lengths[i])) : 0;
          x = pts[i].x + ratio * (pts[i + 1].x - pts[i].x);
          y = pts[i].y + ratio * (pts[i + 1].y - pts[i].y);
          const dx = pts[i + 1].x - pts[i].x;
          const dy = pts[i + 1].y - pts[i].y;
          const angleRad = Math.atan2(dy, dx);
          rotateDeg = (angleRad * 180) / Math.PI + 90;
          break;
        }
        accumulated += lengths[i];
      }

      let lx = x;
      let ly = y + 15;
      if (config.label === '1') {
        lx = x + 12;
        ly = y - 2;
      } else if (config.label === '2') {
        lx = x + 12;
        ly = y;
      } else if (config.label === '3') {
        lx = x + 12;
        ly = y + 4;
      }

      return {
        label: config.label,
        x,
        y,
        rotateDeg,
        lx,
        ly,
        isRed: config.isRed,
      };
    });
  };

  const ticksList = getStaticTicks(DASH_WIDTH);

  // RPM Sweep progress shared value
  const maxRPM = 60000;
  const currentRPM = connectionState === 'connected' ? Math.abs(erpm) : 0;
  const rpmProgress = Math.min(1.0, currentRPM / maxRPM);

  const progressAnim = useSharedValue(0);
  useEffect(() => {
    progressAnim.value = withSpring(rpmProgress, { stiffness: 90, damping: 14 });
  }, [rpmProgress]);

  // Pointer position and slant angle calculated on UI thread
  const pointerStyle = useAnimatedStyle(() => {
    const p = progressAnim.value;
    const pathPoints = [
      { x: 15, y: 130 },
      { x: 25, y: 95 },
      { x: 45, y: 60 },
      { x: 75, y: 35 },
      { x: 110, y: 20 },
      { x: DASH_WIDTH - 20, y: 20 },
    ];

    const lengths: number[] = [];
    let totalLength = 0;
    for (let i = 0; i < pathPoints.length - 1; i++) {
      const dx = pathPoints[i + 1].x - pathPoints[i].x;
      const dy = pathPoints[i + 1].y - pathPoints[i].y;
      const len = Math.sqrt(dx * dx + dy * dy);
      lengths.push(len);
      totalLength += len;
    }

    const targetLen = p * totalLength;
    let accumulated = 0;
    let x = pathPoints[0].x;
    let y = pathPoints[0].y;
    let rotateDeg = 90;

    for (let i = 0; i < lengths.length; i++) {
      if (accumulated + lengths[i] >= targetLen || i === lengths.length - 1) {
        const remaining = targetLen - accumulated;
        const ratio = lengths[i] > 0 ? Math.min(1.0, Math.max(0.0, remaining / lengths[i])) : 0;

        x = pathPoints[i].x + ratio * (pathPoints[i + 1].x - pathPoints[i].x);
        y = pathPoints[i].y + ratio * (pathPoints[i + 1].y - pathPoints[i].y);

        const dx = pathPoints[i + 1].x - pathPoints[i].x;
        const dy = pathPoints[i + 1].y - pathPoints[i].y;

        const angleRad = Math.atan2(dy, dx);
        rotateDeg = (angleRad * 180) / Math.PI + 90;
        break;
      }
      accumulated += lengths[i];
    }

    return {
      transform: [
        { translateX: x },
        { translateY: y },
        { rotate: `${rotateDeg}deg` },
      ],
    };
  });

  // Calculate aesthetic racing Gear selector (1-4) mapped to speed
  const getGear = () => {
    if (connectionState !== 'connected' || speedVal < 1) return 'P';
    if (speedVal < 12) return '1';
    if (speedVal < 24) return '2';
    if (speedVal < 36) return '3';
    return '4';
  };
  const activeGear = getGear();

  // Low-voltage warning trigger for colors
  const cellVoltage = settings.battery_cells ? voltage / settings.battery_cells : 0;
  const isBatteryLow = cellVoltage > 0 && cellVoltage <= (settings.voltage_warning_per_cell || 3.4);

  return (
    <View style={[styles.container, { backgroundColor: themeBg }]}>
      {/* 1. Symmetrical Top LED Shift Light Bar */}
      <View style={styles.ledBarContainer}>
        {leds.map((led) => {
          const isActive =
            connectionState === 'connected' &&
            (isCritical
              ? flashOn
              : led.pair <= activePairs);
          const ledBg = isActive ? led.color : (isLight ? '#EAEAEF' : '#13131A');
          const ledShadow = isActive
            ? {
                shadowColor: led.color,
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.8,
                shadowRadius: 5,
                elevation: 4,
              }
            : {};

          return (
            <View
              key={`led-${led.id}`}
              style={[
                styles.ledCircle,
                {
                  backgroundColor: ledBg,
                  borderColor: isActive ? led.color : (isLight ? '#CFCFD6' : '#232332'),
                },
                ledShadow,
              ]}
            />
          );
        })}
      </View>

      {/* 2. Brand Subtitle */}
      <View style={styles.brandRow}>
        <Text style={[styles.brandText, { color: isLight ? '#555' : '#888' }]}>BITDRIVE PERFORMANCE</Text>
      </View>

      {/* 3. Main Dashboard Cockpit Body (Split into Left Column, Center Speed, Right Column) */}
      <View style={styles.gaugeContainer}>
        <Canvas style={[styles.canvas, { width: DASH_WIDTH, height: 160 }]}>
          {/* Gray Background Line */}
          <Path
            path={trackPath}
            style="stroke"
            strokeWidth={4}
            color={isLight ? '#E0E0E6' : '#1C1C26'}
            strokeCap="round"
          />
          {/* Red Warning zone at the end */}
          <Path
            path={trackPath}
            style="stroke"
            strokeWidth={4}
            color="#FF1744"
            strokeCap="round"
            start={0.86}
            end={1.0}
          />
          {/* Animated active progress bar */}
          <Path
            path={trackPath}
            style="stroke"
            strokeWidth={4.5}
            color={isCritical ? '#FF1744' : '#6C63FF'}
            strokeCap="round"
            start={0}
            end={progressAnim}
          />
        </Canvas>

        {/* Dynamic sliding pointer overlay */}
        {connectionState === 'connected' && (
          <Animated.View style={[styles.pointerIndicator, pointerStyle]} />
        )}

        {/* Ticks and numeric markers */}
        {ticksList.map((tick) => (
          <View
            key={`tick-${tick.label}`}
            style={[
              styles.tickMarker,
              {
                left: tick.x - 1,
                top: tick.y - 4,
                backgroundColor: tick.isRed ? '#FF1744' : (isLight ? '#888' : '#555'),
                transform: [{ rotate: `${tick.rotateDeg}deg` }],
              },
            ]}
          />
        ))}

        {ticksList.map((tick) => (
          <Text
            key={`label-${tick.label}`}
            style={[
              styles.tickLabelText,
              {
                left: tick.lx - 10,
                top: tick.ly - 6,
                color: tick.isRed ? '#FF1744' : (isLight ? '#555' : '#888'),
              },
            ]}
          >
            {tick.label}
          </Text>
        ))}

        {/* Widgets on the Left (adapted from Ford GT styling) */}
        <View style={styles.leftWidgets}>
          {/* Range/Battery remaining */}
          <View style={styles.widgetRow}>
            <MaterialCommunityIcons
              name="gas-station"
              size={13}
              color={isBatteryLow ? '#FF3D5A' : (isLight ? '#555' : '#A0A0C0')}
            />
            <Text
              style={[
                styles.widgetValue,
                { color: isBatteryLow ? '#FF3D5A' : themeText },
              ]}
            >
              {displayRemainingRange.toFixed(0)}
              <Text style={styles.widgetUnit}> {speedUnit === 'mph' ? 'mi' : 'km'}</Text>
            </Text>
          </View>

          {/* Temp */}
          <View style={styles.widgetRow}>
            <MaterialCommunityIcons
              name="thermometer"
              size={13}
              color={tempFet >= settings.temp_fet_warning ? '#FFD600' : (isLight ? '#555' : '#A0A0C0')}
            />
            <Text
              style={[
                styles.widgetValue,
                {
                  color:
                    tempFet >= settings.temp_fet_danger
                      ? '#FF3D5A'
                      : tempFet >= settings.temp_fet_warning
                      ? '#FFD600'
                      : themeText,
                },
              ]}
            >
              {tempFet.toFixed(0)}
              <Text style={styles.widgetUnit}>°C</Text>
            </Text>
          </View>

          {/* Symmetrical Compass/G-Force circle Widget */}
          <View style={styles.gForceDialWrapper}>
            <View style={[styles.gForceDial, { borderColor: themeBorder }]}>
              {/* Crosshair lines */}
              <View style={[styles.crosshairH, { backgroundColor: isLight ? '#EAEAEF' : '#1A1A26' }]} />
              <View style={[styles.crosshairV, { backgroundColor: isLight ? '#EAEAEF' : '#1A1A26' }]} />
              {/* Dynamic G force expanding ring */}
              <View
                style={[
                  styles.gForceRing,
                  {
                    width: Math.min(50, 16 + gForce * 30),
                    height: Math.min(50, 16 + gForce * 30),
                    borderColor: gForce > 0.4 ? '#FF1744' : '#6C63FF',
                  },
                ]}
              />
              <Text style={[styles.gForceDialText, { color: themeText }]}>{gForce.toFixed(2)}G</Text>
            </View>
          </View>

          {/* Shift selector PRNDM */}
          <View style={[styles.shifterRow, { borderColor: themeBorder }]}>
            <Text style={[styles.shifterText, activeGear === 'P' && styles.shifterActive]}>P</Text>
            <Text style={styles.shifterText}>R</Text>
            <Text style={styles.shifterText}>N</Text>
            <Text style={[styles.shifterText, activeGear !== 'P' && styles.shifterActive]}>D</Text>
            <Text style={styles.shifterText}>M</Text>
          </View>
        </View>

        {/* Center Speed Display */}
        <View style={styles.centerSpeedContainer}>
          <Text style={[styles.speedText, { color: themeText }]}>{speedStr}</Text>
          <Text style={[styles.speedUnitText, { color: themeSubText }]}>{speedUnit.toUpperCase()}</Text>
        </View>

        {/* Widgets on the Right */}
        <View style={styles.rightWidgets}>
          {/* Numeric RPM display box */}
          <View style={[styles.rpmBox, { borderColor: isCritical ? '#FF1744' : themeBorder }]}>
            <Text style={[styles.rpmValueText, { color: isCritical ? '#FF1744' : themeText }]}>
              {currentRPM.toFixed(0)}
            </Text>
            <Text style={[styles.rpmUnitLabelText, { color: isCritical ? '#FF1744' : themeSubText }]}>RPM</Text>
          </View>

          {/* Gear Widget */}
          <View style={styles.gearContainer}>
            <Text style={[styles.gearLabelText, { color: themeSubText }]}>GEAR</Text>
            <Text style={[styles.gearValueText, { color: activeGear === 'P' ? '#888' : '#6C63FF' }]}>
              {activeGear}
            </Text>
          </View>

          {/* Total Trip odometer */}
          <View style={styles.odoContainer}>
            <Text style={[styles.odoValue, { color: themeText }]}>
              {displayTrip.toFixed(1)}
              <Text style={styles.widgetUnit}> {speedUnit === 'mph' ? 'mi' : 'km'}</Text>
            </Text>
          </View>
        </View>
      </View>

      {/* 4. Bottom Grid Telemetry Cards */}
      <View style={styles.bottomGrid}>
        {/* Battery Voltage */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.batteryV}</Text>
          <Text style={[styles.gridValue, { color: themeText }]}>
            {voltage.toFixed(1)}
            <Text style={styles.gridUnit}> V</Text>
          </Text>
        </View>

        {/* Battery Current */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.batteryAmps}</Text>
          <Text style={[styles.gridValue, { color: themeText }]}>
            {currentInput.toFixed(1)}
            <Text style={styles.gridUnit}> A</Text>
          </Text>
        </View>

        {/* Motor Current */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.motorAmps}</Text>
          <Text style={[styles.gridValue, { color: themeText }]}>
            {currentMotor.toFixed(1)}
            <Text style={styles.gridUnit}> A</Text>
          </Text>
        </View>

        {/* Peak Power */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.peakPower}</Text>
          <Text style={[styles.gridValue, { color: topKw > 0 ? '#00E676' : themeText }]}>
            {topKw.toFixed(2)}
            <Text style={styles.gridUnit}> kW</Text>
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  ledBarContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  ledCircle: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  brandRow: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: -8,
  },
  brandText: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 9,
    letterSpacing: 2,
  },
  gaugeContainer: {
    height: 160,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginTop: 10,
  },
  canvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 1,
  },
  pointerIndicator: {
    position: 'absolute',
    top: -2,
    left: -1.5,
    width: 3.5,
    height: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 0.5,
    zIndex: 10,
    shadowColor: '#FFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 3,
    elevation: 3,
  },
  tickMarker: {
    position: 'absolute',
    width: 2,
    height: 6,
    zIndex: 2,
  },
  tickLabelText: {
    position: 'absolute',
    fontFamily: 'Orbitron-Regular',
    fontSize: 8.5,
    fontWeight: '700',
    width: 20,
    textAlign: 'center',
    zIndex: 3,
  },
  leftWidgets: {
    position: 'absolute',
    left: 10,
    top: 35,
    alignItems: 'flex-start',
    gap: 6,
    zIndex: 20,
  },
  rightWidgets: {
    position: 'absolute',
    right: 10,
    top: 22,
    alignItems: 'flex-end',
    gap: 6,
    zIndex: 20,
  },
  widgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  widgetValue: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 12,
  },
  widgetUnit: {
    fontFamily: 'Orbitron-Regular',
    fontSize: 8,
    color: '#888899',
  },
  gForceDialWrapper: {
    marginTop: 4,
    alignItems: 'center',
  },
  gForceDial: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 0.8,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  crosshairH: {
    position: 'absolute',
    width: '100%',
    height: 0.8,
  },
  crosshairV: {
    position: 'absolute',
    height: '100%',
    width: 0.8,
  },
  gForceRing: {
    position: 'absolute',
    borderRadius: 25,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    opacity: 0.6,
  },
  gForceDialText: {
    fontFamily: 'Orbitron-Regular',
    fontSize: 7.5,
    fontWeight: '700',
    zIndex: 5,
  },
  shifterRow: {
    flexDirection: 'row',
    gap: 4,
    borderWidth: 0.5,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginTop: 4,
  },
  shifterText: {
    fontFamily: 'Orbitron-Regular',
    fontSize: 8.5,
    fontWeight: '700',
    color: '#444455',
  },
  shifterActive: {
    color: '#00E676',
  },
  centerSpeedContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
    zIndex: 2,
  },
  speedText: {
    fontFamily: 'Orbitron-Black',
    fontSize: 54,
    lineHeight: 56,
  },
  speedUnitText: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
    marginTop: -2,
  },
  rpmBox: {
    borderWidth: 0.8,
    borderStyle: 'dashed',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    alignItems: 'center',
    width: 82,
  },
  rpmValueText: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 11,
  },
  rpmUnitLabelText: {
    fontFamily: 'Orbitron-Regular',
    fontSize: 7.5,
    fontWeight: '700',
    marginTop: -1,
  },
  gearContainer: {
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  gearLabelText: {
    fontFamily: 'Orbitron-Regular',
    fontSize: 8,
    fontWeight: '700',
  },
  gearValueText: {
    fontFamily: 'Orbitron-Black',
    fontSize: 28,
    lineHeight: 30,
  },
  odoContainer: {
    marginRight: 6,
    marginTop: -2,
  },
  odoValue: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 11,
  },
  bottomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    marginBottom: 10,
  },
  gridCell: {
    flex: 1,
    minWidth: '45%',
    borderWidth: 0.5,
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  gridLabel: {
    fontFamily: 'Orbitron-Regular',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  gridValue: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 16,
  },
  gridUnit: {
    fontFamily: 'Orbitron-Regular',
    fontSize: 10,
    color: '#888899',
  },
});
