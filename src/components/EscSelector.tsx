// EscSelector.tsx
// Interactive toggle between Master ESC 0 and Slave ESC 48 with smooth UI animations.

import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useVescStore } from '../store/useVescStore';
import * as Haptics from 'expo-haptics';
import { getEscLabel } from '../utils/escIds';

interface EscSelectorProps {
  onSelect?: (escId: number) => void;
}

export const EscSelector: React.FC<EscSelectorProps> = ({ onSelect }) => {
  const activeEscId = useVescStore((state) => state.activeEscId);
  const polledEscIds = useVescStore((state) => state.polledEscIds);
  const localCanId = useVescStore((state) => state.localCanId);
  const setActiveEscId = useVescStore((state) => state.setActiveEscId);
  const connectionState = useVescStore((state) => state.connectionState);

  const handleSelect = (escId: number) => {
    if (activeEscId === escId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveEscId(escId);
    if (onSelect) {
      onSelect(escId);
    }
  };

  if (polledEscIds.length === 0) {
    return null; // Hide if no ESCs configured
  }

  const ESC_COLORS = ['#6C63FF', '#00D4FF', '#FF6B6B', '#1DD1A1', '#FF9F43'];

  return (
    <View style={styles.container}>
      {polledEscIds.map((escId, index) => {
        const isActive = activeEscId === escId;
        const activeColor = ESC_COLORS[index % ESC_COLORS.length];
        const label = getEscLabel(escId, localCanId);

        return (
          <Pressable
            key={escId}
            onPress={() => handleSelect(escId)}
            style={[
              styles.pill,
              isActive && styles.activePill,
              isActive && { backgroundColor: activeColor },
            ]}
          >
            <Text
              style={[
                styles.pillText,
                isActive && styles.activePillText,
                connectionState !== 'connected' && isActive && styles.disabledActiveText,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#13131A',
    borderRadius: 20,
    padding: 3,
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    alignSelf: 'center',
    marginVertical: 10,
    gap: 4,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 90,
  },
  activePill: {
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  pillText: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    color: '#444466',
    letterSpacing: 0.8,
  },
  activePillText: {
    color: '#F0F0FF',
  },
  disabledActiveText: {
    color: '#444466',
  },
});
