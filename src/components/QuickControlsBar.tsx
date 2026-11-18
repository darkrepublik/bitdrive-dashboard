// QuickControlsBar.tsx
// Home Dashboard toolbar for quick drive mode changes (1, 2, 3, or Off) and Gear Limits configuration.
// Drive modes and gear limits operate in temporary RAM (COMM_SET_MCCONF_TEMP, store: false).
// EXCEPTION: the Traction Control button writes APPCONF, which the VESC persists to flash,
// so it asks for confirmation and verifies the result (see VescBLE.writeAppConf).

import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { useDashboardColor } from '../hooks/useDashboardColor';
import { TRANSLATIONS } from '../utils/translations';
import { GearLimitsModal } from './GearLimitsModal';

export const QuickControlsBar: React.FC = () => {
  const settings = useVescStore((state) => state.settings);
  const dc = useDashboardColor();
  const activeEscId = useVescStore((state) => state.activeEscId);
  const appConfigs = useVescStore((state) => state.appConfigs);
  const tractionControlEnabled = useVescStore((state) => state.tractionControlEnabled);
  const driveMode = useVescStore((state) => state.driveMode);
  const setDriveMode = useVescStore((state) => state.setDriveMode);
  const toggleTractionControl = useVescStore((state) => state.toggleTractionControl);
  const updateSettings = useVescStore((state) => state.updateSettings);

  const [gearModalVisible, setGearModalVisible] = useState(false);

  const lang = settings.language || 'en';
  const t = TRANSLATIONS[lang];
  const isLight = settings.theme === 'light';
  const isAmoled = settings.amoled_mode ?? false;

  const activeApp = appConfigs[activeEscId] || appConfigs[0];
  const tcEnabled = activeApp !== undefined ? activeApp.tc_enabled : tractionControlEnabled;

  // Theming colors
  const barBg = isAmoled ? dc('#000000') : isLight ? dc('#F5F5FA') : dc('#0D0D16');
  const barBorder = isAmoled ? dc('#1A1A22') : isLight ? dc('#E2E2EC') : dc('#1C1C28');
  const btnBg = isLight ? dc('#FFFFFF') : dc('#141424');
  const btnBorder = isLight ? dc('#DCDCE6') : dc('#222238');

  // Persisted to the VESC flash: the store only changes the button after verifying the result.
  const applyTractionControl = async () => {
    const ok = await toggleTractionControl('all');
    if (ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const reason = useVescStore.getState().tractionControlError;
      Alert.alert(
        t.tcFailedTitle,
        reason ? `${t.tcFailedMessage}\n\n${reason}` : t.tcFailedMessage,
      );
    }
  };

  const modes: Array<{ id: 1 | 2 | 3; label: string; color: string }> = [
    { id: 1, label: t.mode1, color: dc('#00E676') }, // 1 ECO
    { id: 2, label: t.mode2, color: dc('#00D2FF') }, // 2 STD
    { id: 3, label: t.mode3, color: dc('#FF5252') }, // 3 PRO
  ];

  return (
    <>
      <View style={[styles.container, { backgroundColor: barBg, borderColor: barBorder }]}>
        {/* Drive Modes 1, 2, 3 (Tapping active mode toggles it Off to 0) */}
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
                  if (driveMode === m.id) {
                    // Turn off mode -> 0 (no temporary limits applied)
                    setDriveMode(0, 'all');
                  } else {
                    setDriveMode(m.id, 'all');
                  }
                }}
              >
                <Text
                  style={[
                    styles.modeNumber,
                    { color: isActive ? dc('#000000') : isLight ? dc('#111122') : dc('#FFFFFF') },
                  ]}
                >
                  {m.id}
                </Text>
                <Text
                  style={[
                    styles.modeLabel,
                    { color: isActive ? dc('#000000') : isLight ? dc('#555566') : dc('#8888AA') },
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
              backgroundColor: tcEnabled ? dc('#00E676') : btnBg,
              borderColor: tcEnabled ? dc('#00E676') : btnBorder,
            },
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            if (settings.tc_confirm_skip) {
              applyTractionControl();
              return;
            }
            Alert.alert(t.tcConfirmTitle, t.tcConfirmMessage, [
              { text: t.tcConfirmCancel, style: 'cancel' },
              { text: t.tcConfirmApply, onPress: applyTractionControl },
              {
                text: t.tcConfirmApplyNoAsk,
                onPress: () => {
                  updateSettings({ tc_confirm_skip: true });
                  applyTractionControl();
                },
              },
            ]);
          }}
        >
          <MaterialCommunityIcons
            name="shield-car"
            size={15}
            color={tcEnabled ? dc('#000000') : isLight ? dc('#777788') : dc('#777799')}
          />
          <Text
            style={[
              styles.tcButtonText,
              { color: tcEnabled ? dc('#000000') : isLight ? dc('#333344') : dc('#8888AA') },
            ]}
          >
            {tcEnabled ? t.tcOn : t.tcOff}
          </Text>
        </Pressable>

        {/* Gear Limits Configuration Button */}
        <Pressable
          style={({ pressed }) => [
            styles.gearConfigButton,
            {
              backgroundColor: btnBg,
              borderColor: btnBorder,
            },
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setGearModalVisible(true);
          }}
        >
          <MaterialCommunityIcons name="tune-variant" size={15} color={dc('#00E676')} />
          <Text style={[styles.gearConfigButtonText, { color: dc('#00E676') }]}>
            {lang === 'es' ? 'LÍMITES' : 'LIMITS'}
          </Text>
        </Pressable>
      </View>

      {/* Gear Limits Configuration Modal */}
      <GearLimitsModal visible={gearModalVisible} onClose={() => setGearModalVisible(false)} />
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
    gap: 5,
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
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1.1,
  },
  tcButtonText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  gearConfigButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1.1,
  },
  gearConfigButtonText: {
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
