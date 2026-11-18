// ConnectionStatusPill.tsx
// Header pill indicator for BLE connection status with looping pulse animations.

import React from 'react';
import { Text, StyleSheet, Animated, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { useLowPowerActive } from '../hooks/useLowPowerMonitor';
import { useDashboardColor } from '../hooks/useDashboardColor';

const PulsingDot = ({ color }: { color: string }) => {
  const pulseAnim = React.useRef(new Animated.Value(0)).current;
  const lowPower = useLowPowerActive();

  React.useEffect(() => {
    // Low-power: no endless pulse loop; the dot stays static at its resting state.
    if (lowPower) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim, lowPower]);

  const scale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 1.1],
  });

  const opacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1],
  });

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          backgroundColor: color,
          transform: [{ scale }],
          opacity,
        },
      ]}
    />
  );
};

export const ConnectionStatusPill = () => {
  const connectionState = useVescStore((state) => state.connectionState);
  const navigation = useNavigation<any>();
  const dc = useDashboardColor();

  const getStatusDetails = () => {
    switch (connectionState) {
      case 'connected':
        return {
          text: 'CONNECTED',
          color: dc('#00E676'), // Neon green
          bg: dc('rgba(0, 230, 118, 0.1)'),
        };
      case 'connecting':
        return {
          text: 'CONNECTING',
          color: dc('#FFB300'), // Amber
          bg: dc('rgba(255, 179, 0, 0.1)'),
        };
      case 'error':
        return {
          text: 'BLE ERROR',
          color: dc('#FF3D5A'), // Coral red
          bg: dc('rgba(255, 61, 90, 0.1)'),
        };
      case 'disconnected':
      default:
        return {
          text: 'DISCONNECTED',
          color: dc('#8888AA'), // Steel desaturated
          bg: dc('rgba(136, 136, 170, 0.05)'),
        };
    }
  };

  const details = getStatusDetails();

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        navigation.navigate('Devices');
      }}
      style={({ pressed }) => [
        styles.container,
        { backgroundColor: details.bg, borderColor: `${details.color}22` },
        pressed && { opacity: 0.7 },
      ]}
    >
      {connectionState === 'connected' || connectionState === 'connecting' ? (
        <PulsingDot color={details.color} />
      ) : (
        <Animated.View style={[styles.dot, { backgroundColor: details.color }]} />
      )}
      <Text style={[styles.text, { color: details.color }]}>{details.text}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 0.5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  text: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
