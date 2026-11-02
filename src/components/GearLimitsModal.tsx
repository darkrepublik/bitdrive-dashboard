// GearLimitsModal.tsx
// Dedicated modal for configuring temporary drive mode (gear 1, 2, 3) limits.
// Limits are applied strictly in volatile RAM (COMM_SET_MCCONF_TEMP, store: false)
// so turning off the vehicle or restarting leaves VESC internal flash memory untouched.

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import { kmhToSpeed, speedToKmh } from '../utils/speedCalculator';

interface GearLimitsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const GearLimitsModal: React.FC<GearLimitsModalProps> = ({ visible, onClose }) => {
  const settings = useVescStore((state) => state.settings);
  const driveMode = useVescStore((state) => state.driveMode);
  const driveModeProfiles = useVescStore((state) => state.driveModeProfiles);
  const updateDriveModeProfile = useVescStore((state) => state.updateDriveModeProfile);

  const lang = settings.language || 'en';
  const t = TRANSLATIONS[lang];
  const isLight = settings.theme === 'light';
  const isAmoled = settings.amoled_mode ?? false;

  const [selectedGearMode, setSelectedGearMode] = useState<1 | 2 | 3>(
    driveMode && driveMode >= 1 && driveMode <= 3 ? driveMode : 1,
  );

  const [gearMotorScale, setGearMotorScale] = useState<string>('45');
  const [gearBrakeScale, setGearBrakeScale] = useState<string>('60');
  const [gearMaxWatt, setGearMaxWatt] = useState<string>('800');
  const [gearMaxSpeed, setGearMaxSpeed] = useState<string>('25');
  const [gearSaveSuccess, setGearSaveSuccess] = useState<boolean>(false);

  const themeBg = isAmoled ? '#000000' : isLight ? '#FFFFFF' : '#0B0B14';
  const themeCardBg = isAmoled ? '#08080C' : isLight ? '#F2F2F7' : '#121220';
  const themeText = isLight ? '#111122' : '#FFFFFF';
  const themeSub = isLight ? '#666677' : '#8888AA';
  const themeBorder = isAmoled ? '#1A1A26' : isLight ? '#E5E5EA' : '#202034';
  const themeInputBg = isLight ? '#FFFFFF' : '#1A1A2E';

  const speedUnitLabel = settings.speed_unit === 'mph' ? 'mph' : 'km/h';

  // Sync inputs when selected gear or profiles change
  useEffect(() => {
    const prof = driveModeProfiles[selectedGearMode];
    if (prof) {
      setGearMotorScale(prof.current_scale.toString());
      setGearBrakeScale(prof.brake_scale.toString());
      setGearMaxWatt(prof.max_watt.toString());

      const rawKmh = prof.max_speed ?? 0;
      if (rawKmh === 0) {
        setGearMaxSpeed('0');
      } else if (settings.speed_unit === 'mph') {
        const mphVal = kmhToSpeed(rawKmh, settings);
        setGearMaxSpeed(Math.round(mphVal).toString());
      } else {
        setGearMaxSpeed(Math.round(rawKmh).toString());
      }
    }
  }, [selectedGearMode, driveModeProfiles, settings.speed_unit]);

  const adjustValue = (
    setter: React.Dispatch<React.SetStateAction<string>>,
    current: string,
    delta: number,
    minVal = 0,
    maxVal = 100000,
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const parsed = parseFloat(current) || 0;
    const next = Math.max(minVal, Math.min(maxVal, parsed + delta));
    setter(next.toString());
  };

  const handleSaveGear = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const mScale = parseFloat(gearMotorScale);
    const bScale = parseFloat(gearBrakeScale);
    const mWatts = parseFloat(gearMaxWatt);
    const mSpeedRaw = parseFloat(gearMaxSpeed);

    let finalKmh = mSpeedRaw;
    if (mSpeedRaw > 0 && settings.speed_unit === 'mph') {
      finalKmh = Math.round(speedToKmh(mSpeedRaw, settings));
    }

