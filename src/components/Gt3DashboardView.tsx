import { useDashboardColor } from '../hooks/useDashboardColor';
import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Canvas, Path, Skia, Line } from '@shopify/react-native-skia';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useLowPowerActive } from '../hooks/useLowPowerMonitor';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { VescSettings } from '../store/useVescStore';
import { MAX_ERPM } from '../utils/constants';

interface Gt3DashboardViewProps {
  voltage: number;
  batteryPct: number;
  speedStr: string;
  speedVal: number;
  speedUnit: string;
  erpm: number;
  erpmStr: string;
  tempFet: number;
  displayRemainingRange: number | null;
  displayTrip: number;
  connectionState: 'connected' | 'disconnected' | 'connecting' | 'error';
  activeEscId: number;
  settings: VescSettings;
  t: any;
  isLight: boolean;
  isAmoled: boolean;
  indicators: { label: string; value: string; unit: string; color: string }[];
}

export const Gt3DashboardView = React.memo(
  ({
    voltage,
    batteryPct,
    speedStr,
    speedVal: _speedVal,
    speedUnit,
    erpm,
    erpmStr: _erpmStr,
    tempFet,
    displayRemainingRange,
    displayTrip,
    connectionState,
    activeEscId: _activeEscId,
    settings,
    t: _t,
    isLight,
    isAmoled: _isAmoled,
    indicators,
  }: Gt3DashboardViewProps) => {
    const dc = useDashboardColor();
    // Responsive viewport metrics
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const isCompact = windowHeight < 740 || (windowWidth > 0 && windowWidth / windowHeight > 0.55);

    const padH = isCompact ? 12 : 16;
    const dashWidth = Math.max(280, windowWidth - padH * 2);

    const tachX = 6;
    const tickLength = isCompact ? 36 : 46;
    const tachWidth = tachX + tickLength;

    const contentLeft = tachWidth + (isCompact ? 10 : 14);
    const contentRight = isCompact ? 8 : 12;

    const gaugeHeight = isCompact ? 220 : 270;
    const tachStartY = gaugeHeight - 10;
    const tachEndY = 10;

    const speedContainerHeight = isCompact ? 100 : 135;
    const speedFontSize = isCompact ? 88 : 125;
    const speedLineHeight = isCompact ? 92 : 130;
    const speedUnitFontSize = isCompact ? 14 : 17;

    const hudDottedTop = isCompact ? 104 : 139;
    const telemetryGridTop = isCompact ? 112 : 148;

    // Theme styling overrides
    const themeBg = isLight ? dc('#FFFFFF') : dc('#000000');
    const themeText = isLight ? dc('#000000') : dc('#FFFFFF');
    const themeSubText = isLight ? dc('#555566') : dc('#888899');
    const themeBorder = isLight ? dc('#E2E2EC') : dc('#161622');
    const themeCardBg = isLight ? dc('#F5F5FA') : dc('#09090E');

    const lang = settings.language || 'en';

    // Dynamic Shift Lights (Symmetrical outside-to-inside)
    const currentRPM = connectionState === 'connected' ? Math.abs(erpm) : 0;
    const rpmProgress = Math.min(1.0, currentRPM / MAX_ERPM);
    const dutyCyclePct = rpmProgress * 100;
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
    const activePairs =
      connectionState === 'connected' ? Math.min(5, Math.floor((dutyCyclePct - 15) / 15)) : 0;
    const isCritical = dutyCyclePct >= 90;

    // 10 LEDs Symmetrical definitions
    const leds = [
      { id: 1, color: dc('#00E676'), pair: 1 },
      { id: 2, color: dc('#00E676'), pair: 2 },
      { id: 3, color: dc('#FFD600'), pair: 3 },
      { id: 4, color: dc('#FFD600'), pair: 4 },
      { id: 5, color: dc('#FF1744'), pair: 5 },
      { id: 6, color: dc('#FF1744'), pair: 5 },
      { id: 7, color: dc('#FFD600'), pair: 4 },
      { id: 8, color: dc('#FFD600'), pair: 3 },
      { id: 9, color: dc('#00E676'), pair: 2 },
      { id: 10, color: dc('#00E676'), pair: 1 },
    ];

    // Skia Tachometer Path Geometry (Straight Vertical Left Bar, hugging the left edge)
    const pts = useMemo(
      () => [
        { x: tachX, y: tachStartY },
        { x: tachX, y: tachEndY },
      ],
      [tachX, tachStartY, tachEndY],
    );

    // Precompute 60 segment ticks along the tachometer curve
    const segments = useMemo(() => {
      const numSegments = 60;
      const list = [];
      const totalLen = tachStartY - tachEndY;

      for (let s = 0; s < numSegments; s++) {
        const p = s / (numSegments - 1);
        const y = tachStartY - p * totalLen;
        const x1 = tachX;
        const y1 = y;
        const x2 = tachX + tickLength;
        const y2 = y;
        list.push({ p, x1, y1, x2, y2 });
      }

      return list;
    }, [tachX, tachStartY, tachEndY, tickLength]);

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

    // Reanimated RPM Sweep progress
    const progressAnim = useSharedValue(0);
    const lowPower = useLowPowerActive();
    useEffect(() => {
      // Low-power: snap to the value instead of springing, so no animation frames are produced.
      progressAnim.value = lowPower
        ? rpmProgress
        : withSpring(rpmProgress, { stiffness: 90, damping: 14 });
    }, [rpmProgress, progressAnim, lowPower]);

    // Pointer position calculated on UI thread
    const pointerStyle = useAnimatedStyle(() => {
      const p = progressAnim.value;
      const y = tachStartY + p * (tachEndY - tachStartY);
      return {
        transform: [{ translateX: tachX }, { translateY: y }, { rotate: '-90deg' }],
        height: tickLength,
        transformOrigin: 'top center',
      };
    });

    // Battery warning colors
    const cellVoltage = settings.battery_cells ? voltage / settings.battery_cells : 0;
    const isBatteryLow =
      cellVoltage > 0 && cellVoltage <= (settings.voltage_warning_per_cell || 3.4);

    // Segmented range/temp bars calculations
    const tempPercent = Math.min(100, Math.max(0, (tempFet / settings.temp_fet_danger) * 100));
    const activeTempBlocks = Math.ceil(tempPercent / 10);

    const renderSegmentedProgressBar = (
      filledBlocks: number,
      maxBlocks = 10,
      isTemp = false,
      compact = false,
    ) => {
      const dc = useDashboardColor();
      const blocks = [];
      const barW = compact ? 4 : 5;
      const barH = compact ? 3.5 : 5;
      const marginR = compact ? 1.5 : 2;

      for (let i = 0; i < maxBlocks; i++) {
        const isLit = i < filledBlocks;
        let color = isLight ? dc(dc('#E5E5ED')) : dc(dc('#181822'));

        if (isLit) {
          if (isTemp) {
            if (i < 2)
              color = dc(dc('#00D4FF')); // Cold
            else if (i >= 8)
              color = dc(dc('#FF1744')); // Danger Hot
            else if (i >= 6)
              color = dc(dc('#FF9100')); // Warning
            else color = isLight ? dc(dc('#000000')) : dc(dc('#FFFFFF'));
          } else {
            if (i < 2)
              color = dc(dc('#FF1744')); // Low battery warning
            else color = isLight ? dc(dc('#000000')) : dc(dc('#FFFFFF'));
          }
        }

        blocks.push(
          <View
            key={`bar-${i}`}
            style={{
              width: barW,
              height: barH,
              backgroundColor: color,
              marginRight: marginR,
              borderRadius: 0.5,
            }}
          />,
        );
      }
      return (
        <View
          style={[
            styles.segmentedBarRow,
            { marginTop: compact ? 2 : 4, marginBottom: compact ? 2 : 6 },
          ]}
        >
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
        let blockColor = dc('#00E676'); // Green
        if (ratio < 0.2) {
          blockColor = dc('#FF1744'); // Red (0-20%)
        } else if (ratio < 0.4) {
          blockColor = dc('#FF9100'); // Orange (20-40%)
        } else if (ratio < 0.6) {
          blockColor = dc('#FFD600'); // Yellow (40-60%)
        }

        const isLow = batteryPct <= 20;
        const litColor = isLow ? dc(dc('#FF1744')) : blockColor;

        const color = isLit ? litColor : isLight ? dc(dc('#E5E5ED')) : dc(dc('#141420'));
        const borderColor = isLit ? litColor : isLight ? dc(dc('#CFCFD6')) : dc(dc('#222230'));

        blocks.push(
          <View
            key={`center-bat-${i}`}
            style={{
              flex: 1,
              height: isCompact ? 7 : 9,
              backgroundColor: color,
              borderColor: borderColor,
              borderWidth: 0.5,
              marginHorizontal: 1,
              borderRadius: 1,
            }}
          />,
        );
      }

      return (
        <View
          style={[
            styles.centerBatteryContainer,
            {
              marginVertical: isCompact ? 3 : 6,
              paddingHorizontal: isCompact ? 2 : 4,
            },
          ]}
        >
          <View style={[styles.centerBatteryHeader, { marginBottom: isCompact ? 2 : 4 }]}>
            <Text
              style={[
                styles.centerBatteryLabel,
                { color: themeSubText, fontSize: isCompact ? 11 : 14 },
              ]}
            >
              BATTERY STATE
            </Text>
            <View style={styles.centerBatteryValueRow}>
              <Text
                style={[
                  styles.centerBatteryValText,
                  { color: themeText, fontSize: isCompact ? 16 : 20 },
                ]}
              >
                {batteryPct}%
              </Text>
            </View>
          </View>
          <View style={styles.centerBatteryBarRow}>{blocks}</View>
        </View>
      );
    };

    return (
      <View style={[styles.container, { backgroundColor: themeBg, paddingHorizontal: padH }]}>
        {/* 1. Symmetrical Top LED Shift Light Bar */}
        <View
          style={[styles.ledBarContainer, { marginTop: isCompact ? 4 : 8, gap: isCompact ? 6 : 8 }]}
        >
          {leds.map((led) => {
            const isActive =
              connectionState === 'connected' && (isCritical ? flashOn : led.pair <= activePairs);
            const ledBg = isActive ? led.color : isLight ? dc(dc('#EAEAEF')) : dc(dc('#13131A'));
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
                    width: isCompact ? 8 : 10,
                    height: isCompact ? 8 : 10,
                    borderRadius: isCompact ? 4 : 5,
                    backgroundColor: ledBg,
                    borderColor: isActive
                      ? led.color
                      : isLight
                        ? dc(dc('#CFCFD6'))
                        : dc(dc('#232332')),
                  },
                  ledShadow,
                ]}
              />
            );
          })}
        </View>

        {/* 2. Brand Subtitle */}
        <View
          style={[
            styles.brandRow,
            { marginTop: isCompact ? 2 : 4, marginBottom: isCompact ? -4 : -8 },
          ]}
        >
          <Text
            style={[
              styles.brandText,
              { color: isLight ? dc('#555566') : dc('#888899'), fontSize: isCompact ? 8 : 9 },
            ]}
          >
            BITDRIVE PERFORMANCE
          </Text>
        </View>

        {/* 3. Main Dashboard Cockpit Body */}
        <View
          style={[styles.gaugeContainer, { height: gaugeHeight, marginTop: isCompact ? 4 : 8 }]}
        >
          {/* Horizontal HUD Dotted connecting line */}
          <View
            style={[
              styles.hudDottedLine,
              {
                top: hudDottedTop,
                left: contentLeft,
                right: contentRight,
                borderColor: isLight ? dc('#E2E2EC') : dc('#1F1F2E'),
              },
            ]}
          />
          <View
            style={[
              styles.hudDottedAnchorLeft,
              {
                top: hudDottedTop - 2,
                left: contentLeft - 3,
                backgroundColor: isLight ? '#555' : dc('#6C63FF'),
              },
            ]}
          />
          <View
            style={[
              styles.hudDottedAnchorRight,
              {
                top: hudDottedTop - 2,
                right: contentRight - 3,
                backgroundColor: isLight ? '#555' : dc('#6C63FF'),
              },
            ]}
          />

          <Canvas style={[styles.canvas, { width: dashWidth, height: gaugeHeight }]}>
            {/* Top curve boundary line */}
            <Path
              path={topPath}
              style="stroke"
              strokeWidth={1.2}
              color={isLight ? dc(dc('#D5D5DD')) : dc(dc('#2A2A3A'))}
            />

            {/* Bottom curve boundary line */}
            <Path
              path={bottomPath}
              style="stroke"
              strokeWidth={1.2}
              color={isLight ? dc(dc('#D5D5DD')) : dc(dc('#2A2A3A'))}
            />

            {/* Segmented Grid sweep — Progressive digital tachometer color progression (Green -> Lime -> Yellow -> Orange -> Red) */}
            {segments.map((seg, idx) => {
              const isActive = connectionState === 'connected' && rpmProgress >= seg.p;
              let color: string;

              if (isActive) {
                if (isCritical && flashOn && seg.p >= 0.75) {
                  color = dc('#FF5252');
                } else {
                  const t = Math.max(0, Math.min(1, seg.p));
                  const toHex = (n: number) =>
                    Math.max(0, Math.min(255, Math.round(n)))
                      .toString(16)
                      .padStart(2, '0')
                      .toUpperCase();

                  let r = 0;
                  let g = 230;
                  let b = 118;

                  if (t <= 0.2) {
                    const f = t / 0.2;
                    r = 0 + f * (118 - 0);
                    g = 230 + f * (255 - 230);
                    b = 118 + f * (3 - 118);
                  } else if (t <= 0.4) {
                    const f = (t - 0.2) / 0.2;
                    r = 118 + f * (255 - 118);
                    g = 255 + f * (214 - 255);
                    b = 3 + f * (0 - 3);
                  } else if (t <= 0.65) {
                    const f = (t - 0.4) / 0.25;
                    r = 255;
                    g = 214 + f * (145 - 214);
                    b = 0;
                  } else if (t <= 0.8) {
                    const f = (t - 0.65) / 0.15;
                    r = 255;
                    g = 145 + f * (23 - 145);
                    b = 0 + f * (68 - 0);
                  } else {
                    r = 255;
                    g = 23;
                    b = 68;
                  }

                  color = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
                }
              } else {
                color = isLight ? dc('#E5E5ED') : dc('#1A1A26');
              }

              const strokeWidth = isCompact ? 4.5 : 5.5;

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

          {/* Center Speed Display */}
          <View
            style={[
              styles.centerSpeedContainer,
              {
                left: contentLeft,
                right: contentRight,
                top: 0,
                height: speedContainerHeight,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.speedText,
                {
                  color: themeText,
                  fontSize: speedFontSize,
                  lineHeight: speedLineHeight,
                },
              ]}
            >
              {speedStr}
            </Text>
            <Text
              style={[
                styles.speedUnitText,
                {
                  color: themeSubText,
                  fontSize: speedUnitFontSize,
                },
              ]}
            >
              {speedUnit.toUpperCase()}
            </Text>
          </View>

          {/* Symmetric 2x2 Telemetry Grid below HUD line */}
          <View
            style={[
              styles.telemetryGrid,
              {
                left: contentLeft,
                right: contentRight,
                top: telemetryGridTop,
                rowGap: isCompact ? 4 : 6,
              },
            ]}
          >
            {/* Range */}
            <View style={[styles.telemetryCell, { paddingVertical: isCompact ? 2 : 4 }]}>
              <Text
                style={[styles.widgetLabel, { color: themeSubText, fontSize: isCompact ? 10 : 12 }]}
              >
                {lang === 'es' ? 'RANGO' : 'RANGE'}
              </Text>
              <View style={[styles.widgetRow, { gap: isCompact ? 4 : 6 }]}>
                <MaterialCommunityIcons
                  name="gas-station"
                  size={isCompact ? 18 : 22}
                  color={isBatteryLow ? dc('#FF3D5A') : isLight ? '#555' : dc('#A0A0C0')}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.telemetryValue,
                    {
                      color: isBatteryLow ? dc('#FF3D5A') : themeText,
                      fontSize: isCompact ? 20 : 26,
                    },
                  ]}
                >
                  {displayRemainingRange !== null ? `${displayRemainingRange.toFixed(0)}` : '---'}
                  <Text style={[styles.widgetUnit, { fontSize: isCompact ? 12 : 15 }]}>
                    {' '}
                    {displayRemainingRange !== null ? (speedUnit === 'mph' ? 'mi' : 'km') : ''}
                  </Text>
                </Text>
              </View>
            </View>

            {/* RPM */}
            <View style={[styles.telemetryCell, { paddingVertical: isCompact ? 2 : 4 }]}>
              <Text
                style={[styles.widgetLabel, { color: themeSubText, fontSize: isCompact ? 10 : 12 }]}
              >
                RPM
              </Text>
              <View style={[styles.widgetRow, { gap: isCompact ? 4 : 6 }]}>
                <MaterialCommunityIcons
                  name="speedometer"
                  size={isCompact ? 18 : 22}
                  color={isCritical ? dc('#FF1744') : isLight ? '#555' : dc('#A0A0C0')}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.telemetryValue,
                    {
                      color: isCritical ? dc('#FF1744') : themeText,
                      fontSize: isCompact ? 20 : 26,
                    },
                  ]}
                >
                  {currentRPM.toFixed(0)}
                </Text>
              </View>
            </View>

            {/* Temp */}
            <View style={[styles.telemetryCell, { paddingVertical: isCompact ? 2 : 4 }]}>
              <Text
                style={[styles.widgetLabel, { color: themeSubText, fontSize: isCompact ? 10 : 12 }]}
              >
                TEMP
              </Text>
              <View style={[styles.widgetRow, { gap: isCompact ? 4 : 6 }]}>
                <MaterialCommunityIcons
                  name="thermometer"
                  size={isCompact ? 18 : 22}
                  color={
                    tempFet >= settings.temp_fet_warning
                      ? dc(dc('#FFD600'))
                      : isLight
                        ? '#555'
                        : dc(dc('#A0A0C0'))
                  }
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.telemetryValue,
                    {
                      color:
                        tempFet >= settings.temp_fet_danger
                          ? dc(dc('#FF3D5A'))
                          : tempFet >= settings.temp_fet_warning
                            ? dc(dc('#FFD600'))
                            : themeText,
                      fontSize: isCompact ? 20 : 26,
                    },
                  ]}
                >
                  {tempFet.toFixed(0)}
                  <Text style={[styles.widgetUnit, { fontSize: isCompact ? 12 : 15 }]}>°C</Text>
                </Text>
              </View>
              {renderSegmentedProgressBar(activeTempBlocks, 10, true, isCompact)}
            </View>

            {/* Trip */}
            <View style={[styles.telemetryCell, { paddingVertical: isCompact ? 2 : 4 }]}>
              <Text
                style={[styles.widgetLabel, { color: themeSubText, fontSize: isCompact ? 10 : 12 }]}
              >
                {lang === 'es' ? 'VIAJE' : 'TRIP'}
              </Text>
              <View style={[styles.widgetRow, { gap: isCompact ? 4 : 6 }]}>
                <MaterialCommunityIcons
                  name="map-marker-distance"
                  size={isCompact ? 18 : 22}
                  color={isLight ? '#555' : dc('#A0A0C0')}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.telemetryValue,
                    { color: themeText, fontSize: isCompact ? 20 : 26 },
                  ]}
                >
                  {displayTrip.toFixed(1)}
                  <Text style={[styles.widgetUnit, { fontSize: isCompact ? 12 : 15 }]}>
                    {' '}
                    {speedUnit === 'mph' ? 'mi' : 'km'}
                  </Text>
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Central battery indicator bar, centered above bottom grid */}
        {renderCenterBatteryBar()}

        {/* 4. Bottom Grid Telemetry Cards (configurable 3-9 indicators, 3 per row) */}
        <View
          style={[
            styles.bottomGrid,
            {
              gap: isCompact ? 3 : 4,
              marginTop: isCompact ? 2 : 4,
              marginBottom: isCompact ? 2 : 4,
            },
          ]}
        >
          {indicators.map((indicator, idx) => (
            <View
              key={`gt3-grid-${idx}`}
              style={[
                styles.gridCell,
                {
                  backgroundColor: themeCardBg,
                  borderColor: themeBorder,
                  paddingVertical: isCompact ? 5 : 7,
                  paddingHorizontal: isCompact ? 4 : 6,
                },
              ]}
            >
              <Text
                style={[styles.gridLabel, { color: themeSubText, fontSize: isCompact ? 8.5 : 10 }]}
              >
                {indicator.label}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.gridValue,
                  { color: indicator.color, fontSize: isCompact ? 19 : 23 },
                ]}
              >
                {indicator.value}
                {!!indicator.unit && (
                  <Text style={[styles.gridUnit, { fontSize: isCompact ? 11 : 13 }]}>
                    {' '}
                    {indicator.unit}
                  </Text>
                )}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  },
);

