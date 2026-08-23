// MetricCard.tsx
// Individual telemetry card showing label, value, progress line, and long-press sheet with Victory sparklines.

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, Dimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CartesianChart, Line } from 'victory-native';
import { useVescStore } from '../store/useVescStore';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface MetricCardProps {
  label: string;
  value: number | string;
  rawVal: number;
  unit: string;
  icon: any;
  iconColor?: string;
  metricKey: 'speed' | 'current' | 'temp' | 'voltage';
  minRange?: number;
  maxRange?: number;
  warningThreshold?: number;
  dangerThreshold?: number;
}

const MetricCardComponent: React.FC<MetricCardProps> = ({
  label,
  value,
  rawVal,
  unit,
  icon,
  iconColor = '#6C63FF',
  metricKey,
  minRange = 0,
  maxRange = 100,
  warningThreshold,
  dangerThreshold,
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const activeEscId = useVescStore((state) => state.activeEscId);
  const connectionState = useVescStore((state) => state.connectionState);

  // Retrieve history buffer from store
  const history = useVescStore((state) => state.history[activeEscId]);
  const metricHistory = history?.[metricKey];

  // Scale down history size for plotting (from 1200 down to 60 points, 1 point per second)
  const chartData = React.useMemo(() => {
    const rawHistory = metricHistory || [];
    if (rawHistory.length === 0) return [];

    const step = Math.max(1, Math.floor(rawHistory.length / 60));
    const dataPoints: { x: number; y: number }[] = [];
    for (let i = 0; i < rawHistory.length; i += step) {
      dataPoints.push({ x: dataPoints.length, y: rawHistory[i] || 0 });
    }
    return dataPoints;
  }, [metricHistory]);

  // Spring animation for card press scaling
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.96, { stiffness: 300, damping: 15 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { stiffness: 300, damping: 15 });
  };

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setModalVisible(true);
  };

  // Determine status color (Green/Amber/Red)
  const getStatusColor = () => {
    if (connectionState !== 'connected') return '#444466';
    if (dangerThreshold !== undefined && rawVal >= dangerThreshold) return '#FF3D5A'; // Danger Red
    if (warningThreshold !== undefined && rawVal >= warningThreshold) return '#FFB300'; // Warning Amber
    return '#00E676'; // Safe Neon Green
  };

  const statusColor = getStatusColor();
  const progressVal = Math.min(1.0, Math.max(0.0, (rawVal - minRange) / (maxRange - minRange)));

  // Display label formatting
  const displayVal = connectionState === 'connected' ? value : '--';

  return (
    <>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onLongPress={handleLongPress}
        delayLongPress={500}
        style={({ pressed }) => [styles.pressable]}
      >
        <Animated.View style={[styles.card, animatedStyle]}>
          <View style={styles.header}>
            <View style={styles.labelContainer}>
              <MaterialCommunityIcons
                name={icon as any}
                size={13}
                color={statusColor}
                style={styles.icon}
              />
              <Text style={styles.label}>{label}</Text>
            </View>
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
          </View>

          <View style={styles.valueContainer}>
            <Text style={styles.value}>{displayVal}</Text>
            <Text style={styles.unit}>{unit}</Text>
          </View>

          {/* Core progress line bar */}
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${progressVal * 100}%`, backgroundColor: statusColor },
              ]}
            />
          </View>
        </Animated.View>
      </Pressable>

      {/* Sparkline Overlay Bottom Sheet Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.dismissArea} onPress={() => setModalVisible(false)} />

          <View style={styles.sheetContainer}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetIndicator} />
              <Text style={styles.sheetTitle}>{label} - Last 60 Seconds</Text>
              <Text style={styles.sheetSubtitle}>ESC {activeEscId} Telemetry History</Text>
            </View>

            <View style={styles.chartWrapper}>
              {chartData.length > 0 ? (
                <View style={{ width: SCREEN_WIDTH - 48, height: 180, padding: 10 }}>
                  <CartesianChart data={chartData} xKey="x" yKeys={['y']}>
                    {({ points }) => <Line points={points.y} color={iconColor} strokeWidth={2.5} />}
                  </CartesianChart>
                </View>
              ) : (
                <Text style={styles.noDataText}>No telemetry history available</Text>
              )}
            </View>

            <View style={styles.sheetInfoRow}>
              <View style={styles.sheetInfoBox}>
                <Text style={styles.infoLabel}>CURRENT</Text>
                <Text style={[styles.infoVal, { color: statusColor }]}>
                  {displayVal} {unit}
                </Text>
              </View>
              {warningThreshold && (
                <View style={styles.sheetInfoBox}>
                  <Text style={styles.infoLabel}>WARNING LIMIT</Text>
                  <Text style={styles.infoVal}>
                    {warningThreshold} {unit}
                  </Text>
                </View>
              )}
              {dangerThreshold && (
                <View style={styles.sheetInfoBox}>
                  <Text style={styles.infoLabel}>DANGER LIMIT</Text>
                  <Text style={styles.infoVal}>
                    {dangerThreshold} {unit}
                  </Text>
                </View>
              )}
            </View>

            <Pressable style={styles.closeButton} onPress={() => setModalVisible(false)}>
              <Text style={styles.closeButtonText}>DISMISS</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
};

export const MetricCard = React.memo(MetricCardComponent);
MetricCard.displayName = 'MetricCard';

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
    margin: 5,
  },
  card: {
    backgroundColor: '#13131A',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    borderRadius: 10,
    padding: 12,
    height: 90,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 4,
  },
  label: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  valueContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 5,
  },
  value: {
    fontFamily: 'JetBrains Mono',
    fontSize: 22,
    fontWeight: '500',
    color: '#F0F0FF',
  },
  unit: {
    fontFamily: 'Inter',
    fontSize: 10,
    color: '#8888AA',
    marginLeft: 3,
    fontWeight: '600',
  },
  progressBarBg: {
    height: 2.5,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 2,
    width: '100%',
    marginTop: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 8, 0.75)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: '#13131A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 0.5,
    borderColor: '#2A2A3A',
    padding: 16,
    paddingBottom: 34,
  },
  sheetHeader: {
    alignItems: 'center',
    marginBottom: 10,
  },
  sheetIndicator: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#2A2A3A',
    marginBottom: 12,
  },
  sheetTitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '700',
    color: '#F0F0FF',
    letterSpacing: 0.5,
  },
  sheetSubtitle: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#8888AA',
    marginTop: 2,
  },
  chartWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
    backgroundColor: '#0A0A0F',
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: '#1C1C27',
  },
  noDataText: {
    fontFamily: 'Inter',
    color: '#444466',
    fontSize: 12,
    paddingVertical: 100,
  },
  sheetInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 16,
  },
  sheetInfoBox: {
    flex: 1,
    backgroundColor: '#0A0A0F',
    padding: 10,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: '#2A2A3A',
    marginHorizontal: 4,
    alignItems: 'center',
  },
  infoLabel: {
    fontFamily: 'Inter',
    fontSize: 8,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  infoVal: {
    fontFamily: 'JetBrains Mono',
    fontSize: 15,
    fontWeight: '500',
    color: '#F0F0FF',
  },
  closeButton: {
    backgroundColor: '#6C63FF',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  closeButtonText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '700',
    color: '#F0F0FF',
    letterSpacing: 0.8,
  },
});
