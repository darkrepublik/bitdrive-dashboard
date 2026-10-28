// QuickControlsBar.tsx
// Home Dashboard toolbar for quick drive mode changes (1, 2, 3), traction control toggle, and VESC tuning.

import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import { VescTuningModal } from './VescTuningModal';

export const QuickControlsBar: React.FC = () => {
  const settings = useVescStore((state) => state.settings);
  const activeEscId = useVescStore((state) => state.activeEscId);
  const appConfigs = useVescStore((state) => state.appConfigs);
  const tractionControlEnabled = useVescStore((state) => state.tractionControlEnabled);
  const driveMode = useVescStore((state) => state.driveMode || 3);
  const setDriveMode = useVescStore((state) => state.setDriveMode);
  const toggleTractionControl = useVescStore((state) => state.toggleTractionControl);

  const [tuningModalVisible, setTuningModalVisible] = useState(false);

  const lang = settings.language || 'en';
  const t = TRANSLATIONS[lang];
  const isLight = settings.theme === 'light';
  const isAmoled = settings.amoled_mode ?? false;

  const activeApp = appConfigs[activeEscId] || appConfigs[0];
  const tcEnabled = activeApp !== undefined ? activeApp.tc_enabled : tractionControlEnabled;

  // Theming colors
  const barBg = isAmoled ? '#000000' : isLight ? '#F5F5FA' : '#0D0D16';
  const barBorder = isAmoled ? '#1A1A22' : isLight ? '#E2E2EC' : '#1C1C28';
  const btnBg = isLight ? '#FFFFFF' : '#141424';
  const btnBorder = isLight ? '#DCDCE6' : '#222238';

  const modes: Array<{ id: 1 | 2 | 3; label: string; color: string }> = [
    { id: 1, label: t.mode1, color: '#00D2FF' }, // 1 ECO
    { id: 2, label: t.mode2, color: '#FFB300' }, // 2 STD
    { id: 3, label: t.mode3, color: '#FF3D5A' }, // 3 PRO
  ];

  return (
    <>
      <View style={[styles.container, { backgroundColor: barBg, borderColor: barBorder }]}>
        {/* Drive Modes 1, 2, 3 */}
        <View style={styles.modesContainer}>
          {modes.map((m) => {
            const isActive = driveMode === m.id;
            return (
              <Pressable
                key={`mode-btn-${m.id}`}
                style={({ pressed }) => [
                  styles.modeButton,
                  {
                    backgroundColor: isActive ? m.color : btnBg,
                    borderColor: isActive ? m.color : btnBorder,
                  },
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                  setDriveMode(m.id, 'all');
                }}
              >
                <Text
                  style={[
                    styles.modeNumber,
                    { color: isActive ? '#000000' : isLight ? '#111122' : '#FFFFFF' },
                  ]}
                >
                  {m.id}
                </Text>
                <Text
                  style={[
                    styles.modeLabel,
                    { color: isActive ? '#000000' : isLight ? '#555566' : '#8888AA' },
                  ]}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Separator line */}
        <View style={[styles.separator, { backgroundColor: barBorder }]} />

        {/* Traction Control Toggle Button */}
        <Pressable
          style={({ pressed }) => [
            styles.tcButton,
            {
              backgroundColor: tcEnabled ? '#00E676' : btnBg,
              borderColor: tcEnabled ? '#00E676' : btnBorder,
            },
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            toggleTractionControl('all');
          }}
        >
          <MaterialCommunityIcons
            name="shield-car"
            size={16}
            color={tcEnabled ? '#000000' : isLight ? '#777788' : '#777799'}
          />
          <Text
            style={[
              styles.tcButtonText,
              { color: tcEnabled ? '#000000' : isLight ? '#333344' : '#8888AA' },
            ]}
          >
            {tcEnabled ? t.tcOn : t.tcOff}
          </Text>
        </Pressable>

        {/* VESC Tuning & Current Limits Modal Button */}
        <Pressable
          style={({ pressed }) => [
            styles.tuningButton,
            {
              backgroundColor: btnBg,
              borderColor: btnBorder,
            },
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setTuningModalVisible(true);
          }}
        >
          <MaterialCommunityIcons name="lightning-bolt" size={16} color="#6C63FF" />
          <Text style={[styles.tuningButtonText, { color: '#6C63FF' }]}>{t.vescTuning}</Text>
        </Pressable>
      </View>

      {/* VESC Full Tuning & Current Limits Modal */}
      <VescTuningModal visible={tuningModalVisible} onClose={() => setTuningModalVisible(false)} />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 14,
    marginHorizontal: 12,
    marginBottom: 10,
    marginTop: 4,
    gap: 8,
  },
  modesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 3,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  modeNumber: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 13,
    fontWeight: '900',
  },
  modeLabel: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  separator: {
    width: 1,
    height: 24,
  },
  tcButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    flex: 2,
  },
  tcButtonText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tuningButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    flex: 2,
  },
  tuningButtonText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  buttonPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
});