Gt3DashboardView.displayName = 'Gt3DashboardView';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  ledBarContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ledCircle: {
    borderWidth: 1.5,
  },
  brandRow: {
    alignItems: 'center',
  },
  brandText: {
    fontFamily: 'ChakraPetch-Bold',
    letterSpacing: 2,
  },
  gaugeContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  hudDottedLine: {
    position: 'absolute',
    height: 1,
    borderWidth: 0.8,
    borderStyle: 'dashed',
    zIndex: 1,
  },
  hudDottedAnchorLeft: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
    zIndex: 2,
  },
  hudDottedAnchorRight: {
    position: 'absolute',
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
    left: -1.75,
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
  widgetLabel: {
    fontFamily: 'ChakraPetch-Bold',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  widgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  widgetUnit: {
    fontFamily: 'ChakraPetch-Regular',
    color: '#888899',
  },
  segmentedBarRow: {
    flexDirection: 'row',
  },
  telemetryGrid: {
    position: 'absolute',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  telemetryCell: {
    width: '47%',
    alignItems: 'center',
  },
  telemetryValue: {
    fontFamily: 'ChakraPetch-Bold',
  },
  centerSpeedContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  speedText: {
    fontFamily: 'ChakraPetch-Bold',
  },
  speedUnitText: {
    fontFamily: 'ChakraPetch-Bold',
    letterSpacing: 2,
    marginTop: -4,
  },
  bottomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridCell: {
    flex: 1,
    minWidth: '30%',
    borderWidth: 0.5,
    borderRadius: 8,
    alignItems: 'center',
  },
  gridLabel: {
    fontFamily: 'ChakraPetch-Bold',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  gridValue: {
    fontFamily: 'ChakraPetch-Bold',
  },
  gridUnit: {
    fontFamily: 'ChakraPetch-Regular',
    color: '#888899',
  },
  centerBatteryContainer: {
    width: '100%',
    alignItems: 'center',
  },
  centerBatteryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 2,
  },
  centerBatteryLabel: {
    fontFamily: 'ChakraPetch-Bold',
    letterSpacing: 1,
  },
  centerBatteryValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  centerBatteryValText: {
    fontFamily: 'ChakraPetch-Bold',
  },
  centerBatteryBarRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
});
