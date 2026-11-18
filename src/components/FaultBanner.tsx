// FaultBanner.tsx
// Slide-down banner showing active VESC fault code diagnostics with heavy haptic notifications.

import React, { useEffect } from 'react';
import { StyleSheet, Text, View, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { useDashboardColor } from '../hooks/useDashboardColor';

const FAULT_NAMES: Record<number, string> = {
  0: 'NONE',
  1: 'OVER_VOLTAGE',
  2: 'UNDER_VOLTAGE',
  3: 'DRV CHIP FAULT',
  4: 'ABS_OVER_CURRENT',
  5: 'OVER_TEMP_FET',
  6: 'OVER_TEMP_MOTOR',
  7: 'GATE_DRIVER_OVER_VOLTAGE',
  8: 'GATE_DRIVER_UNDER_VOLTAGE_3V3',
  9: 'MCU_UNDER_VOLTAGE',
  10: 'BOOTING_FROM_WATCHDOG_RESET',
  11: 'ENCODER_SPI_FAULT',
};

export const FaultBanner = () => {
  const activeEscId = useVescStore((state) => state.activeEscId);
  const values = useVescStore((state) => state.values[activeEscId]);
  const connectionState = useVescStore((state) => state.connectionState);
  const dc = useDashboardColor();

  const faultCode = connectionState === 'connected' ? values?.fault_code || 0 : 0;
  const faultName = FAULT_NAMES[faultCode] || `UNKNOWN_FAULT_${faultCode}`;

  const slideAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (faultCode !== 0) {
      // Trigger error haptic notification once when the fault banner triggers
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

      Animated.spring(slideAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(0);
    }
  }, [faultCode, slideAnim]);

  if (faultCode === 0) return null;

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0],
  });

  const opacity = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: dc('#FF3D5A'),
          shadowColor: dc('#FF3D5A'),
          transform: [{ translateY }],
          opacity,
        },
      ]}
    >
      <MaterialCommunityIcons name="alert-decagram" size={20} color={dc('#F0F0FF')} />
      <View style={styles.textContainer}>
        <Text style={[styles.title, { color: dc('rgba(255, 255, 255, 0.85)') }]}>
          CRITICAL VESC FAULT CODE DETECTED
        </Text>
        <Text style={[styles.faultText, { color: dc('#F0F0FF') }]}>
          ESC {activeEscId}: {faultName} (Code {faultCode})
        </Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FF3D5A', // Coral red
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginHorizontal: 15,
    marginTop: 10,
    shadowColor: '#FF3D5A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  textContainer: {
    marginLeft: 12,
    flex: 1,
  },
  title: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 0.5,
  },
  faultText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 12,
    fontWeight: '700',
    color: '#F0F0FF',
    marginTop: 1,
  },
});
