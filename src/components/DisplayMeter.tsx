// DisplayMeter.tsx
// Optional on-screen badge with the panel refresh rate and the frames the app draws per second.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDisplayMeter } from '../hooks/useDisplayMeter';
import { formatDisplayMeter } from '../utils/displayMeter';

export const DisplayMeter: React.FC = () => {
  const { hz, fps } = useDisplayMeter(true);
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={[styles.badge, { top: (insets?.top || 0) + 6 }]}>
      <Text style={styles.text}>{formatDisplayMeter(hz, fps)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 50,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderWidth: 1,
    borderColor: '#444444',
  },
  text: {
    fontFamily: 'JetBrains Mono',
    fontSize: 11,
    color: '#FFFFFF',
  },
});
