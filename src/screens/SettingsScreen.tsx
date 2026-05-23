// SettingsScreen.tsx
// Premium Settings cockpit for calibrating speedometer calculations (motor poles, gear ratio, wheel diameter) and safety alerts.

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore, VescSettings } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import appJson from '../../app.json';

export const SettingsScreen = () => {
  const settings = useVescStore((state) => state.settings);
  const updateSettings = useVescStore((state) => state.updateSettings);
  const resetSession = useVescStore((state) => state.resetSession);
  const connectionState = useVescStore((state) => state.connectionState);

  // Local Form State
  const [motorPoles, setMotorPoles] = useState(settings.motor_poles.toString());
  const [gearRatio, setGearRatio] = useState(settings.gear_ratio.toString());
  const [wheelDiameter, setWheelDiameter] = useState(settings.wheel_diameter_mm.toString());
  const [speedUnit, setSpeedUnit] = useState<Required<VescSettings>['speed_unit']>(settings.speed_unit);
  const [language, setLanguage] = useState<Required<VescSettings>['language']>(settings.language || 'en');
  const [theme, setTheme] = useState<Required<VescSettings>['theme']>(settings.theme || 'dark');
  const [amoledMode, setAmoledMode] = useState(settings.amoled_mode ?? false);
  const [keepScreenAwake, setKeepScreenAwake] = useState(settings.keep_screen_awake ?? true);
  const [useGpsSpeed, setUseGpsSpeed] = useState(settings.use_gps_speed ?? false);
  const [autoRecordLogs, setAutoRecordLogs] = useState(settings.auto_record_logs ?? false);
  const [useGforce, setUseGforce] = useState(settings.use_gforce ?? true);
  const [gforceOnlyConnected, setGforceOnlyConnected] = useState(settings.gforce_only_connected ?? true);
  const [dashboardTheme, setDashboardTheme] = useState<Required<VescSettings>['dashboard_theme']>(settings.dashboard_theme || 'pixelated');
  const [showThemeDropdown, setShowThemeDropdown] = useState(false);

  const [tempFetWarning, setTempFetWarning] = useState(settings.temp_fet_warning.toString());
  const [tempFetDanger, setTempFetDanger] = useState(settings.temp_fet_danger.toString());

  const [voltageWarningPerCell, setVoltageWarningPerCell] = useState((settings.voltage_warning_per_cell ?? 3.4).toString());
  const [voltageDangerPerCell, setVoltageDangerPerCell] = useState((settings.voltage_danger_per_cell ?? 3.1).toString());
  const [batteryCells, setBatteryCells] = useState((settings.battery_cells || 12).toString());
  const [batteryParallel, setBatteryParallel] = useState((settings.battery_cells_parallel || 4).toString());
  const [cellCapacity, setCellCapacity] = useState((settings.cell_capacity_ah || 4.0).toString());

  const [modeEcoKw, setModeEcoKw] = useState((settings.mode_eco_kw ?? 1.0).toString());
  const [modeEcoAccel, setModeEcoAccel] = useState((settings.mode_eco_accel ?? 60).toString());
  const [modeSportKw, setModeSportKw] = useState((settings.mode_sport_kw ?? 2.5).toString());
  const [modeSportAccel, setModeSportAccel] = useState((settings.mode_sport_accel ?? 80).toString());
  const [modeProKw, setModeProKw] = useState((settings.mode_pro_kw ?? 5.0).toString());
  const [modeProAccel, setModeProAccel] = useState((settings.mode_pro_accel ?? 100).toString());
  const [activeMode, setActiveMode] = useState<number>(settings.active_mode ?? 0);

  const [saveSuccess, setSaveSuccess] = useState(false);

  // Dynamic Theme Colors based on active local choice (reflects instantly in Settings UI)
  const isLight = theme === 'light';
  const isAmoled = !isLight && amoledMode;
  const themeBg = isLight ? '#FFFFFF' : (isAmoled ? '#000000' : '#0A0A0F');
  const themeText = isLight ? '#000000' : '#F0F0FF';
  const themeSubText = isLight ? '#555566' : '#8888AA';
  const themeDescColor = isLight ? '#777788' : '#555577';
  const themeBorder = isLight ? '#E2E2EC' : (isAmoled ? '#111116' : '#1C1C27');
  const themeCardBg = isLight ? '#F5F5FA' : (isAmoled ? '#050508' : '#13131A');
  const themeCardBorder = isLight ? '#E2E2EC' : (isAmoled ? '#1A1A24' : '#2A2A3A');

  // Translate helpers
  const t = TRANSLATIONS[language];

  // Sync state if settings change outside
  useEffect(() => {
    setMotorPoles(settings.motor_poles.toString());
    setGearRatio(settings.gear_ratio.toString());
    setWheelDiameter(settings.wheel_diameter_mm.toString());
    setSpeedUnit(settings.speed_unit);
    setLanguage(settings.language || 'en');
    setTheme(settings.theme || 'dark');
    setAmoledMode(settings.amoled_mode ?? false);
    setKeepScreenAwake(settings.keep_screen_awake ?? true);
    setUseGpsSpeed(settings.use_gps_speed ?? false);
    setAutoRecordLogs(settings.auto_record_logs ?? false);
    setUseGforce(settings.use_gforce ?? true);
    setGforceOnlyConnected(settings.gforce_only_connected ?? true);
    setDashboardTheme(settings.dashboard_theme || 'pixelated');
    setTempFetWarning(settings.temp_fet_warning.toString());
    setTempFetDanger(settings.temp_fet_danger.toString());
    setVoltageWarningPerCell((settings.voltage_warning_per_cell ?? 3.4).toString());
    setVoltageDangerPerCell((settings.voltage_danger_per_cell ?? 3.1).toString());
    setBatteryCells((settings.battery_cells || 12).toString());
    setBatteryParallel((settings.battery_cells_parallel || 4).toString());
    setCellCapacity((settings.cell_capacity_ah || 4.0).toString());
    setModeEcoKw((settings.mode_eco_kw ?? 1.0).toString());
    setModeEcoAccel((settings.mode_eco_accel ?? 60).toString());
    setModeSportKw((settings.mode_sport_kw ?? 2.5).toString());
    setModeSportAccel((settings.mode_sport_accel ?? 80).toString());
    setModeProKw((settings.mode_pro_kw ?? 5.0).toString());
    setModeProAccel((settings.mode_pro_accel ?? 100).toString());
    setActiveMode(settings.active_mode ?? 0);
  }, [settings]);

  // Stepper helper
  const adjustValue = (setter: React.Dispatch<React.SetStateAction<string>>, current: string, step: number, isFloat = false) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const parsed = isFloat ? parseFloat(current) : parseInt(current, 10);
    if (isNaN(parsed)) return;
    const newVal = Math.max(0, parsed + step);
    setter(isFloat ? newVal.toFixed(2) : newVal.toString());
  };

  const handleSave = async () => {
    const polesNum = parseInt(motorPoles, 10);
    const ratioNum = parseFloat(gearRatio);
    const diameterNum = parseFloat(wheelDiameter);

    const fetWarnNum = parseFloat(tempFetWarning);
    const fetDangerNum = parseFloat(tempFetDanger);

    const voltWarnPerCellNum = parseFloat(voltageWarningPerCell);
    const voltDangerPerCellNum = parseFloat(voltageDangerPerCell);
    const cellsNum = parseInt(batteryCells, 10);
    const parallelNum = parseInt(batteryParallel, 10);
    const capacityNum = parseFloat(cellCapacity);

    const ecoKwNum = parseFloat(modeEcoKw);
    const ecoAccelNum = parseInt(modeEcoAccel, 10);
    const sportKwNum = parseFloat(modeSportKw);
    const sportAccelNum = parseInt(modeSportAccel, 10);
    const proKwNum = (modeProKw.trim() === '' || parseFloat(modeProKw) === 0) ? 0 : parseFloat(modeProKw);
    const proAccelNum = parseInt(modeProAccel, 10);

    // Validate inputs
    if (
      isNaN(polesNum) || polesNum <= 0 ||
      isNaN(ratioNum) || ratioNum <= 0 ||
      isNaN(diameterNum) || diameterNum <= 0 ||
      isNaN(fetWarnNum) || isNaN(fetDangerNum) ||
      isNaN(voltWarnPerCellNum) || voltWarnPerCellNum <= 0 ||
      isNaN(voltDangerPerCellNum) || voltDangerPerCellNum <= 0 ||
      isNaN(cellsNum) || cellsNum < 1 || cellsNum > 32 ||
      isNaN(parallelNum) || parallelNum < 1 || parallelNum > 32 ||
      isNaN(capacityNum) || capacityNum <= 0 || capacityNum > 20 ||
      isNaN(ecoKwNum) || ecoKwNum <= 0 ||
      isNaN(ecoAccelNum) || ecoAccelNum <= 0 || ecoAccelNum > 100 ||
      isNaN(sportKwNum) || sportKwNum <= 0 ||
      isNaN(sportAccelNum) || sportAccelNum <= 0 || sportAccelNum > 100 ||
      (proKwNum !== 0 && (isNaN(proKwNum) || proKwNum < 0)) ||
      isNaN(proAccelNum) || proAccelNum <= 0 || proAccelNum > 100
    ) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t.invalidSettings, t.invalidSettingsDesc);
      return;
    }

    try {
      await updateSettings({
        motor_poles: polesNum,
        gear_ratio: ratioNum,
        wheel_diameter_mm: diameterNum,
        speed_unit: speedUnit,
        language: language,
        theme: theme,
        amoled_mode: amoledMode,
        keep_screen_awake: keepScreenAwake,
        use_gps_speed: useGpsSpeed,
        auto_record_logs: autoRecordLogs,
        use_gforce: useGforce,
        gforce_only_connected: gforceOnlyConnected,
        dashboard_theme: dashboardTheme,
        temp_fet_warning: fetWarnNum,
        temp_fet_danger: fetDangerNum,
        voltage_warning_per_cell: voltWarnPerCellNum,
        voltage_danger_per_cell: voltDangerPerCellNum,
        battery_cells: cellsNum,
        battery_cells_parallel: parallelNum,
        cell_capacity_ah: capacityNum,
        mode_eco_kw: ecoKwNum,
        mode_eco_accel: ecoAccelNum,
        mode_sport_kw: sportKwNum,
        mode_sport_accel: sportAccelNum,
        mode_pro_kw: proKwNum,
        mode_pro_accel: proAccelNum,
        active_mode: activeMode,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error('[SETTINGS] Save error:', err);
      Alert.alert(t.saveFailed, t.saveFailedDesc);
    }
  };

  const handleResetSession = () => {
    Alert.alert(
      t.resetSessionTitle,
      t.resetSessionDesc,
      [
        { text: t.cancel, style: 'cancel' },
        {
          text: t.reset,
          style: 'destructive',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            resetSession();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeBg }]} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={[styles.header, { borderColor: themeBorder }]}>
          <Text style={[styles.title, { color: themeText }]}>{t.settingsTitle}</Text>
          {saveSuccess && (
            <View style={styles.successBadge}>
              <Ionicons name="checkmark-circle" size={12} color="#00E676" />
              <Text style={styles.successText}>{t.saved}</Text>
            </View>
          )}
        </View>

        <ScrollView style={[styles.scrollView, { backgroundColor: themeBg }]} contentContainerStyle={styles.scrollContent}>
          
          {/* Section 0: Interface Preferences */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="palette-outline" size={16} color="#6C63FF" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.generalSettings}</Text>
          </View>

          <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}>
            {/* Language Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.language}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.languageDesc}</Text>
              </View>
              <View style={[styles.segmentedContainer, { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.segmentBtn, language === 'en' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setLanguage('en');
                    await updateSettings({ language: 'en' });
                  }}
                >
                  <Text style={[styles.segmentText, { color: isLight && language !== 'en' ? '#555566' : (language === 'en' ? '#F0F0FF' : '#444466') }, language === 'en' && styles.segmentTextActive]}>EN</Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, language === 'es' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setLanguage('es');
                    await updateSettings({ language: 'es' });
                  }}
                >
                  <Text style={[styles.segmentText, { color: isLight && language !== 'es' ? '#555566' : (language === 'es' ? '#F0F0FF' : '#444466') }, language === 'es' && styles.segmentTextActive]}>ES</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Theme Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.theme}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.themeDesc}</Text>
              </View>
              <View style={[styles.segmentedContainer, { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.segmentBtn, theme === 'dark' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setTheme('dark');
                    await updateSettings({ theme: 'dark' });
                  }}
                >
                  <Text style={[styles.segmentText, { color: theme === 'dark' ? '#F0F0FF' : (isLight ? '#555566' : '#444466') }, theme === 'dark' && styles.segmentTextActive]}>{t.themeDark}</Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, theme === 'light' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setTheme('light');
                    await updateSettings({ theme: 'light' });
                  }}
                >
                  <Text style={[styles.segmentText, { color: theme === 'light' ? '#F0F0FF' : (isLight ? '#555566' : '#444466') }, theme === 'light' && styles.segmentTextActive]}>{t.themeLight}</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Dashboard Theme Selection */}
            <View style={[styles.settingRow, { zIndex: 1000 }]}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.dashboardTheme}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.dashboardThemeDesc}</Text>
              </View>
              <View style={styles.dropdownWrapper}>
                <Pressable
                  style={[styles.dropdownHeader, { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowThemeDropdown(!showThemeDropdown);
                  }}
                >
                  <Text style={[styles.dropdownHeaderText, { color: themeText }]}>
                    {dashboardTheme === 'pixelated' ? t.themePixelated : t.themeGt3}
                  </Text>
                  <MaterialCommunityIcons 
                    name={showThemeDropdown ? "chevron-up" : "chevron-down"} 
                    size={16} 
                    color={themeSubText} 
                  />
                </Pressable>
                
                {showThemeDropdown && (
                  <View style={[styles.dropdownList, { backgroundColor: themeCardBg, borderColor: themeBorder }]}>
                    <Pressable
                      style={[styles.dropdownItem, dashboardTheme === 'pixelated' && { backgroundColor: isLight ? '#DCDCE6' : '#1C1C2A' }]}
                      onPress={async () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setDashboardTheme('pixelated');
                        setShowThemeDropdown(false);
                        await updateSettings({ dashboard_theme: 'pixelated' });
                      }}
                    >
                      <Text style={[styles.dropdownItemText, { color: themeText }]}>{t.themePixelated}</Text>
                      {dashboardTheme === 'pixelated' && (
                        <MaterialCommunityIcons name="check" size={14} color="#6C63FF" />
                      )}
                    </Pressable>
                    <Pressable
                      style={[styles.dropdownItem, dashboardTheme === 'gt3' && { backgroundColor: isLight ? '#DCDCE6' : '#1C1C2A' }]}
                      onPress={async () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setDashboardTheme('gt3');
                        setShowThemeDropdown(false);
                        await updateSettings({ dashboard_theme: 'gt3' });
                      }}
                    >
                      <Text style={[styles.dropdownItemText, { color: themeText }]}>{t.themeGt3}</Text>
                      {dashboardTheme === 'gt3' && (
                        <MaterialCommunityIcons name="check" size={14} color="#6C63FF" />
                      )}
                    </Pressable>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.divider} />

            {/* AMOLED Mode Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.amoledMode}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.amoledModeDesc}</Text>
              </View>
              <Switch
                value={amoledMode}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setAmoledMode(val);
                  await updateSettings({ amoled_mode: val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={amoledMode ? '#FFFFFF' : '#888899'}
              />
            </View>

            <View style={styles.divider} />

            {/* Keep Screen Awake Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.keepScreenAwake}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.keepScreenAwakeDesc}</Text>
              </View>
              <Switch
                value={keepScreenAwake}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setKeepScreenAwake(val);
                  await updateSettings({ keep_screen_awake: val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={keepScreenAwake ? '#FFFFFF' : '#888899'}
              />
            </View>

            <View style={styles.divider} />

            {/* Use GPS Speed Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.useGpsSpeed}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.useGpsSpeedDesc}</Text>
              </View>
              <Switch
                value={useGpsSpeed}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setUseGpsSpeed(val);
                  await updateSettings({ use_gps_speed: val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={useGpsSpeed ? '#FFFFFF' : '#888899'}
              />
            </View>

            <View style={styles.divider} />

            {/* Auto-record Logs Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.autoRecordLogs}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.autoRecordLogsDesc}</Text>
              </View>
              <Switch
                value={autoRecordLogs}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setAutoRecordLogs(val);
                  await updateSettings({ auto_record_logs: val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={autoRecordLogs ? '#FFFFFF' : '#888899'}
              />
            </View>

            <View style={styles.divider} />

            {/* Use G-Force Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.useGforce}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.useGforceDesc}</Text>
              </View>
              <Switch
                value={useGforce}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setUseGforce(val);
                  await updateSettings({ use_gforce: val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={useGforce ? '#FFFFFF' : '#888899'}
              />
            </View>

            {useGforce && (
              <>
                <View style={styles.divider} />
                <View style={styles.settingRow}>
                  <View style={styles.labelCol}>
                    <Text style={[styles.settingLabel, { color: themeText }]}>{t.gforceOnlyConnected}</Text>
                    <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.gforceOnlyConnectedDesc}</Text>
                  </View>
                  <Switch
                    value={gforceOnlyConnected}
                    onValueChange={async (val) => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setGforceOnlyConnected(val);
                      await updateSettings({ gforce_only_connected: val });
                    }}
                    trackColor={{ false: '#333344', true: '#6C63FF' }}
                    thumbColor={gforceOnlyConnected ? '#FFFFFF' : '#888899'}
                  />
                </View>
              </>
            )}

          </View>

          {/* Section 1: Mechanical Speed Calibration */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="cog-outline" size={16} color="#6C63FF" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.mechTitle}</Text>
          </View>

          <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}>
            {/* Speed Unit */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.speedUnit}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.speedUnitDesc}</Text>
              </View>
              <View style={[styles.segmentedContainer, { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.segmentBtn, speedUnit === 'kmh' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSpeedUnit('kmh');
                    await updateSettings({ speed_unit: 'kmh' });
                  }}
                >
                  <Text style={[styles.segmentText, { color: isLight && speedUnit !== 'kmh' ? '#555566' : (speedUnit === 'kmh' ? '#F0F0FF' : '#444466') }, speedUnit === 'kmh' && styles.segmentTextActive]}>KM/H</Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, speedUnit === 'mph' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSpeedUnit('mph');
                    await updateSettings({ speed_unit: 'mph' });
                  }}
                >
                  <Text style={[styles.segmentText, { color: isLight && speedUnit !== 'mph' ? '#555566' : (speedUnit === 'mph' ? '#F0F0FF' : '#444466') }, speedUnit === 'mph' && styles.segmentTextActive]}>MPH</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Motor Poles */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.motorPoles}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.motorPolesDesc}</Text>
              </View>
              <View style={[styles.stepperContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setMotorPoles, motorPoles, -2)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText }]}
                  keyboardType="number-pad"
                  value={motorPoles}
                  onChangeText={setMotorPoles}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setMotorPoles, motorPoles, 2)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Gear Ratio */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.gearRatio}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.gearRatioDesc}</Text>
              </View>
              <View style={[styles.stepperContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setGearRatio, gearRatio, -0.1, true)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText }]}
                  keyboardType="numeric"
                  value={gearRatio}
                  onChangeText={setGearRatio}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setGearRatio, gearRatio, 0.1, true)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Wheel Diameter */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.wheelDiameter}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.wheelDiameterDesc}</Text>
              </View>
              <View style={[styles.stepperContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setWheelDiameter, wheelDiameter, -5)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText }]}
                  keyboardType="number-pad"
                  value={wheelDiameter}
                  onChangeText={setWheelDiameter}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setWheelDiameter, wheelDiameter, 5)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Section 2: Temperature Limits */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="thermometer-alert" size={16} color="#FF9800" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.tempTitle}</Text>
          </View>

          <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}>
            {/* FET Warnings */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.fetTemp}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.fetTempDesc}</Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: '#FFB300' }]}
                  keyboardType="number-pad"
                  value={tempFetWarning}
                  onChangeText={setTempFetWarning}
                  placeholder="Warn"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: '#FF3D5A' }]}
                  keyboardType="number-pad"
                  value={tempFetDanger}
                  onChangeText={setTempFetDanger}
                  placeholder="Danger"
                  placeholderTextColor="#888"
                />
              </View>
            </View>
          </View>

          {/* Section 3: Electrical Safety Limits */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="flash" size={16} color="#00D4FF" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.elecTitle}</Text>
          </View>

          <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}>
            {/* Battery Cells Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.batteryCells}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.batteryCellsDesc}</Text>
              </View>
              <View style={[styles.stepperContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setBatteryCells, batteryCells, -1)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText }]}
                  keyboardType="number-pad"
                  value={batteryCells}
                  onChangeText={setBatteryCells}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setBatteryCells, batteryCells, 1)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Battery Parallel Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.batteryParallel}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.batteryParallelDesc}</Text>
              </View>
              <View style={[styles.stepperContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setBatteryParallel, batteryParallel, -1)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText }]}
                  keyboardType="number-pad"
                  value={batteryParallel}
                  onChangeText={setBatteryParallel}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setBatteryParallel, batteryParallel, 1)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Cell Capacity Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.cellCapacity}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.cellCapacityDesc}</Text>
              </View>
              <View style={[styles.stepperContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setCellCapacity, cellCapacity, -0.1, true)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText }]}
                  keyboardType="numeric"
                  value={cellCapacity}
                  onChangeText={setCellCapacity}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustValue(setCellCapacity, cellCapacity, 0.1, true)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Battery Voltage Warnings */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.lowVoltage}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor, marginBottom: 4 }]}>{t.lowVoltageDesc}</Text>
                <Text style={{ color: isLight ? '#008B00' : '#00E676', fontSize: 10, fontWeight: '700', fontFamily: 'monospace' }}>
                  {t.lowVoltagePack
                    .replace('{warn}', ((parseFloat(voltageWarningPerCell) || 0) * (parseInt(batteryCells, 10) || 12)).toFixed(1))
                    .replace('{danger}', ((parseFloat(voltageDangerPerCell) || 0) * (parseInt(batteryCells, 10) || 12)).toFixed(1))}
                </Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: '#FFB300' }]}
                  keyboardType="numeric"
                  value={voltageWarningPerCell}
                  onChangeText={setVoltageWarningPerCell}
                  placeholder="Warn"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: '#FF3D5A' }]}
                  keyboardType="numeric"
                  value={voltageDangerPerCell}
                  onChangeText={setVoltageDangerPerCell}
                  placeholder="Danger"
                  placeholderTextColor="#888"
                />
              </View>
            </View>
          </View>

          {/* Section 4: Drive Mode Power Calibrations */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="shield-outline" size={16} color="#6C63FF" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.driveModeSettings}</Text>
          </View>

          <View style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}>
            {/* Active Mode */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.driveModes}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{language === 'es' ? 'Seleccionar modo de manejo activo' : 'Select active drive mode'}</Text>
              </View>
              <View style={[styles.segmentedContainer, { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder }]}>
                <Pressable
                  style={[styles.segmentBtn, activeMode === 0 && styles.segmentBtnActive]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveMode(0);
                  }}
                >
                  <Text style={[styles.segmentText, { color: isLight && activeMode !== 0 ? '#555566' : (activeMode === 0 ? '#F0F0FF' : '#444466') }, activeMode === 0 && styles.segmentTextActive]}>ECO</Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, activeMode === 1 && styles.segmentBtnActive]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveMode(1);
                  }}
                >
                  <Text style={[styles.segmentText, { color: isLight && activeMode !== 1 ? '#555566' : (activeMode === 1 ? '#F0F0FF' : '#444466') }, activeMode === 1 && styles.segmentTextActive]}>SPORT</Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, activeMode === 2 && styles.segmentBtnActive]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveMode(2);
                  }}
                >
                  <Text style={[styles.segmentText, { color: isLight && activeMode !== 2 ? '#555566' : (activeMode === 2 ? '#F0F0FF' : '#444466') }, activeMode === 2 && styles.segmentTextActive]}>PRO</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* ECO Mode Config */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.modeEco} CONFIG</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.maxPowerLimit} / {t.throttleScaling}</Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: themeBorder }]}
                  keyboardType="numeric"
                  value={modeEcoKw}
                  onChangeText={setModeEcoKw}
                  placeholder="kW"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: themeBorder }]}
                  keyboardType="number-pad"
                  value={modeEcoAccel}
                  onChangeText={setModeEcoAccel}
                  placeholder="%"
                  placeholderTextColor="#888"
                />
              </View>
            </View>

            <View style={styles.divider} />

            {/* SPORT Mode Config */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.modeSport} CONFIG</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.maxPowerLimit} / {t.throttleScaling}</Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: themeBorder }]}
                  keyboardType="numeric"
                  value={modeSportKw}
                  onChangeText={setModeSportKw}
                  placeholder="kW"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: themeBorder }]}
                  keyboardType="number-pad"
                  value={modeSportAccel}
                  onChangeText={setModeSportAccel}
                  placeholder="%"
                  placeholderTextColor="#888"
                />
              </View>
            </View>

            <View style={styles.divider} />

            {/* PRO Mode Config */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.modePro} CONFIG</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.maxPowerLimit} / {t.throttleScaling}</Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: themeBorder }]}
                  keyboardType="numeric"
                  value={modeProKw === '0' ? '' : modeProKw}
                  onChangeText={setModeProKw}
                  placeholder={language === 'es' ? 'Sin límite' : 'Unlimited'}
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[styles.smallTextInput, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', color: themeText, borderColor: themeBorder }]}
                  keyboardType="number-pad"
                  value={modeProAccel}
                  onChangeText={setModeProAccel}
                  placeholder="%"
                  placeholderTextColor="#888"
                />
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <Pressable style={styles.saveBtn} onPress={handleSave}>
              <MaterialCommunityIcons name="content-save" size={18} color="#0A0A0F" />
              <Text style={styles.saveBtnText}>{t.saveConfig}</Text>
            </Pressable>

            <Pressable style={styles.resetBtn} onPress={handleResetSession}>
              <MaterialCommunityIcons name="history" size={18} color="#FF3D5A" />
              <Text style={styles.resetBtnText}>{t.resetMetrics}</Text>
            </Pressable>
          </View>

          <View style={styles.statusFooter}>
            <Text style={[styles.statusFooterText, { color: themeSubText }]}>
              {t.linkState}: <Text style={{ color: connectionState === 'connected' ? '#00E676' : '#FF3D5A', fontWeight: 'bold' }}>{connectionState.toUpperCase()}</Text>
            </Text>
            <Text style={[styles.statusFooterText, { color: themeSubText }]}>
              {t.appVersionFooter.replace('v1.1.0', `v${appJson?.expo?.version || '1.0.1'}`)}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderColor: '#1C1C27',
  },
  title: {
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: '700',
    color: '#F0F0FF',
    letterSpacing: 0.8,
  },
  successBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    borderColor: '#00E676',
    borderWidth: 0.5,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    gap: 4,
  },
  successText: {
    fontFamily: 'Inter',
    fontSize: 8.5,
    fontWeight: '800',
    color: '#00E676',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 8,
    gap: 6,
  },
  sectionTitle: {
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.8,
  },
  card: {
    backgroundColor: '#13131A',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    borderRadius: 10,
    padding: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  labelCol: {
    flex: 1,
    paddingRight: 10,
  },
  settingLabel: {
    fontFamily: 'Inter',
    fontSize: 14.5,
    fontWeight: '700',
    color: '#F0F0FF',
    letterSpacing: 0.5,
  },
  settingDesc: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#555577',
    marginTop: 2,
  },
  divider: {
    height: 0.5,
    backgroundColor: '#2A2A3A',
    marginVertical: 12,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0A0A0F',
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: '#2A2A3A',
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 36,
    height: 36,
    backgroundColor: '#1C1C27',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    fontFamily: 'Inter',
    fontSize: 18,
    fontWeight: 'bold',
    color: '#8888AA',
  },
  textInput: {
    width: 65,
    height: 36,
    textAlign: 'center',
    color: '#F0F0FF',
    fontFamily: 'JetBrains Mono',
    fontSize: 14,
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#0A0A0F',
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: '#2A2A3A',
    padding: 2,
  },
  segmentBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 4,
  },
  segmentBtnActive: {
    backgroundColor: '#6C63FF',
  },
  segmentText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
    color: '#444466',
  },
  segmentTextActive: {
    color: '#F0F0FF',
  },
  dualInputs: {
    flexDirection: 'row',
    gap: 8,
  },
  smallTextInput: {
    width: 70,
    height: 36,
    backgroundColor: '#0A0A0F',
    borderWidth: 0.5,
    borderRadius: 6,
    color: '#F0F0FF',
    fontFamily: 'JetBrains Mono',
    fontSize: 14,
    textAlign: 'center',
  },
  buttonContainer: {
    marginTop: 24,
    gap: 12,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6C63FF',
    height: 44,
    borderRadius: 22,
    gap: 8,
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  saveBtnText: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '800',
    color: '#0A0A0F',
    letterSpacing: 0.8,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 61, 90, 0.05)',
    borderColor: '#FF3D5A',
    borderWidth: 0.5,
    height: 44,
    borderRadius: 22,
    gap: 8,
  },
  resetBtnText: {
    fontFamily: 'Inter',
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FF3D5A',
    letterSpacing: 0.8,
  },
  statusFooter: {
    alignItems: 'center',
    marginTop: 32,
    gap: 4,
  },
  statusFooterText: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#444466',
    textAlign: 'center',
  },
  dropdownWrapper: {
    position: 'relative',
    width: 140,
    zIndex: 1000,
  },
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 0.5,
    height: 40,
  },
  dropdownHeaderText: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '700',
  },
  dropdownList: {
    position: 'absolute',
    top: 44,
    left: 0,
    right: 0,
    borderRadius: 6,
    borderWidth: 0.5,
    padding: 2,
    zIndex: 1001,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 4,
  },
  dropdownItemText: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '700',
  },
});
