// VescTuningModal.tsx
// Modal for viewing and editing Motor Amps, Battery Amps, and Traction Control across Primary & Slave ESCs.

import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import { KM_TO_MI } from '../utils/constants';

interface VescTuningModalProps {
  visible: boolean;
  onClose: () => void;
}

export const VescTuningModal: React.FC<VescTuningModalProps> = ({ visible, onClose }) => {
  const settings = useVescStore((state) => state.settings);
  const activeEscId = useVescStore((state) => state.activeEscId);
  const polledEscIds = useVescStore((state) => state.polledEscIds);
  const connectionState = useVescStore((state) => state.connectionState);
  const isConfigLoading = useVescStore((state) => state.isConfigLoading);
  const mcConfigs = useVescStore((state) => state.mcConfigs);
  const appConfigs = useVescStore((state) => state.appConfigs);

  const fetchMcConfig = useVescStore((state) => state.fetchMcConfig);
  const applyMcConfig = useVescStore((state) => state.applyMcConfig);
  const fetchAppConfig = useVescStore((state) => state.fetchAppConfig);
  const setTractionControl = useVescStore((state) => state.setTractionControl);
  const scanCanDevices = useVescStore((state) => state.scanCanDevices);
  const addConfiguredEscId = useVescStore((state) => state.addConfiguredEscId);
  const removeConfiguredEscId = useVescStore((state) => state.removeConfiguredEscId);
  const driveModeProfiles = useVescStore((state) => state.driveModeProfiles);
  const updateDriveModeProfile = useVescStore((state) => state.updateDriveModeProfile);
  const setDriveMode = useVescStore((state) => state.setDriveMode);
  const currentDriveMode = useVescStore((state) => state.driveMode);

  const lang = settings.language || 'en';
  const t = TRANSLATIONS[lang];
  const isLight = settings.theme === 'light';
  const isAmoled = settings.amoled_mode ?? false;
  const isMph = settings.speed_unit === 'mph';
  const speedUnitLabel = isMph ? 'mph' : 'km/h';

  // Selected target ESC (0 = primary, or other CAN IDs)
  const [targetEscId, setTargetEscId] = useState<number>(activeEscId || 0);

  // Form input states
  const [motorMax, setMotorMax] = useState<string>('65');
  const [motorMin, setMotorMin] = useState<string>('-55');
  const [battMax, setBattMax] = useState<string>('50');
  const [battMin, setBattMin] = useState<string>('-30');
  const [tcEnabled, setTcEnabled] = useState<boolean>(true);
  const [applyToAllEscs, setApplyToAllEscs] = useState<boolean>(true);

  // Gear Mode Profile Tuning states
  const [selectedGearMode, setSelectedGearMode] = useState<1 | 2 | 3>(1);
  const [gearMotorScale, setGearMotorScale] = useState<string>('45');
  const [gearBrakeScale, setGearBrakeScale] = useState<string>('60');
  const [gearMaxWatt, setGearMaxWatt] = useState<string>('800');
  const [gearMaxSpeed, setGearMaxSpeed] = useState<string>('25');
  const [gearSaveSuccess, setGearSaveSuccess] = useState<boolean>(false);

  // CAN scanning and custom ID entry states
  const [isScanningCan, setIsScanningCan] = useState<boolean>(false);
  const [showAddCanDialog, setShowAddCanDialog] = useState<boolean>(false);
  const [customCanIdInput, setCustomCanIdInput] = useState<string>('');

  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);

  // Available ESCs to target (strictly only actual detected or configured ESCs, default [0])
  const availableEscIds = Array.from(new Set(polledEscIds.length > 0 ? polledEscIds : [0])).sort(
    (a, b) => a - b,
  );

  const handleScanCan = async () => {
    setIsScanningCan(true);
    setStatusMessage(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const detected = await scanCanDevices();
      const slaves = detected.filter((id) => id > 0);
      if (slaves.length > 0) {
        setStatusMessage({
          text: t.canScanSuccess.replace('{ids}', slaves.join(', ')),
          type: 'success',
        });
        setTargetEscId(slaves[0]);
      } else {
        setStatusMessage({
          text: t.canScanNone,
          type: 'error',
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.warn('[TUNING] scan CAN error:', e);
    } finally {
      setIsScanningCan(false);
    }
  };

  const handleAddCustomCanId = async () => {
    const idNum = parseInt(customCanIdInput.trim(), 10);
    if (!isNaN(idNum) && idNum >= 0 && idNum <= 254) {
      await addConfiguredEscId(idNum);
      setTargetEscId(idNum);
      setCustomCanIdInput('');
      setShowAddCanDialog(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Alert.alert(t.invalidSettings || 'Invalid ID', 'Please enter a valid CAN ID (0-254)');
    }
  };

  const handleReadConfig = useCallback(async () => {
    setStatusMessage(null);
    try {
      const [mc, app] = await Promise.all([
        fetchMcConfig(targetEscId),
        fetchAppConfig(targetEscId),
      ]);

      if (mc) {
        setMotorMax(mc.current_max.toFixed(1));
        setMotorMin(mc.current_min.toFixed(1));
        setBattMax(mc.in_current_max.toFixed(1));
        setBattMin(mc.in_current_min.toFixed(1));
      }
      if (app) {
        setTcEnabled(app.tc_enabled);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.error('[TUNING] Error reading config:', e);
      setStatusMessage({ text: t.vescConfigFailed, type: 'error' });
    }
  }, [fetchMcConfig, fetchAppConfig, targetEscId, t.vescConfigFailed]);

  // Load existing or cached config into form
  useEffect(() => {
    if (!visible) {
      setStatusMessage(null);
      return;
    }

    const currentMc = mcConfigs[targetEscId];
    if (currentMc) {
      setMotorMax(currentMc.current_max.toFixed(1));
      setMotorMin(currentMc.current_min.toFixed(1));
      setBattMax(currentMc.in_current_max.toFixed(1));
      setBattMin(currentMc.in_current_min.toFixed(1));
    }

    const currentApp = appConfigs[targetEscId];
    if (currentApp) {
      setTcEnabled(currentApp.tc_enabled);
    }

    // Proactively read from VESC if connected
    if (connectionState === 'connected') {
      handleReadConfig();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, targetEscId]);

  const handleApplyConfig = async () => {
    setStatusMessage(null);
    const mMax = parseFloat(motorMax);
    const mMin = parseFloat(motorMin);
    const bMax = parseFloat(battMax);
    const bMin = parseFloat(battMin);

    if (isNaN(mMax) || isNaN(mMin) || isNaN(bMax) || isNaN(bMin)) {
      Alert.alert(t.invalidSettings, t.invalidSettingsDesc);
      return;
    }

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const targets = applyToAllEscs ? availableEscIds : [targetEscId];
      let allOk = true;

      for (const escId of targets) {
        const mcOk = await applyMcConfig(escId, {
          current_max: mMax,
          current_min: mMin,
          in_current_max: bMax,
          in_current_min: bMin,
        });
        if (!mcOk) {
          allOk = false;
        }
      }

      // Only update Traction Control on Master ESC 0 if its state actually changed
      const currentTc = appConfigs[0]?.tc_enabled;
      if (currentTc !== undefined && tcEnabled !== currentTc) {
        const appOk = await setTractionControl(0, tcEnabled);
        if (!appOk) {
          allOk = false;
        }
      }

      if (allOk) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setStatusMessage({ text: t.vescConfigApplied, type: 'success' });
      } else {
        setStatusMessage({ text: t.vescConfigFailed, type: 'error' });
      }
    } catch (e) {
      console.error('[TUNING] Error applying config:', e);
      setStatusMessage({ text: t.vescConfigFailed, type: 'error' });
    }
  };

  // Sync gear mode profile inputs when selected gear or store changes
  useEffect(() => {
    const prof = driveModeProfiles[selectedGearMode];
    if (prof) {
      setGearMotorScale(Math.round(prof.current_scale).toString());
      setGearBrakeScale(Math.round(prof.brake_scale).toString());
      setGearMaxWatt(Math.round(prof.max_watt).toString());
      const speedVal = prof.max_speed
        ? isMph
          ? Math.round(prof.max_speed * KM_TO_MI)
          : Math.round(prof.max_speed)
        : 0;
      setGearMaxSpeed(speedVal.toString());
    }
  }, [selectedGearMode, driveModeProfiles, isMph]);

  const handleSaveGear = async () => {
    const mScale = parseFloat(gearMotorScale);
    const bScale = parseFloat(gearBrakeScale);
    const mWatts = parseFloat(gearMaxWatt);
    const mSpeedRaw = parseFloat(gearMaxSpeed);

    if (
      isNaN(mScale) ||
      isNaN(bScale) ||
      isNaN(mWatts) ||
      isNaN(mSpeedRaw) ||
      mScale <= 0 ||
      bScale <= 0 ||
      mWatts <= 0 ||
      mSpeedRaw < 0
    ) {
      Alert.alert(t.invalidSettings, t.invalidSettingsDesc);
      return;
    }

    const mSpeedKmh =
      isMph && mSpeedRaw > 0 ? Math.round(mSpeedRaw / KM_TO_MI) : Math.round(mSpeedRaw);

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await updateDriveModeProfile(selectedGearMode, {
        current_scale: Math.min(100, Math.max(5, mScale)),
        brake_scale: Math.min(100, Math.max(5, bScale)),
        max_watt: mWatts,
        max_speed: mSpeedKmh,
      });

      // If active gear is this mode, re-apply it live to all ESCs
      if (currentDriveMode === selectedGearMode) {
        await setDriveMode(selectedGearMode, 'all');
      }

      setGearSaveSuccess(true);
      setTimeout(() => setGearSaveSuccess(false), 2500);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.error('[TUNING] Error saving gear profile:', e);
    }
  };

  // Adjust numeric stepper helper
  const adjustValue = (
    setter: React.Dispatch<React.SetStateAction<string>>,
    currentStr: string,
    delta: number,
  ) => {
    Haptics.selectionAsync();
    const curr = parseFloat(currentStr) || 0;
    setter((curr + delta).toFixed(1));
  };

  // Theming
  const themeBg = isAmoled ? '#000000' : isLight ? '#FFFFFF' : '#0E0E18';
  const themeCardBg = isLight ? '#F5F5FA' : '#141424';
  const themeBorder = isLight ? '#E2E2EC' : '#222238';
  const themeText = isLight ? '#1A1A2E' : '#FFFFFF';
  const themeSub = isLight ? '#666680' : '#8888AA';

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View
          style={[styles.modalContainer, { backgroundColor: themeBg, borderColor: themeBorder }]}
        >
          {/* Header */}
          <View style={[styles.header, { borderColor: themeBorder }]}>
            <View style={styles.headerTitleRow}>
              <MaterialCommunityIcons name="tune" size={20} color="#6C63FF" />
              <Text style={[styles.headerTitle, { color: themeText }]}>{t.vescTuning}</Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }}
              style={styles.closeButton}
            >
              <MaterialCommunityIcons name="close" size={20} color={themeSub} />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
            {/* Target ESC Selector (Primary vs CAN Slaves) */}
            <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
              <View style={styles.targetEscHeaderRow}>
                <Text style={[styles.cardTitle, { color: themeSub }]}>{t.targetEsc}</Text>
                <View style={styles.canActionsRow}>
                  <Pressable
                    style={[
                      styles.canActionBtn,
                      {
                        borderColor: '#6C63FF',
                        backgroundColor: isScanningCan ? '#6C63FF33' : 'transparent',
                      },
                    ]}
                    onPress={handleScanCan}
                    disabled={isScanningCan}
                  >
                    {isScanningCan ? (
                      <ActivityIndicator
                        size="small"
                        color="#6C63FF"
                        style={{ transform: [{ scale: 0.7 }] }}
                      />
                    ) : (
                      <MaterialCommunityIcons name="radar" size={13} color="#6C63FF" />
                    )}
                    <Text style={[styles.canActionBtnText, { color: '#6C63FF' }]}>
                      {isScanningCan ? t.scanningCan : t.scanCan}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.canActionBtn,
                      { borderColor: '#00D4FF', backgroundColor: 'transparent' },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setShowAddCanDialog(!showAddCanDialog);
                    }}
                  >
                    <MaterialCommunityIcons name="plus" size={13} color="#00D4FF" />
                    <Text style={[styles.canActionBtnText, { color: '#00D4FF' }]}>
                      {t.addCanId}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Inline Add CAN ID Input */}
              {showAddCanDialog && (
                <View
                  style={[
                    styles.addCanRow,
                    { borderColor: themeBorder, backgroundColor: isLight ? '#EAEAF2' : '#1A1A2E' },
                  ]}
                >
                  <Text style={[styles.addCanLabel, { color: themeText }]}>CAN ID:</Text>
                  <TextInput
                    style={[
                      styles.addCanInput,
                      {
                        color: themeText,
                        borderColor: themeBorder,
                        backgroundColor: isLight ? '#FFFFFF' : '#12121E',
                      },
                    ]}
                    placeholder="e.g. 1"
                    placeholderTextColor={themeSub}
                    keyboardType="numeric"
                    value={customCanIdInput}
                    onChangeText={setCustomCanIdInput}
                  />
                  <Pressable
                    style={[styles.addCanConfirmBtn, { backgroundColor: '#6C63FF' }]}
                    onPress={handleAddCustomCanId}
                  >
                    <Text style={styles.addCanConfirmText}>ADD</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.addCanCancelBtn, { borderColor: themeBorder }]}
                    onPress={() => setShowAddCanDialog(false)}
                  >
                    <Text style={[styles.addCanCancelText, { color: themeSub }]}>✕</Text>
                  </Pressable>
                </View>
              )}

              {/* ESC Buttons List */}
              <View style={styles.escSelectorRow}>
                {availableEscIds.map((id) => (
                  <Pressable
                    key={`esc-btn-${id}`}
                    style={[
                      styles.escButton,
                      {
                        backgroundColor:
                          targetEscId === id ? '#6C63FF' : isLight ? '#FFFFFF' : '#1A1A2E',
                        borderColor: targetEscId === id ? '#6C63FF' : themeBorder,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTargetEscId(id);
                    }}
                  >
                    <MaterialCommunityIcons
                      name={id === 0 ? 'server' : 'link-variant'}
                      size={14}
                      color={targetEscId === id ? '#FFFFFF' : themeSub}
                    />
                    <Text
                      style={[
                        styles.escButtonText,
                        { color: targetEscId === id ? '#FFFFFF' : themeText },
                      ]}
                    >
                      {id === 0 ? t.localEsc : t.slaveEsc.replace('{id}', id.toString())}
                    </Text>
                    {id > 0 && availableEscIds.length > 2 && (
                      <Pressable
                        hitSlop={6}
                        onPress={() => {
                          removeConfiguredEscId(id);
                          if (targetEscId === id) setTargetEscId(0);
                        }}
                        style={{ marginLeft: 4 }}
                      >
                        <MaterialCommunityIcons
                          name="close-circle"
                          size={13}
                          color={targetEscId === id ? '#FFAAAA' : themeSub}
                        />
                      </Pressable>
                    )}
                  </Pressable>
                ))}
              </View>

              {/* Apply to All ESCs toggle */}
              {availableEscIds.length > 1 && (
                <Pressable
                  style={styles.applyAllRow}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setApplyToAllEscs(!applyToAllEscs);
                  }}
                >
                  <MaterialCommunityIcons
                    name={applyToAllEscs ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={18}
                    color={applyToAllEscs ? '#00E676' : themeSub}
                  />
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <Text
                      style={[
                        styles.applyAllText,
                        { color: applyToAllEscs ? themeText : themeSub },
                      ]}
                    >
                      {t.applyToAllControllers} ({availableEscIds.length} ESCs)
                    </Text>
                    <Text style={[styles.applyAllSubtext, { color: themeSub }]}>
                      {t.applyToAllControllersDesc}
                    </Text>
                  </View>
                </Pressable>
              )}
            </View>

            {/* Traction Control Toggle */}
            <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
              <View style={styles.cardHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, { color: themeText }]}>{t.tractionControl}</Text>
                  <Text style={[styles.cardDesc, { color: themeSub }]}>
                    {tcEnabled ? t.tcEnabled : t.tcDisabled}
                  </Text>
                </View>
                <Pressable
                  style={[
                    styles.tcToggleButton,
                    {
                      backgroundColor: tcEnabled ? '#00E676' : isLight ? '#E0E0E8' : '#2A2A3E',
                    },
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setTcEnabled(!tcEnabled);
                  }}
                >
                  <MaterialCommunityIcons
                    name="shield-car"
                    size={16}
                    color={tcEnabled ? '#000000' : '#888899'}
                  />
                  <Text
                    style={[
                      styles.tcToggleText,
                      { color: tcEnabled ? '#000000' : isLight ? '#333344' : '#FFFFFF' },
                    ]}
                  >
                    {tcEnabled ? t.tcOn : t.tcOff}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Gear Limits & Specs Tuning */}
            <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialCommunityIcons name="speedometer" size={16} color="#00E676" />
                <Text style={[styles.sectionHeading, { color: '#00E676' }]}>{t.gearSettings}</Text>
              </View>

              {/* Gear Tabs (ECO, STD, PRO) */}
              <View style={styles.gearTabsRow}>
                {([1, 2, 3] as const).map((gear) => {
                  const isSelected = selectedGearMode === gear;
                  const gearColor = gear === 1 ? '#00E676' : gear === 2 ? '#00D2FF' : '#FF5252';
                  const gearLabel = gear === 1 ? t.mode1 : gear === 2 ? t.mode2 : t.mode3;
                  return (
                    <Pressable
                      key={`gear-tab-${gear}`}
                      style={[
                        styles.gearTabBtn,
                        {
                          backgroundColor: isSelected ? gearColor : isLight ? '#FFFFFF' : '#1A1A2E',
                          borderColor: isSelected ? gearColor : themeBorder,
                        },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedGearMode(gear);
                      }}
                    >
                      <Text
                        style={[
                          styles.gearTabBtnText,
                          { color: isSelected ? '#000000' : themeText },
                        ]}
                      >
                        {gear} • {gearLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Gear Description */}
              <View
                style={[
                  styles.gearDescBox,
                  {
                    backgroundColor: isLight ? '#EAEAF2' : '#12121E',
                    borderColor: themeBorder,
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

              {/* Motor Current Limit (%) */}
              <View style={styles.fieldRow}>
                <View style={styles.fieldLabelCol}>
                  <Text style={[styles.fieldLabel, { color: themeText }]}>{t.gearPowerScale}</Text>
                  <Text style={[styles.fieldDesc, { color: themeSub }]}>
                    {`${gearMotorScale}%`}
                  </Text>
                </View>
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setGearMotorScale, gearMotorScale, -5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-5</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { color: themeText, borderColor: themeBorder, backgroundColor: themeBg },
                    ]}
                    value={gearMotorScale}
                    onChangeText={setGearMotorScale}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setGearMotorScale, gearMotorScale, 5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+5</Text>
                  </Pressable>
                </View>
              </View>

              {/* Brake Current Limit (%) */}
              <View
                style={[
                  styles.fieldRow,
                  { borderTopWidth: 1, borderColor: themeBorder, paddingTop: 10 },
                ]}
              >
                <View style={styles.fieldLabelCol}>
                  <Text style={[styles.fieldLabel, { color: themeText }]}>{t.gearBrakeScale}</Text>
                  <Text style={[styles.fieldDesc, { color: themeSub }]}>
                    {`${gearBrakeScale}%`}
                  </Text>
                </View>
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setGearBrakeScale, gearBrakeScale, -5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-5</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { color: themeText, borderColor: themeBorder, backgroundColor: themeBg },
                    ]}
                    value={gearBrakeScale}
                    onChangeText={setGearBrakeScale}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setGearBrakeScale, gearBrakeScale, 5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+5</Text>
                  </Pressable>
                </View>
              </View>

              {/* Max Wattage (W) */}
              <View
                style={[
                  styles.fieldRow,
                  { borderTopWidth: 1, borderColor: themeBorder, paddingTop: 10 },
                ]}
              >
                <View style={styles.fieldLabelCol}>
                  <Text style={[styles.fieldLabel, { color: themeText }]}>{t.gearMaxWatt}</Text>
                  <Text style={[styles.fieldDesc, { color: themeSub }]}>{`${gearMaxWatt} W`}</Text>
                </View>
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setGearMaxWatt, gearMaxWatt, -100)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-100</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      {
                        width: 76,
                        color: themeText,
                        borderColor: themeBorder,
                        backgroundColor: themeBg,
                      },
                    ]}
                    value={gearMaxWatt}
                    onChangeText={setGearMaxWatt}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setGearMaxWatt, gearMaxWatt, 100)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+100</Text>
                  </Pressable>
                </View>
              </View>

              {/* Top Speed Limit */}
              <View
                style={[
                  styles.fieldRow,
                  { borderTopWidth: 1, borderColor: themeBorder, paddingTop: 10 },
                ]}
              >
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
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      const curr = parseFloat(gearMaxSpeed) || 0;
                      const next = Math.max(0, curr - 5);
                      setGearMaxSpeed(next.toString());
                    }}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-5</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      {
                        width: 76,
                        color: themeText,
                        borderColor: themeBorder,
                        backgroundColor: themeBg,
                      },
                    ]}
                    value={gearMaxSpeed}
                    onChangeText={setGearMaxSpeed}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      const curr = parseFloat(gearMaxSpeed) || 0;
                      const next = curr + 5;
                      setGearMaxSpeed(next.toString());
                    }}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+5</Text>
                  </Pressable>
                </View>
              </View>

              {/* Save Gear Limits Button */}
              <Pressable
                style={[
                  styles.gearSaveBtn,
                  { backgroundColor: gearSaveSuccess ? '#00E676' : '#6C63FF' },
                ]}
                onPress={handleSaveGear}
              >
                <MaterialCommunityIcons
                  name={gearSaveSuccess ? 'check-bold' : 'content-save-outline'}
                  size={16}
                  color={gearSaveSuccess ? '#000000' : '#FFFFFF'}
                />
                <Text
                  style={[
                    styles.gearSaveBtnText,
                    { color: gearSaveSuccess ? '#000000' : '#FFFFFF' },
                  ]}
                >
                  {gearSaveSuccess ? t.gearSaved : t.saveGear}
                </Text>
              </Pressable>
            </View>

            {/* Motor Amps Section */}
            <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialCommunityIcons name="engine" size={16} color="#FF9100" />
                <Text style={[styles.sectionHeading, { color: '#FF9100' }]}>{t.motorAmps}</Text>
              </View>

              {/* Motor Current Max */}
              <View style={styles.fieldRow}>
                <View style={styles.fieldLabelCol}>
                  <Text style={[styles.fieldLabel, { color: themeText }]}>{t.motorCurrentMax}</Text>
                  <Text style={[styles.fieldDesc, { color: themeSub }]}>
                    {t.motorCurrentMaxDesc}
                  </Text>
                </View>
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setMotorMax, motorMax, -5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-5</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { color: themeText, borderColor: themeBorder, backgroundColor: themeBg },
                    ]}
                    value={motorMax}
                    onChangeText={setMotorMax}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setMotorMax, motorMax, 5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+5</Text>
                  </Pressable>
                </View>
              </View>

              {/* Motor Current Min (Regen) */}
              <View
                style={[
                  styles.fieldRow,
                  { borderTopWidth: 1, borderColor: themeBorder, paddingTop: 12 },
                ]}
              >
                <View style={styles.fieldLabelCol}>
                  <Text style={[styles.fieldLabel, { color: themeText }]}>{t.motorCurrentMin}</Text>
                  <Text style={[styles.fieldDesc, { color: themeSub }]}>
                    {t.motorCurrentMinDesc}
                  </Text>
                </View>
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setMotorMin, motorMin, -5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-5</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { color: themeText, borderColor: themeBorder, backgroundColor: themeBg },
                    ]}
                    value={motorMin}
                    onChangeText={setMotorMin}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setMotorMin, motorMin, 5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+5</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Battery Amps Section */}
            <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
              <View style={styles.sectionTitleRow}>
                <MaterialCommunityIcons name="battery-charging-high" size={16} color="#00D2FF" />
                <Text style={[styles.sectionHeading, { color: '#00D2FF' }]}>{t.batteryAmps}</Text>
              </View>

              {/* Battery Current Max */}
              <View style={styles.fieldRow}>
                <View style={styles.fieldLabelCol}>
                  <Text style={[styles.fieldLabel, { color: themeText }]}>
                    {t.batteryCurrentMax}
                  </Text>
                  <Text style={[styles.fieldDesc, { color: themeSub }]}>
                    {t.batteryCurrentMaxDesc}
                  </Text>
                </View>
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setBattMax, battMax, -5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-5</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { color: themeText, borderColor: themeBorder, backgroundColor: themeBg },
                    ]}
                    value={battMax}
                    onChangeText={setBattMax}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setBattMax, battMax, 5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+5</Text>
                  </Pressable>
                </View>
              </View>

              {/* Battery Current Min (Regen) */}
              <View
                style={[
                  styles.fieldRow,
                  { borderTopWidth: 1, borderColor: themeBorder, paddingTop: 12 },
                ]}
              >
                <View style={styles.fieldLabelCol}>
                  <Text style={[styles.fieldLabel, { color: themeText }]}>
                    {t.batteryCurrentMin}
                  </Text>
                  <Text style={[styles.fieldDesc, { color: themeSub }]}>
                    {t.batteryCurrentMinDesc}
                  </Text>
                </View>
                <View style={styles.stepperContainer}>
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setBattMin, battMin, -5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>-5</Text>
                  </Pressable>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { color: themeText, borderColor: themeBorder, backgroundColor: themeBg },
                    ]}
                    value={battMin}
                    onChangeText={setBattMin}
                    keyboardType="numeric"
                  />
                  <Pressable
                    style={[styles.stepBtn, { borderColor: themeBorder }]}
                    onPress={() => adjustValue(setBattMin, battMin, 5)}
                  >
                    <Text style={[styles.stepBtnText, { color: themeText }]}>+5</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Status Feedback Banner */}
            {statusMessage && (
              <View
                style={[
                  styles.statusBanner,
                  {
                    backgroundColor: statusMessage.type === 'success' ? '#003311' : '#330011',
                    borderColor: statusMessage.type === 'success' ? '#00E676' : '#FF3D5A',
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={statusMessage.type === 'success' ? 'check-circle' : 'alert-circle'}
                  size={16}
                  color={statusMessage.type === 'success' ? '#00E676' : '#FF3D5A'}
                />
                <Text
                  style={[
                    styles.statusBannerText,
                    { color: statusMessage.type === 'success' ? '#00E676' : '#FF3D5A' },
                  ]}
                >
                  {statusMessage.text}
                </Text>
              </View>
            )}

            {/* RAM Temporary Safe Indicator Notice */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                marginTop: 2,
                marginBottom: 8,
                paddingHorizontal: 6,
              }}
            >
              <MaterialCommunityIcons name="shield-check" size={14} color="#00E676" />
              <Text style={{ fontSize: 11, color: themeSub, flex: 1 }}>
                {lang === 'es'
                  ? 'Ajustes aplicados temporalmente en RAM (seguro, sin re-escritura ni reseteo de Flash).'
                  : 'Limits applied temporarily in RAM (safe, no Flash rewriting or reset risk).'}
              </Text>
            </View>

            {/* Action Buttons: Read & Apply */}
            <View style={styles.actionButtonsRow}>
              <Pressable
                style={[styles.actionBtn, styles.readBtn, { borderColor: '#6C63FF' }]}
                disabled={isConfigLoading}
                onPress={handleReadConfig}
              >
                {isConfigLoading ? (
                  <ActivityIndicator size="small" color="#6C63FF" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="download" size={16} color="#6C63FF" />
                    <Text style={[styles.actionBtnText, { color: '#6C63FF' }]}>
                      {t.readFromVesc}
                    </Text>
                  </>
                )}
              </Pressable>

              <Pressable
                style={[styles.actionBtn, styles.applyBtn]}
                disabled={isConfigLoading}
                onPress={handleApplyConfig}
              >
                {isConfigLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="check-bold" size={16} color="#FFFFFF" />
                    <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>
                      {t.applyToVesc}
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  closeButton: {
    padding: 6,
  },
  scrollArea: {
    paddingHorizontal: 16,
  },
  scrollContent: {
    paddingVertical: 16,
    gap: 14,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  cardTitle: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  cardDesc: {
    fontFamily: 'Inter',
    fontSize: 11,
    marginTop: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  targetEscHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  canActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  canActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  canActionBtnText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  addCanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  addCanLabel: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
  },
  addCanInput: {
    flex: 1,
    height: 32,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    fontFamily: 'JetBrains Mono',
    fontSize: 12,
  },
  addCanConfirmBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  addCanConfirmText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  addCanCancelBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  addCanCancelText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '700',
  },
  applyAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: '#222238',
  },
  applyAllText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
  },
  applyAllSubtext: {
    fontFamily: 'Inter',
    fontSize: 10,
    marginTop: 2,
    lineHeight: 13,
  },
  gearTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  gearTabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
  },
  gearTabBtnText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  gearDescBox: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginVertical: 4,
  },
  gearDescText: {
    fontFamily: 'Inter',
    fontSize: 11,
    lineHeight: 15,
  },
  gearSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  gearSaveBtnText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  escSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  escButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  escButtonText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
  },
  tcToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  tcToggleText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '800',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeading: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  fieldLabelCol: {
    flex: 1,
  },
  fieldLabel: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '700',
  },
  fieldDesc: {
    fontFamily: 'Inter',
    fontSize: 10,
    marginTop: 2,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 11,
    fontWeight: '700',
  },
  inputBox: {
    width: 60,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    textAlign: 'center',
    fontFamily: 'JetBrains Mono',
    fontSize: 13,
    fontWeight: '700',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBannerText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },
  readBtn: {
    borderWidth: 1.5,
    backgroundColor: 'transparent',
  },
  applyBtn: {
    backgroundColor: '#6C63FF',
  },
  actionBtnText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