    try {
      await updateDriveModeProfile(selectedGearMode, {
        current_scale: isNaN(mScale) ? 100 : Math.max(5, Math.min(100, mScale)),
        brake_scale: isNaN(bScale) ? 100 : Math.max(5, Math.min(100, bScale)),
        max_watt: isNaN(mWatts) ? 1500000 : Math.max(100, mWatts),
        max_speed: isNaN(finalKmh) ? 0 : Math.max(0, finalKmh),
      });

      setGearSaveSuccess(true);
      setTimeout(() => setGearSaveSuccess(false), 2500);
    } catch (e) {
      console.error('[GEAR MODAL] Error saving gear profile:', e);
    }
  };

  const gearColor =
    selectedGearMode === 1 ? '#00E676' : selectedGearMode === 2 ? '#00D2FF' : '#FF5252';

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: themeBg }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: themeBorder }]}>
          <View style={styles.headerTitleRow}>
            <MaterialCommunityIcons name="car-shift-pattern" size={24} color="#00E676" />
            <Text style={[styles.headerTitle, { color: themeText }]}>{t.gearSettings}</Text>
          </View>
          <Pressable
            style={[styles.closeBtn, { backgroundColor: isLight ? '#E5E5EA' : '#1C1C28' }]}
            onPress={onClose}
          >
            <MaterialCommunityIcons name="close" size={20} color={themeText} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Safe RAM Banner */}
          <View style={[styles.banner, { backgroundColor: isLight ? '#E8F5E9' : '#0F291E', borderColor: '#00E676' }]}>
            <MaterialCommunityIcons name="shield-check" size={20} color="#00E676" />
            <Text style={[styles.bannerText, { color: isLight ? '#1B5E20' : '#A7F3D0' }]}>
              Ajustes temporales 100% seguros en memoria RAM. Al apagar el vehículo o reiniciar, la VESC recupera sus valores originales sin alterar la memoria flash interna.
            </Text>
          </View>

          {/* Gear Tabs 1, 2, 3 */}
          <View style={styles.gearTabsRow}>
            {([1, 2, 3] as const).map((gear) => {
              const isSelected = selectedGearMode === gear;
              const col = gear === 1 ? '#00E676' : gear === 2 ? '#00D2FF' : '#FF5252';
              const label = gear === 1 ? t.mode1 : gear === 2 ? t.mode2 : t.mode3;
              return (
                <Pressable
                  key={`gear-tab-${gear}`}
                  style={[
                    styles.gearTabBtn,
                    {
                      backgroundColor: isSelected ? col : isLight ? '#FFFFFF' : '#1A1A2E',
                      borderColor: isSelected ? col : themeBorder,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedGearMode(gear);
                  }}
                >
                  <Text
                    style={[
                      styles.gearTabBtnText,
                      { color: isSelected ? '#000000' : themeText },
                    ]}
                  >
                    {gear} • {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Mode Description */}
          <View
            style={[
              styles.gearDescBox,
              {
                backgroundColor: themeCardBg,
                borderColor: themeBorder,
                borderLeftColor: gearColor,
              },
            ]}
          >
            <Text style={[styles.gearDescText, { color: themeSub }]}>
              {selectedGearMode === 1
                ? t.gearEcoDesc
                : selectedGearMode === 2
                  ? t.gearStdDesc
                  : t.gearProDesc}
            </Text>
          </View>

          {/* Form Fields Card */}
          <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
            {/* Motor Current Scale % */}
            <View style={styles.fieldRow}>
              <View style={styles.fieldLabelCol}>
                <Text style={[styles.fieldLabel, { color: themeText }]}>{t.gearPowerScale}</Text>
                <Text style={[styles.fieldDesc, { color: gearColor }]}>
                  {`${gearMotorScale}% de aceleración`}
                </Text>
              </View>
              <View style={styles.stepperRow}>
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => adjustValue(setGearMotorScale, gearMotorScale, -5, 5, 100)}
                >
                  <MaterialCommunityIcons name="minus" size={18} color={themeText} />
                </Pressable>
                <TextInput
                  style={[styles.stepperInput, { backgroundColor: themeInputBg, color: themeText, borderColor: themeBorder }]}
                  keyboardType="numeric"
                  value={gearMotorScale}
                  onChangeText={setGearMotorScale}
                />
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => adjustValue(setGearMotorScale, gearMotorScale, 5, 5, 100)}
                >
                  <MaterialCommunityIcons name="plus" size={18} color={themeText} />
                </Pressable>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: themeBorder }]} />

            {/* Brake Current Scale % */}
            <View style={styles.fieldRow}>
              <View style={styles.fieldLabelCol}>
                <Text style={[styles.fieldLabel, { color: themeText }]}>{t.gearBrakeScale}</Text>
                <Text style={[styles.fieldDesc, { color: '#00D2FF' }]}>
                  {`${gearBrakeScale}% de fuerza de freno`}
                </Text>
              </View>
              <View style={styles.stepperRow}>
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => adjustValue(setGearBrakeScale, gearBrakeScale, -5, 5, 100)}
                >
                  <MaterialCommunityIcons name="minus" size={18} color={themeText} />
                </Pressable>
                <TextInput
                  style={[styles.stepperInput, { backgroundColor: themeInputBg, color: themeText, borderColor: themeBorder }]}
                  keyboardType="numeric"
                  value={gearBrakeScale}
                  onChangeText={setGearBrakeScale}
                />
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => adjustValue(setGearBrakeScale, gearBrakeScale, 5, 5, 100)}
                >
                  <MaterialCommunityIcons name="plus" size={18} color={themeText} />
                </Pressable>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: themeBorder }]} />

            {/* Speed Limit (km/h or mph) */}
            <View style={styles.fieldRow}>
              <View style={styles.fieldLabelCol}>
                <Text style={[styles.fieldLabel, { color: themeText }]}>
                  {`${t.gearMaxSpeed} (${speedUnitLabel.toUpperCase()})`}
                </Text>
                <Text style={[styles.fieldDesc, { color: themeSub }]}>
                  {parseFloat(gearMaxSpeed) === 0 || gearMaxSpeed === '0'
                    ? t.gearUnlimitedSpeed
                    : `${gearMaxSpeed} ${speedUnitLabel}`}
                </Text>
              </View>
              <View style={styles.stepperRow}>
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => {
                    const curr = parseFloat(gearMaxSpeed) || 0;
                    if (curr <= 5) {
                      setGearMaxSpeed('0');
                    } else {
                      adjustValue(setGearMaxSpeed, gearMaxSpeed, -5, 0, 150);
                    }
                  }}
                >
                  <MaterialCommunityIcons name="minus" size={18} color={themeText} />
                </Pressable>
                <TextInput
                  style={[styles.stepperInput, { backgroundColor: themeInputBg, color: themeText, borderColor: themeBorder }]}
                  keyboardType="numeric"
                  value={gearMaxSpeed}
                  onChangeText={setGearMaxSpeed}
                />
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => {
                    const curr = parseFloat(gearMaxSpeed) || 0;
                    if (curr === 0) {
                      setGearMaxSpeed('15');
                    } else {
                      adjustValue(setGearMaxSpeed, gearMaxSpeed, 5, 0, 150);
                    }
                  }}
                >
                  <MaterialCommunityIcons name="plus" size={18} color={themeText} />
                </Pressable>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: themeBorder }]} />

            {/* Max Wattage (W) */}
            <View style={styles.fieldRow}>
              <View style={styles.fieldLabelCol}>
                <Text style={[styles.fieldLabel, { color: themeText }]}>{t.gearMaxWatt}</Text>
                <Text style={[styles.fieldDesc, { color: themeSub }]}>
                  {parseFloat(gearMaxWatt) >= 100000 ? 'Ilimitado' : `${gearMaxWatt} W`}
                </Text>
              </View>
              <View style={styles.stepperRow}>
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => adjustValue(setGearMaxWatt, gearMaxWatt, -100, 100, 10000)}
                >
                  <MaterialCommunityIcons name="minus" size={18} color={themeText} />
                </Pressable>
                <TextInput
                  style={[styles.stepperInput, { backgroundColor: themeInputBg, color: themeText, borderColor: themeBorder }]}
                  keyboardType="numeric"
                  value={gearMaxWatt}
                  onChangeText={setGearMaxWatt}
                />
                <Pressable
                  style={[styles.stepBtn, { backgroundColor: themeInputBg, borderColor: themeBorder }]}
                  onPress={() => adjustValue(setGearMaxWatt, gearMaxWatt, 100, 100, 10000)}
                >
                  <MaterialCommunityIcons name="plus" size={18} color={themeText} />
                </Pressable>
              </View>
            </View>
          </View>

          {/* Save Button */}
          <Pressable
            style={[
              styles.saveBtn,
              { backgroundColor: gearSaveSuccess ? '#00E676' : gearColor },
            ]}
            onPress={handleSaveGear}
          >
            <MaterialCommunityIcons
              name={gearSaveSuccess ? 'check-bold' : 'content-save-outline'}
              size={18}
              color="#000000"
            />
            <Text style={styles.saveBtnText}>
              {gearSaveSuccess ? t.gearSaved : `${t.saveGear} ${selectedGearMode}`}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  closeBtn: {
    padding: 8,
    borderRadius: 8,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  gearTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  gearTabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearTabBtnText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  gearDescBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  gearDescText: {
    fontSize: 12,
    lineHeight: 18,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  fieldLabelCol: {
    flex: 1,
    marginRight: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  fieldDesc: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    width: 60,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    padding: 0,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 6,
  },
  saveBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
