import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Canvas, Path, Skia, Line } from '@shopify/react-native-skia';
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
  displayEnergy: number;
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
  isKwExceeded?: boolean;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DASH_WIDTH = SCREEN_WIDTH - 40;

const HEADINGS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const ALL_HEADINGS = [...HEADINGS, ...HEADINGS, ...HEADINGS];
const ITEM_HEIGHT = 28;
const MAX_ERPM = 60000;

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
  displayEnergy,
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
  isKwExceeded = false,
}: Gt3DashboardViewProps) => {
  // Theme styling overrides
  const themeBg = isLight ? '#FFFFFF' : '#000000';
  const themeText = isLight ? '#000000' : '#FFFFFF';
  const themeSubText = isLight ? '#555566' : '#888899';
  const themeBorder = isLight ? '#E2E2EC' : '#161622';
  const themeCardBg = isLight ? '#F5F5FA' : '#09090E';

  const lang = settings.language || 'en';

  // Dynamic Shift Lights (Symmetrical outside-to-inside)
  const currentRPM = connectionState === 'connected' ? Math.abs(erpm) : 0;
  const rpmProgress = Math.min(1.0, currentRPM / MAX_ERPM);
  const dutyCyclePct = rpmProgress * 100;
  const [flashOn, setFlashOn] = useState(false);
  const [flashRed, setFlashRed] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (isKwExceeded && connectionState === 'connected') {
      interval = setInterval(() => {
        setFlashRed(f => !f);
      }, 250);
    } else {
      setFlashRed(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isKwExceeded, connectionState]);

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
  const activePairs = connectionState === 'connected' ? Math.min(5, Math.floor((dutyCyclePct - 15) / 15)) : 0;
  const isCritical = dutyCyclePct >= 90;

  // 10 LEDs Symmetrical definitions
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

  // Skia Tachometer Path Geometry (Straight Vertical Left Bar)
  const pts = useMemo(() => [
    { x: 20, y: 280 },
    { x: 20, y: 10 },
  ], []);

  // Precompute 60 segment ticks along the tachometer curve
  const segments = useMemo(() => {
    const lengths: number[] = [];
    let totalLength = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dy = pts[i + 1].y - pts[i].y;
      const len = Math.sqrt(dx * dx + dy * dy);
      lengths.push(len);
      totalLength += len;
    }

    const numSegments = 60;
    const list = [];

    for (let s = 0; s < numSegments; s++) {
      const p = s / (numSegments - 1);
      const targetLen = p * totalLength;
      let accumulated = 0;
      let x = pts[0].x;
      let y = pts[0].y;
      let dx = pts[1].x - pts[0].x;
      let dy = pts[1].y - pts[0].y;

      for (let i = 0; i < lengths.length; i++) {
        if (accumulated + lengths[i] >= targetLen || i === lengths.length - 1) {
          const remaining = targetLen - accumulated;
          const ratio = lengths[i] > 0 ? Math.min(1.0, Math.max(0.0, remaining / lengths[i])) : 0;
          x = pts[i].x + ratio * (pts[i + 1].x - pts[i].x);
          y = pts[i].y + ratio * (pts[i + 1].y - pts[i].y);
          dx = pts[i + 1].x - pts[i].x;
          dy = pts[i + 1].y - pts[i].y;
          break;
        }
        accumulated += lengths[i];
      }

      const angle = Math.atan2(dy, dx);
      const normalAngle = angle + Math.PI / 2;
      const tickLength = 20; // Constant tick width
      const x1 = x;
      const y1 = y;
      const x2 = x + Math.cos(normalAngle) * tickLength;
      const y2 = y + Math.sin(normalAngle) * tickLength;

      list.push({ p, x1, y1, x2, y2 });
    }

    return list;
  }, [pts]);

  const topPath = useMemo(() => {
    const path = Skia.Path.Make();
    if (segments.length === 0) return path;
    path.moveTo(segments[0].x1, segments[0].y1);
    for (let i = 1; i < segments.length; i++) {
      path.lineTo(segments[i].x1, segments[i].y1);
    }
    return path;
  }, [segments]);

  const bottomPath = useMemo(() => {
    const path = Skia.Path.Make();
    if (segments.length === 0) return path;
    path.moveTo(segments[0].x2, segments[0].y2);
    for (let i = 1; i < segments.length; i++) {
      path.lineTo(segments[i].x2, segments[i].y2);
    }
    return path;
  }, [segments]);

  // Static ticks and numeric labels (Based on actual VESC ERPM values 10K-60K)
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
      { label: '10K', p: 10000 / MAX_ERPM },
      { label: '20K', p: 20000 / MAX_ERPM },
      { label: '30K', p: 30000 / MAX_ERPM },
      { label: '40K', p: 40000 / MAX_ERPM },
      { label: '50K', p: 50000 / MAX_ERPM },
      { label: '60K', p: 1.0, isRed: true },
    ];

    return tickConfigs.map((config) => {
      const targetLen = config.p * totalLength;
      let accumulated = 0;
      let x = pts[0].x;
      let y = pts[0].y;
      let rotateDeg = 90;
      let normalAngle = 0;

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
          normalAngle = angleRad + Math.PI / 2;
          break;
        }
        accumulated += lengths[i];
      }

      // Dynamic offsets based on normal angle to keep text properly separated from expanding ticks
      const tickLength = 20;
      const lx = x + Math.cos(normalAngle) * (tickLength + 15);
      const ly = y + Math.sin(normalAngle) * (tickLength + 22);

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

  const ticksList = useMemo(() => getStaticTicks(DASH_WIDTH), [pts, DASH_WIDTH]);

  // Reanimated RPM Sweep progress
  const progressAnim = useSharedValue(0);
  useEffect(() => {
    progressAnim.value = withSpring(rpmProgress, { stiffness: 90, damping: 14 });
  }, [rpmProgress]);

  // Pointer position and slant angle calculated on UI thread
  const pointerStyle = useAnimatedStyle(() => {
    const p = progressAnim.value;
    const lengths: number[] = [];
    let totalLength = 0;
    const pathPoints = [
      { x: 20, y: 280 },
      { x: 20, y: 10 },
    ];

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
    let rotateDeg = -90;

    for (let i = 0; i < lengths.length; i++) {
      if (accumulated + lengths[i] >= targetLen || i === lengths.length - 1) {
        const remaining = targetLen - accumulated;
        const ratio = lengths[i] > 0 ? Math.min(1.0, Math.max(0.0, remaining / lengths[i])) : 0;

        x = pathPoints[i].x + ratio * (pathPoints[i + 1].x - pathPoints[i].x);
        y = pathPoints[i].y + ratio * (pathPoints[i + 1].y - pathPoints[i].y);
        break;
      }
      accumulated += lengths[i];
    }

    const currentTickLength = 20;

    return {
      transform: [
        { translateX: x },
        { translateY: y },
        { rotate: `${rotateDeg}deg` },
      ],
      height: currentTickLength,
      transformOrigin: 'top center',
    };
  });

  // Racing active gear selector (1-4) mapped to speed
  const getGear = () => {
    if (connectionState !== 'connected' || speedVal < 1) return 'P';
    if (speedVal < 12) return '1';
    if (speedVal < 24) return '2';
    if (speedVal < 36) return '3';
    return '4';
  };
  const activeGear = getGear();

  // Battery warning colors
  const cellVoltage = settings.battery_cells ? voltage / settings.battery_cells : 0;
  const isBatteryLow = cellVoltage > 0 && cellVoltage <= (settings.voltage_warning_per_cell || 3.4);

  // Compass Simulated/GPS scroll
  const [heading, setHeading] = useState(0);
  useEffect(() => {
    if (connectionState !== 'connected' && speedVal === 0) return;
    const interval = setInterval(() => {
      setHeading((prev) => {
        const drift = speedVal > 0 ? (speedVal * 0.1) : 0.05;
        return (prev + drift) % 360;
      });
    }, 80);
    return () => clearInterval(interval);
  }, [speedVal, connectionState]);

  const scrollY = (8 * ITEM_HEIGHT) + (heading / 45) * ITEM_HEIGHT;

  // Segmented range/temp bars calculations
  const activeBatteryBlocks = Math.ceil(batteryPct / 10);
  const tempPercent = Math.min(100, Math.max(0, (tempFet / settings.temp_fet_danger) * 100));
  const activeTempBlocks = Math.ceil(tempPercent / 10);

  const renderSegmentedProgressBar = (filledBlocks: number, maxBlocks = 10, isTemp = false) => {
    const blocks = [];
    for (let i = 0; i < maxBlocks; i++) {
      const isLit = i < filledBlocks;
      let color = isLight ? '#E5E5ED' : '#181822';
      
      if (isLit) {
        if (isTemp) {
          if (i < 2) color = '#00D4FF'; // Cold
          else if (i >= 8) color = '#FF1744'; // Danger Hot
          else if (i >= 6) color = '#FF9100'; // Warning
          else color = isLight ? '#000000' : '#FFFFFF';
        } else {
          if (i < 2) color = '#FF1744'; // Low battery warning
          else color = isLight ? '#000000' : '#FFFFFF';
        }
      }
      
      blocks.push(
        <View
          key={`bar-${i}`}
          style={{
            width: 3.5,
            height: 3.5,
            backgroundColor: color,
            marginRight: 1.5,
            borderRadius: 0.5,
          }}
        />
      );
    }
    return (
      <View style={styles.segmentedBarRow}>
        {blocks}
      </View>
    );
  };

  const renderCenterBatteryBar = () => {
    const numBlocks = 20;
    const activeBlocks = Math.ceil((batteryPct / 100) * numBlocks);
    const blocks = [];
    
    for (let i = 0; i < numBlocks; i++) {
      const isLit = i < activeBlocks && connectionState === 'connected';
      
      const ratio = i / numBlocks;
      let blockColor = '#00E676'; // Green
      if (ratio > 0.8) {
        blockColor = '#FF1744'; // Red
      } else if (ratio > 0.6) {
        blockColor = '#FF9100'; // Orange
      } else if (ratio > 0.4) {
        blockColor = '#FFD600'; // Yellow
      }
      
      const isLow = batteryPct <= 20;
      const litColor = isLow ? '#FF1744' : blockColor;

      const color = isLit ? litColor : (isLight ? '#E5E5ED' : '#141420');
      const borderColor = isLit ? litColor : (isLight ? '#CFCFD6' : '#222230');

      blocks.push(
        <View
          key={`center-bat-${i}`}
          style={{
            flex: 1,
            height: 10,
            backgroundColor: color,
            borderColor: borderColor,
            borderWidth: 0.5,
            marginHorizontal: 1.5,
            borderRadius: 1,
          }}
        />
      );
    }

    return (
      <View style={styles.centerBatteryContainer}>
        <View style={styles.centerBatteryHeader}>
          <Text style={[styles.centerBatteryLabel, { color: themeSubText }]}>BATTERY STATE</Text>
          <View style={styles.centerBatteryValueRow}>
            <Text style={[styles.centerBatteryValText, { color: themeText }]}>
              {batteryPct}%
            </Text>
          </View>
        </View>
        <View style={styles.centerBatteryBarRow}>
          {blocks}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: themeBg }]}>
      {/* 1. Symmetrical Top LED Shift Light Bar */}
      <View style={styles.ledBarContainer}>
        {leds.map((led) => {
          const isActive =
            connectionState === 'connected' &&
            (isCritical ? flashOn : led.pair <= activePairs);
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
        <Text style={[styles.brandText, { color: isLight ? '#555566' : '#888899' }]}>BITDRIVE PERFORMANCE</Text>
      </View>

      {/* 3. Main Dashboard Cockpit Body */}
      <View style={styles.gaugeContainer}>
        {/* Horizontal HUD Dotted connecting line */}
        <View style={[styles.hudDottedLine, { borderColor: isLight ? '#E2E2EC' : '#1F1F2E' }]} />
        <View style={[styles.hudDottedAnchorLeft, { backgroundColor: isLight ? '#555' : '#6C63FF' }]} />
        <View style={[styles.hudDottedAnchorRight, { backgroundColor: isLight ? '#555' : '#6C63FF' }]} />

        <Canvas style={[styles.canvas, { width: DASH_WIDTH, height: 290 }]}>
          {/* Top curve boundary line */}
          <Path
            path={topPath}
            style="stroke"
            strokeWidth={1.2}
            color={isLight ? '#D5D5DD' : '#2A2A3A'}
          />
          
          {/* Bottom curve boundary line */}
          <Path
            path={bottomPath}
            style="stroke"
            strokeWidth={1.2}
            color={isLight ? '#D5D5DD' : '#2A2A3A'}
          />

          {/* Segmented Grid sweep */}
          {segments.map((seg, idx) => {
            const isActive = connectionState === 'connected' && rpmProgress >= seg.p;
            const color = isActive
              ? (seg.p >= 0.86 ? '#FF1744' : '#6C63FF')
              : (isLight ? '#E5E5ED' : '#161622');

            // Uniform thickness/strokeWidth
            const strokeWidth = 6;

            return (
              <Line
                key={`seg-${idx}`}
                p1={{ x: seg.x1, y: seg.y1 }}
                p2={{ x: seg.x2, y: seg.y2 }}
                color={color}
                strokeWidth={strokeWidth}
                style="stroke"
              />
            );
          })}
        </Canvas>

        {/* Dynamic sliding pointer overlay */}
        {connectionState === 'connected' && (
          <Animated.View style={[styles.pointerIndicator, pointerStyle]} />
        )}

        {ticksList.map((tick) => (
          <Text
            key={`label-${tick.label}`}
            style={[
              styles.tickLabelText,
              {
                left: tick.lx - 15, // Centered for width 30
                top: tick.ly - 10,  // Centered vertically
                color: tick.isRed ? '#FF1744' : (isLight ? '#555' : '#888'),
              },
            ]}
          >
            {tick.label}
          </Text>
        ))}

        {/* Left Column widgets */}
        <View style={styles.leftWidgets}>
          {/* Range/Battery remaining */}
          <View style={styles.widgetContainer}>
            <Text style={[styles.widgetLabel, { color: themeSubText }]}>
              {lang === 'es' ? 'RANGO' : 'RANGE'}
            </Text>
            <View style={styles.widgetRow}>
              <MaterialCommunityIcons
                name="gas-station"
                size={22}
                color={isBatteryLow ? '#FF3D5A' : (isLight ? '#555' : '#A0A0C0')}
              />
              <Text 
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.widgetValue, { color: isBatteryLow ? '#FF3D5A' : themeText }]}
              >
                {displayRemainingRange.toFixed(0)}
                <Text style={styles.widgetUnit}> {speedUnit === 'mph' ? 'mi' : 'km'}</Text>
              </Text>
            </View>
          </View>

          {/* Temp */}
          <View style={styles.widgetContainer}>
            <Text style={[styles.widgetLabel, { color: themeSubText }]}>
              {lang === 'es' ? 'TEMP' : 'TEMP'}
            </Text>
            <View style={styles.widgetRow}>
              <MaterialCommunityIcons
                name="thermometer"
                size={22}
                color={tempFet >= settings.temp_fet_warning ? '#FFD600' : (isLight ? '#555' : '#A0A0C0')}
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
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
            {renderSegmentedProgressBar(activeTempBlocks, 10, true)}
          </View>
        </View>

        {/* Vertical scroll Compass Widget */}
        <View style={styles.compassWrapper}>
          <View style={[styles.compassCylinder, { borderColor: themeBorder }]}>
            <View 
              style={[
                styles.compassListContainer, 
                { 
                  transform: [{ translateY: 26 - scrollY }] 
                }
              ]}
            >
              {ALL_HEADINGS.map((h, i) => {
                const centerItemIndex = Math.round(heading / 45) + 8;
                const isCurrent = i === centerItemIndex;
                const isAdjacent = Math.abs(i - centerItemIndex) === 1;

                let itemColor = 'transparent';
                let itemFont = 'ChakraPetch-Regular';
                let itemSize = 14;
                
                if (isCurrent) {
                  itemColor = '#00D4FF';
                  itemFont = 'ChakraPetch-Bold';
                  itemSize = 20;
                } else if (isAdjacent) {
                  itemColor = isLight ? '#888899' : '#444455';
                  itemSize = 14;
                }

                return (
                  <View key={`comp-${i}`} style={styles.compassItem}>
                    <Text style={{
                      color: itemColor,
                      fontFamily: itemFont,
                      fontSize: itemSize,
                      textAlign: 'center',
                    }}>
                      {h}
                    </Text>
                  </View>
                );
              })}
            </View>
            {/* Highlight window frame */}
            <View style={[styles.compassHighlightFrame, { borderColor: '#00D4FF' }]} />
          </View>
        </View>

        {/* Center Speed Display */}
        <View style={styles.centerSpeedContainer}>
          <Text 
            numberOfLines={1} 
            adjustsFontSizeToFit 
            style={[styles.speedText, { color: themeText }]}
          >
            {speedStr}
          </Text>
          <Text style={[styles.speedUnitText, { color: themeSubText }]}>{speedUnit.toUpperCase()}</Text>
        </View>

        {/* Right Column widgets */}
        <View style={styles.rightWidgets}>
          {/* Numeric RPM display box */}
          <View style={[styles.rpmBox, { borderColor: isCritical ? '#FF1744' : themeBorder }]}>
            <Text 
              numberOfLines={1} 
              adjustsFontSizeToFit 
              style={[styles.rpmValueText, { color: isCritical ? '#FF1744' : themeText }]}
            >
              {currentRPM.toFixed(0)}
            </Text>
            <Text style={[styles.rpmUnitLabelText, { color: isCritical ? '#FF1744' : themeSubText }]}>RPM</Text>
          </View>
          {/* Total Trip odometer */}
          <View style={[styles.odoContainer, { alignItems: 'flex-end' }]}>
            <Text style={[styles.widgetLabel, { color: themeSubText, textAlign: 'right' }]}>
              {lang === 'es' ? (speedUnit === 'mph' ? 'MI RECORRIDAS' : 'KM RECORRIDOS') : 'TRIP'}
            </Text>
            <Text 
              numberOfLines={1} 
              adjustsFontSizeToFit 
              style={[styles.odoValue, { color: themeText, textAlign: 'right' }]}>
              {displayTrip.toFixed(1)}
              <Text style={styles.widgetUnit}> {speedUnit === 'mph' ? 'mi' : 'km'}</Text>
            </Text>
          </View>
        </View>
      </View>

      {/* Central battery indicator bar, centered above bottom grid */}
      {renderCenterBatteryBar()}

      {/* 4. Bottom Grid Telemetry Cards (Expanded 2x3 layout) */}
      <View style={styles.bottomGrid}>
        {/* Battery Voltage */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.batteryV}</Text>
          <Text 
            numberOfLines={1} 
            adjustsFontSizeToFit 
            style={[styles.gridValue, { color: themeText }]}
          >
            {voltage.toFixed(1)}
            <Text style={styles.gridUnit}> V</Text>
          </Text>
        </View>

        {/* Battery Current */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.batteryAmps}</Text>
          <Text 
            numberOfLines={1} 
            adjustsFontSizeToFit 
            style={[styles.gridValue, { color: themeText }]}
          >
            {currentInput.toFixed(1)}
            <Text style={styles.gridUnit}> A</Text>
          </Text>
        </View>

        {/* Motor Current */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.motorAmps}</Text>
          <Text 
            numberOfLines={1} 
            adjustsFontSizeToFit 
            style={[styles.gridValue, { color: themeText }]}
          >
            {currentMotor.toFixed(1)}
            <Text style={styles.gridUnit}> A</Text>
          </Text>
        </View>

        {/* Peak Power */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.peakPower}</Text>
          <Text 
            numberOfLines={1} 
            adjustsFontSizeToFit 
            style={[styles.gridValue, { color: flashRed ? '#FF3D5A' : (topKw > 0 ? (isLight ? '#008B00' : '#00E676') : themeText) }]}
          >
            {topKw.toFixed(2)}
            <Text style={styles.gridUnit}> kW</Text>
          </Text>
        </View>

        {/* Top Speed */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.topSpeed}</Text>
          <Text 
            numberOfLines={1} 
            adjustsFontSizeToFit 
            style={[styles.gridValue, { color: themeText }]}
          >
            {topSpeed.toFixed(0)}
            <Text style={styles.gridUnit}> {speedUnit === 'mph' ? 'mph' : 'kph'}</Text>
          </Text>
        </View>

        {/* Efficiency */}
        <View style={[styles.gridCell, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
          <Text style={[styles.gridLabel, { color: themeSubText }]}>{t.efficiency}</Text>
          <Text 
            numberOfLines={1} 
            adjustsFontSizeToFit 
            style={[styles.gridValue, { color: themeText }]}
          >
            {connectionState === 'connected' ? displayEnergy.toFixed(1) : '0.0'}
            <Text style={styles.gridUnit}> Wh/{speedUnit === 'mph' ? 'mi' : 'km'}</Text>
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
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 9,
    letterSpacing: 2,
  },
  gaugeContainer: {
    height: 290, // Taller for vertical rise
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginTop: 10,
  },
  hudDottedLine: {
    position: 'absolute',
    top: 175,
    left: 80,
    right: 15,
    height: 1,
    borderWidth: 0.8,
    borderStyle: 'dashed',
    zIndex: 1,
  },
  hudDottedAnchorLeft: {
    position: 'absolute',
    top: 173,
    left: 75,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    zIndex: 2,
  },
  hudDottedAnchorRight: {
    position: 'absolute',
    top: 173,
    right: 10,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    zIndex: 2,
  },
  canvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 1,
  },
  pointerIndicator: {
    position: 'absolute',
    top: 0,
    left: -1.75, // Centered
    width: 3.5,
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
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 14,
    width: 30,
    textAlign: 'center',
    zIndex: 30, // Brought above widgets
  },
  widgetLabel: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },  leftWidgets: {
    position: 'absolute',
    left: 80,
    top: 185,
    width: 85,
    alignItems: 'flex-start',
    gap: 8,
    zIndex: 20,
  },
  rightWidgets: {
    position: 'absolute',
    right: 15,
    top: 185,
    width: 85,
    alignItems: 'flex-end',
    gap: 8,
    zIndex: 20,
  },
  widgetContainer: {
    alignItems: 'flex-start',
  },
  widgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  widgetValue: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 22,
  },
  widgetUnit: {
    fontFamily: 'ChakraPetch-Regular',
    fontSize: 14,
    color: '#888899',
  },
  segmentedBarRow: {
    flexDirection: 'row',
    marginTop: 4,
    marginBottom: 6,
  },
  // Compass Cylinder
  compassWrapper: {
    position: 'absolute',
    left: 205,
    top: 185,
    width: 60,
    alignItems: 'center',
    zIndex: 20,
  },
  compassCylinder: {
    width: 60,
    height: 80,
    borderWidth: 0.8,
    borderRadius: 6,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compassListContainer: {
    position: 'absolute',
    width: '100%',
    alignItems: 'center',
  },
  compassItem: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  compassHighlightFrame: {
    position: 'absolute',
    width: 50,
    height: 28,
    borderWidth: 1.2,
    borderRadius: 4,
    zIndex: 5,
  },
  centerSpeedContainer: {
    position: 'absolute',
    left: 110,
    right: 15,
    top: 15,
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  speedText: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 130,
    lineHeight: 135,
  },
  speedUnitText: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 16,
    letterSpacing: 1.5,
    marginTop: -4,
  },
  rpmBox: {
    borderWidth: 0.8,
    borderStyle: 'dashed',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    alignItems: 'center',
    width: 85,
  },
  rpmValueText: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 18,
  },
  rpmUnitLabelText: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 10,
    marginTop: -1,
  },
  odoContainer: {
    marginRight: 6,
    marginTop: 2,
  },
  odoValue: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 18,
  },
  bottomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    marginBottom: 10,
  },
  gridCell: {
    flex: 1,
    minWidth: '30%',
    borderWidth: 0.5,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  gridLabel: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 16.5,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  gridValue: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 33,
  },
  gridUnit: {
    fontFamily: 'ChakraPetch-Regular',
    fontSize: 21,
    color: '#888899',
  },
  // Centered Battery indicator
  centerBatteryContainer: {
    width: '100%',
    paddingHorizontal: 4,
    marginVertical: 10,
    alignItems: 'center',
  },
  centerBatteryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 4,
    paddingHorizontal: 2,
  },
  centerBatteryLabel: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 15,
    letterSpacing: 1,
  },
  centerBatteryValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  centerBatteryValText: {
    fontFamily: 'ChakraPetch-Bold',
    fontSize: 21,
  },
  centerBatteryVoltsText: {
    fontFamily: 'ChakraPetch-Medium',
    fontSize: 16.5,
  },
  centerBatteryBarRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
});

