// SpeedGauge.tsx
// Semicircular speed gauge with Skia drawing a gradient arc and Reanimated spring physics.

import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Canvas, Path, Skia, LinearGradient, vec } from '@shopify/react-native-skia';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { useLowPowerActive } from '../hooks/useLowPowerMonitor';
import { useVescStore } from '../store/useVescStore';
import { erpmToKmh, getMaxSpeedDisplay, getSpeedTicks } from '../utils/speedCalculator';
import { kmToMi } from '../utils/constants';

export const SpeedGauge = () => {
  const activeEscId = useVescStore((state) => state.activeEscId);
  const values = useVescStore((state) => state.values[activeEscId]);
  const settings = useVescStore((state) => state.settings);
  const connectionState = useVescStore((state) => state.connectionState);

  // Calculate speed
  const erpm = values?.rpm || 0;
  const rawSpeedKmh = erpmToKmh(
    erpm,
    settings.motor_poles,
    settings.gear_ratio,
    settings.wheel_diameter_mm,
  );

  const isMph = settings.speed_unit === 'mph';
  const displaySpeed = isMph ? kmToMi(rawSpeedKmh) : rawSpeedKmh;
  const speed = connectionState === 'connected' ? parseFloat(displaySpeed.toFixed(1)) : 0;
  const displayErpm = connectionState === 'connected' ? Math.round(erpm) : 0;

  const maxSpeedValue = getMaxSpeedDisplay(isMph ? 'mph' : 'kmh');
  const ticks = getSpeedTicks(isMph ? 'mph' : 'kmh');
  const unitLabel = isMph ? 'MPH' : 'KM/H';

  // Reanimated shared value for Skia arc progress (0 to 1)
  const progress = useSharedValue(0);
  const lowPower = useLowPowerActive();

  useEffect(() => {
    const targetProgress = Math.min(1.0, Math.max(0.0, speed / maxSpeedValue));
    // Low-power: snap to the value instead of springing, so no animation frames are produced.
    progress.value = lowPower
      ? targetProgress
      : withSpring(targetProgress, {
          stiffness: 120,
          damping: 20,
        });
  }, [speed, maxSpeedValue, progress, lowPower]);

  // Center coordinate of the circular gauge arc
  const cX = 130;
  const cY = 130;
  const radius = 95;

  // Create the arc path
  const arcPath = Skia.Path.Make();
  arcPath.addArc(
    { x: cX - radius, y: cY - radius, width: radius * 2, height: radius * 2 },
    180,
    180,
  );

  const labelRadius = radius - 20;

  return (
    <View style={styles.container}>
      <View style={styles.gaugeWrapper}>
        <Canvas style={styles.canvas}>
          {/* Background Track */}
          <Path path={arcPath} style="stroke" strokeWidth={10} color="#1E1E2C" strokeCap="round" />
          {/* Foreground Colored Fill */}
          <Path
            path={arcPath}
            style="stroke"
            strokeWidth={10}
            strokeCap="round"
            start={0}
            end={progress}
          >
            <LinearGradient
              start={vec(cX - radius, cY)}
              end={vec(cX + radius, cY)}
              colors={['#6C63FF', '#00D4FF']}
            />
          </Path>
        </Canvas>

        {/* Render Ticks and Labels */}
        {ticks.map((tickVal) => {
          const angleDeg = 180 - (tickVal / maxSpeedValue) * 180;
          const angleRad = (angleDeg * Math.PI) / 180;
          const tx = cX + labelRadius * Math.cos(angleRad);
          const ty = cY - labelRadius * Math.sin(angleRad);

          // Render ticks pointing outwards
          const tickRadiusStart = radius - 5;
          const tickXStart = cX + tickRadiusStart * Math.cos(angleRad);
          const tickYStart = cY - tickRadiusStart * Math.sin(angleRad);

          return (
            <React.Fragment key={`tick-${tickVal}`}>
              {/* Tick Mark Line */}
              <View
                style={[
                  styles.tickLine,
                  {
                    left: tickXStart,
                    top: tickYStart,
                    width: 2,
                    height: 8,
                    backgroundColor:
                      speed >= tickVal && connectionState === 'connected' ? '#00D4FF' : '#3A3A4E',
                    transform: [{ rotate: `${90 - angleDeg}deg` }, { translateY: 4 }],
                  },
                ]}
              />
              {/* Numeric Label */}
              <Text
                style={[
                  styles.tickLabel,
                  {
                    left: tx - 15,
                    top: ty - 7,
                    color:
                      speed >= tickVal && connectionState === 'connected' ? '#F0F0FF' : '#555577',
                  },
                ]}
              >
                {tickVal}
              </Text>
            </React.Fragment>
          );
        })}

        {/* Central Display Panel */}
        <View style={styles.centerTextContainer}>
          <Text style={styles.speedText}>
            {connectionState === 'connected' ? speed.toFixed(0) : '--'}
          </Text>
          <Text style={styles.unitText}>{unitLabel}</Text>
          <Text style={styles.erpmText}>
            {connectionState === 'connected' ? `${displayErpm.toLocaleString()} ERPM` : 'OFFLINE'}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 160,
    width: '100%',
    marginVertical: 10,
  },
  gaugeWrapper: {
    width: 260,
    height: 155,
    position: 'relative',
    overflow: 'hidden',
  },
  canvas: {
    width: 260,
    height: 155,
    position: 'absolute',
    top: 0,
    left: 0,
  },
  tickLine: {
    position: 'absolute',
    borderRadius: 1,
  },
  tickLabel: {
    position: 'absolute',
    fontFamily: 'JetBrains Mono',
    fontSize: 9,
    width: 30,
    textAlign: 'center',
    fontWeight: '500',
  },
  centerTextContainer: {
    position: 'absolute',
    bottom: 5,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 48,
    fontWeight: '500',
    color: '#F0F0FF',
    lineHeight: 52,
  },
  unitText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.1,
    marginTop: -2,
  },
  erpmText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 9,
    color: '#00D4FF',
    marginTop: 4,
    opacity: 0.8,
  },
});
