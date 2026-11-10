// DualCard.tsx
// Wide telemetry cards for Voltage and Duty Cycle, featuring a 28sp JetBrains Mono font and a dynamic filling bar.

import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLowPowerActive } from '../hooks/useLowPowerMonitor';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useVescStore } from '../store/useVescStore';

interface DualCardProps {
  label: string;
  value: number;
  unit: string;
  icon: any;
  type: 'voltage' | 'duty';
}

export const DualCard: React.FC<DualCardProps> = ({ label, value, unit, icon, type }) => {
  const connectionState = useVescStore((state) => state.connectionState);
  const settings = useVescStore((state) => state.settings);

  // Shared value for horizontal bar width percentage
  const fillProgress = useSharedValue(0);
  const lowPower = useLowPowerActive();

  // Determine percentage and bar color
  const getProgressDetails = () => {
    if (connectionState !== 'connected') {
      return { progress: 0, color: '#444466' };
    }

    if (type === 'voltage') {
      // Dynamic voltage range based on configured battery cells
      const cells = settings.battery_cells || 12;
      const minCellV = settings.voltage_danger_per_cell || 3.1;
      const minV =
        settings.battery_voltage_cutoff_total && settings.battery_voltage_cutoff_total > 0
          ? settings.battery_voltage_cutoff_total
          : cells * minCellV;
      const maxV = cells * 4.2;
      const progress = Math.min(1.0, Math.max(0.0, (value - minV) / (maxV - minV)));

      // Warning thresholds as percentages of the range
      const warnThreshold = minV + (maxV - minV) * 0.15; // ~15% above empty
      const dangerThreshold = minV + (maxV - minV) * 0.08; // ~8% above empty

      let color = '#00E676'; // Safe Green
      if (value < dangerThreshold) {
        color = '#FF3D5A'; // Danger Red
      } else if (value < warnThreshold) {
        color = '#FFB300'; // Warning Amber
      }

      return { progress, color };
    } else {
      // Duty cycle is typically reported -0.95 to 0.95 (which is -95% to 95%)
      // For filling bar, show the absolute duty cycle percentage (0 to 100%)
      const absVal = Math.abs(value); // value is in 0..1 range (already divided by 100)
      const progress = Math.min(1.0, Math.max(0.0, absVal)); // 0.95 is max VESC limit
      const color = '#00D4FF'; // Cyan for duty cycle

      return { progress, color };
    }
  };

  const { progress, color } = getProgressDetails();

  useEffect(() => {
    // Low-power: snap to the value instead of springing, so no animation frames are produced.
    fillProgress.value = lowPower ? progress : withSpring(progress, { stiffness: 100, damping: 15 });
  }, [progress, fillProgress, lowPower]);

  const animatedBarStyle = useAnimatedStyle(() => {
    return {
      width: `${fillProgress.value * 100}%`,
      backgroundColor: color,
    };
  });

  const displayVal =
    connectionState === 'connected' ? value.toFixed(type === 'voltage' ? 1 : 1) : '--';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <MaterialCommunityIcons name={icon as any} size={14} color={color} style={styles.icon} />
        <Text style={styles.label}>{label}</Text>
      </View>

      <View style={styles.valueContainer}>
        <Text style={styles.value}>{displayVal}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>

      {/* Horizontal filled progress bar */}
      <View style={styles.progressBarBg}>
        <Animated.View style={[styles.progressBarFill, animatedBarStyle]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#13131A',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    borderRadius: 10,
    padding: 12,
    marginHorizontal: 5,
    height: 95,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  icon: {
    marginRight: 5,
  },
  label: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.8,
  },
  valueContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 4,
  },
  value: {
    fontFamily: 'JetBrains Mono',
    fontSize: 28,
    fontWeight: '500',
    color: '#F0F0FF',
  },
  unit: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#8888AA',
    marginLeft: 3,
    fontWeight: '600',
  },
  progressBarBg: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 1.5,
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 1.5,
  },
});
