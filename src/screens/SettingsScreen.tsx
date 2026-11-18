// SettingsScreen.tsx
// Premium Settings cockpit for calibrating speedometer calculations (motor poles, gear ratio, wheel diameter) and safety alerts.

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore, VescSettings } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import { LowPowerSetting } from '../utils/lowPower';
import {
  DASHBOARD_INDICATOR_IDS,
  DashboardIndicatorId,
  MIN_DASHBOARD_INDICATORS,
  MAX_DASHBOARD_INDICATORS,
  VALID_DASHBOARD_INDICATOR_COUNTS,
  normalizeDashboardIndicators,
} from '../utils/constants';
import appJson from '../../app.json';
import { GearLimitsModal } from '../components/GearLimitsModal';
import { checkForAppUpdates, UpdateInfo } from '../utils/AppUpdater';
import { UpdateModal } from '../components/UpdateModal';

const INDICATOR_LABELS: Record<DashboardIndicatorId, (t: (typeof TRANSLATIONS)['en']) => string> = {
  battery_v: (t) => t.batteryV,
  top_speed: (t) => t.topSpeed,
  peak_power: (t) => t.peakPower,
  erpm: () => 'ERPM',
  duty_cycle: (t) => t.dutyCycle,
  battery_a: (t) => t.batteryAmps,
  motor_a: (t) => t.motorAmps,
  range: (t) => t.rangeRemaining,
  esc_temp: (t) => t.escTemp,
  motor_temp: (t) => t.motorTempIndicator,
  efficiency: (t) => t.efficiency,
  gforce: (t) => t.gForce,
  battery_pct: (t) => t.batteryPct,
};

export const SettingsScreen = () => {
  const settings = useVescStore((state) => state.settings);
  const updateSettings = useVescStore((state) => state.updateSettings);
  const resetSession = useVescStore((state) => state.resetSession);
  const connectionState = useVescStore((state) => state.connectionState);

  // Local Form State
  const [motorPoles, setMotorPoles] = useState(settings.motor_poles.toString());
  const [gearRatio, setGearRatio] = useState(settings.gear_ratio.toString());
  const [wheelDiameter, setWheelDiameter] = useState(settings.wheel_diameter_mm.toString());
  const [speedUnit, setSpeedUnit] = useState<Required<VescSettings>['speed_unit']>(
    settings.speed_unit,
  );
  const [language, setLanguage] = useState<Required<VescSettings>['language']>(
    settings.language || 'en',
  );
  const [theme, setTheme] = useState<Required<VescSettings>['theme']>(settings.theme || 'dark');
  const [amoledMode, setAmoledMode] = useState(settings.amoled_mode ?? false);
  const [lowPowerMode, setLowPowerMode] = useState<LowPowerSetting>(
    settings.low_power_mode ?? 'auto',
  );
  const [keepScreenAwake, setKeepScreenAwake] = useState(settings.keep_screen_awake ?? true);
  const [useGpsSpeed, setUseGpsSpeed] = useState(settings.use_gps_speed ?? false);
  const [autoRecordLogs, setAutoRecordLogs] = useState(settings.auto_record_logs ?? false);
  const [autoConnectLastDevice, setAutoConnectLastDevice] = useState(
    settings.auto_connect_last_device ?? false,
  );
  const [gearLimitsVisible, setGearLimitsVisible] = useState(false);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [useGforce, setUseGforce] = useState(settings.use_gforce ?? true);
  const [gforceOnlyConnected, setGforceOnlyConnected] = useState(
    settings.gforce_only_connected ?? true,
  );
  const [dashboardTheme, setDashboardTheme] = useState<Required<VescSettings>['dashboard_theme']>(
    settings.dashboard_theme || 'pixelated',
  );
  const [showThemeDropdown, setShowThemeDropdown] = useState(false);
  const [dashboardIndicators, setDashboardIndicators] = useState<DashboardIndicatorId[]>(() =>
    normalizeDashboardIndicators(settings.dashboard_indicators),
  );

  const [tempFetWarning, setTempFetWarning] = useState(settings.temp_fet_warning.toString());
  const [tempFetDanger, setTempFetDanger] = useState(settings.temp_fet_danger.toString());
  const [tempMotorWarning, setTempMotorWarning] = useState(settings.temp_motor_warning.toString());
  const [tempMotorDanger, setTempMotorDanger] = useState(settings.temp_motor_danger.toString());

  const [currentWarning, setCurrentWarning] = useState((settings.current_warning || 50).toString());
  const [currentDanger, setCurrentDanger] = useState((settings.current_danger || 70).toString());

  const [voltageWarningPerCell, setVoltageWarningPerCell] = useState(
    (settings.voltage_warning_per_cell ?? 3.4).toString(),
  );
  const [voltageDangerPerCell, setVoltageDangerPerCell] = useState(
    (settings.voltage_danger_per_cell ?? 3.1).toString(),
  );
  const initialCells = settings.battery_cells || 12;
  const initialDanger = settings.voltage_danger_per_cell ?? 3.1;
  const [packCutoffVoltage, setPackCutoffVoltage] = useState(
    (settings.battery_voltage_cutoff_total ?? initialCells * initialDanger).toFixed(1),
  );
  const [batteryCells, setBatteryCells] = useState((settings.battery_cells || 12).toString());
  const [batteryParallel, setBatteryParallel] = useState(
    (settings.battery_cells_parallel || 4).toString(),
  );
  const [cellCapacity, setCellCapacity] = useState((settings.cell_capacity_ah || 4.0).toString());

  const handlePackCutoffChange = (text: string) => {
    setPackCutoffVoltage(text);
    const parsedCutoff = parseFloat(text);
    const cells = parseInt(batteryCells, 10) || 12;
    if (!isNaN(parsedCutoff) && parsedCutoff > 0 && cells > 0) {
      setVoltageDangerPerCell((parsedCutoff / cells).toFixed(2));
    }
  };

  const handleVoltageDangerChange = (text: string) => {
    setVoltageDangerPerCell(text);
    const parsedDanger = parseFloat(text);
    const cells = parseInt(batteryCells, 10) || 12;
    if (!isNaN(parsedDanger) && parsedDanger > 0 && cells > 0) {
      setPackCutoffVoltage((parsedDanger * cells).toFixed(1));
    }
  };

  const adjustPackCutoff = (delta: number) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}
    const parsed = parseFloat(packCutoffVoltage);
    if (isNaN(parsed)) return;
    const newVal = Math.max(0, parsed + delta);
    const valStr = newVal.toFixed(1);
    setPackCutoffVoltage(valStr);
    const cells = parseInt(batteryCells, 10) || 12;
    if (cells > 0) {
      setVoltageDangerPerCell((newVal / cells).toFixed(2));
    }
  };

  const adjustBatteryCells = (step: number) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}
    const parsed = parseInt(batteryCells, 10);
    if (isNaN(parsed)) return;
    const newCells = Math.max(1, parsed + step);
    setBatteryCells(newCells.toString());
    const danger = parseFloat(voltageDangerPerCell);
    if (!isNaN(danger) && danger > 0) {
      setPackCutoffVoltage((danger * newCells).toFixed(1));
    }
  };

  const handleBatteryCellsChange = (text: string) => {
    setBatteryCells(text);
    const cells = parseInt(text, 10);
    const danger = parseFloat(voltageDangerPerCell);
    if (!isNaN(cells) && cells > 0 && !isNaN(danger) && danger > 0) {
      setPackCutoffVoltage((danger * cells).toFixed(1));
    }
  };

  const [saveSuccess, setSaveSuccess] = useState(false);

  // Dynamic Theme Colors based on active local choice (reflects instantly in Settings UI)
  const isLight = theme === 'light';
  const isAmoled = !isLight && amoledMode;
  const themeBg = isLight ? '#FFFFFF' : isAmoled ? '#000000' : '#0A0A0F';
  const themeText = isLight ? '#000000' : '#F0F0FF';
  const themeSubText = isLight ? '#555566' : '#8888AA';
  const themeDescColor = isLight ? '#777788' : '#555577';
  const themeBorder = isLight ? '#E2E2EC' : isAmoled ? '#111116' : '#1C1C27';
  const themeCardBg = isLight ? '#F5F5FA' : isAmoled ? '#050508' : '#13131A';
  const themeCardBorder = isLight ? '#E2E2EC' : isAmoled ? '#1A1A24' : '#2A2A3A';

  // Translate helpers
  const t = TRANSLATIONS[language];

  // Stepper helper
  const adjustValue = (
    setter: React.Dispatch<React.SetStateAction<string>>,
    current: string,
    step: number,
    isFloat = false,
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const parsed = isFloat ? parseFloat(current) : parseInt(current, 10);
    if (isNaN(parsed)) return;
    const newVal = Math.max(0, parsed + step);
    setter(isFloat ? newVal.toFixed(2) : newVal.toString());
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdates(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const info = await checkForAppUpdates();
      setUpdateInfo(info);
      if (info.isAvailable) {
        setUpdateModalVisible(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Alert.alert(t.appUpdates || 'App Updates', t.upToDate || 'BitDrive is up to date!');
      }
    } catch (e) {
      console.warn('[SETTINGS] Error checking updates:', e);
      Alert.alert(
        t.appUpdates || 'App Updates',
        'Could not check for updates. Check internet connection.',
      );
    } finally {
      setCheckingUpdates(false);
    }
  };

  const handleSave = async () => {
    // Parse ALL values from local state
    const polesNum = parseFloat(motorPoles);
    const ratioNum = parseFloat(gearRatio);
    const diameterNum = parseFloat(wheelDiameter);
    const fetWarnNum = parseFloat(tempFetWarning);
    const fetDangerNum = parseFloat(tempFetDanger);
    const motorWarnNum = parseFloat(tempMotorWarning);
    const motorDangerNum = parseFloat(tempMotorDanger);
    const currentWarnNum = parseFloat(currentWarning);
    const currentDangerNum = parseFloat(currentDanger);
    const voltWarnPerCellNum = parseFloat(voltageWarningPerCell);
    const voltDangerPerCellNum = parseFloat(voltageDangerPerCell);
    const packCutoffNum = parseFloat(packCutoffVoltage);
    const cellsNum = parseFloat(batteryCells);
    const parallelNum = parseFloat(batteryParallel);
    const capacityNum = parseFloat(cellCapacity);
    const safePackCutoff =
      !isNaN(packCutoffNum) && packCutoffNum > 0 ? packCutoffNum : cellsNum * voltDangerPerCellNum;

    // Validate each field with specific messages
    const errors: string[] = [];
    if (isNaN(polesNum) || polesNum <= 0) errors.push(`Motor Poles: ${motorPoles || 'empty'}`);
    if (isNaN(ratioNum) || ratioNum <= 0) errors.push(`Gear Ratio: ${gearRatio || 'empty'}`);
    if (isNaN(diameterNum) || diameterNum <= 0)
      errors.push(`Wheel Diameter: ${wheelDiameter || 'empty'}`);
    if (isNaN(fetWarnNum) || fetWarnNum <= 0)
      errors.push(`FET Temp Warning: ${tempFetWarning || 'empty'}`);
    if (isNaN(fetDangerNum) || fetDangerNum <= 0)
      errors.push(`FET Temp Danger: ${tempFetDanger || 'empty'}`);
    if (isNaN(motorWarnNum) || motorWarnNum <= 0)
      errors.push(`Motor Temp Warning: ${tempMotorWarning || 'empty'}`);
    if (isNaN(motorDangerNum) || motorDangerNum <= 0)
      errors.push(`Motor Temp Danger: ${tempMotorDanger || 'empty'}`);
    if (isNaN(currentWarnNum) || currentWarnNum <= 0)
      errors.push(`Current Warning: ${currentWarning || 'empty'}`);
    if (isNaN(currentDangerNum) || currentDangerNum <= 0)
      errors.push(`Current Danger: ${currentDanger || 'empty'}`);
    if (isNaN(voltWarnPerCellNum) || voltWarnPerCellNum <= 0)
      errors.push(`Voltage Warning/Cell: ${voltageWarningPerCell || 'empty'}`);
    if (isNaN(voltDangerPerCellNum) || voltDangerPerCellNum <= 0)
      errors.push(`Voltage Danger/Cell: ${voltageDangerPerCell || 'empty'}`);
    if (isNaN(cellsNum) || cellsNum < 1 || cellsNum > 32)
      errors.push(`Battery Cells (S): ${batteryCells || 'empty'}`);
    if (isNaN(parallelNum) || parallelNum < 1 || parallelNum > 32)
      errors.push(`Parallel Cells (P): ${batteryParallel || 'empty'}`);
    if (isNaN(capacityNum) || capacityNum <= 0 || capacityNum > 20)
      errors.push(`Cell Capacity (Ah): ${cellCapacity || 'empty'}`);
    if (
      !(VALID_DASHBOARD_INDICATOR_COUNTS as readonly number[]).includes(dashboardIndicators.length)
    ) {
      errors.push(`${t.dashboardIndicators}: ${t.dashboardIndicatorsCountWarning}`);
    }

    if (errors.length > 0) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch (e) {}
      Alert.alert(t.invalidSettings, errors.join('\n'));
      return;
    }

    // Build the FULL settings object (not partial)
    const fullSettings: VescSettings = {
      motor_poles: polesNum,
      gear_ratio: ratioNum,
      wheel_diameter_mm: diameterNum,
      speed_unit: speedUnit,
      temp_fet_warning: fetWarnNum,
      temp_fet_danger: fetDangerNum,
      temp_motor_warning: motorWarnNum,
      temp_motor_danger: motorDangerNum,
      voltage_warning_per_cell: voltWarnPerCellNum,
      voltage_danger_per_cell: voltDangerPerCellNum,
      battery_voltage_cutoff_total: safePackCutoff,
      current_warning: currentWarnNum,
      current_danger: currentDangerNum,
      battery_cells: cellsNum,
      battery_cells_parallel: parallelNum,
      cell_capacity_ah: capacityNum,
      theme: theme,
      language: language,
      amoled_mode: amoledMode,
      keep_screen_awake: keepScreenAwake,
      use_gps_speed: useGpsSpeed,
      auto_record_logs: autoRecordLogs,
      auto_connect_last_device: autoConnectLastDevice,
      use_gforce: useGforce,
      gforce_only_connected: gforceOnlyConnected,
      dashboard_theme: dashboardTheme,
      dashboard_indicators: dashboardIndicators,
      low_power_mode: lowPowerMode,
    };

    try {
      await updateSettings(fullSettings);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {}
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error('[SETTINGS] Save error:', err);
      Alert.alert(t.saveFailed, t.saveFailedDesc);
    }
  };

  const handleResetSession = () => {
    Alert.alert(t.resetSessionTitle, t.resetSessionDesc, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.reset,
        style: 'destructive',
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          resetSession();
        },
      },
    ]);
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

        <ScrollView
          style={[styles.scrollView, { backgroundColor: themeBg }]}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Section 0: Interface Preferences */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="palette-outline" size={16} color="#6C63FF" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.generalSettings}</Text>
          </View>

          <View
            style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}
          >
            {/* Language Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.language}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.languageDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.segmentedContainer,
                  { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
                <Pressable
                  style={[styles.segmentBtn, language === 'en' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setLanguage('en');
                    await updateSettings({ language: 'en' });
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          isLight && language !== 'en'
                            ? '#555566'
                            : language === 'en'
                              ? '#F0F0FF'
                              : '#444466',
                      },
                      language === 'en' && styles.segmentTextActive,
                    ]}
                  >
                    EN
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, language === 'es' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setLanguage('es');
                    await updateSettings({ language: 'es' });
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          isLight && language !== 'es'
                            ? '#555566'
                            : language === 'es'
                              ? '#F0F0FF'
                              : '#444466',
                      },
                      language === 'es' && styles.segmentTextActive,
                    ]}
                  >
                    ES
                  </Text>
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
              <View
                style={[
                  styles.segmentedContainer,
                  { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
                <Pressable
                  style={[styles.segmentBtn, theme === 'dark' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setTheme('dark');
                    await updateSettings({ theme: 'dark' });
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: theme === 'dark' ? '#F0F0FF' : isLight ? '#555566' : '#444466' },
                      theme === 'dark' && styles.segmentTextActive,
                    ]}
                  >
                    {t.themeDark}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, theme === 'light' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setTheme('light');
                    await updateSettings({ theme: 'light' });
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: theme === 'light' ? '#F0F0FF' : isLight ? '#555566' : '#444466' },
                      theme === 'light' && styles.segmentTextActive,
                    ]}
                  >
                    {t.themeLight}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Dashboard Theme Selection */}
            <View style={[styles.settingRow, { zIndex: 1000 }]}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.dashboardTheme}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.dashboardThemeDesc}
                </Text>
              </View>
              <View style={styles.dropdownWrapper}>
                <Pressable
                  style={[
                    styles.dropdownHeader,
                    { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowThemeDropdown(!showThemeDropdown);
                  }}
                >
                  <Text style={[styles.dropdownHeaderText, { color: themeText }]}>
                    {dashboardTheme === 'pixelated'
                      ? t.themePixelated
                      : dashboardTheme === 'gt3'
                        ? t.themeGt3
                        : t.themeMinimal}
                  </Text>
                  <MaterialCommunityIcons
                    name={showThemeDropdown ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={themeSubText}
                  />
                </Pressable>

                {showThemeDropdown && (
                  <View
                    style={[
                      styles.dropdownList,
                      { backgroundColor: themeCardBg, borderColor: themeBorder },
                    ]}
                  >
                    <Pressable
                      style={[
                        styles.dropdownItem,
                        dashboardTheme === 'pixelated' &&
                          (isLight
                            ? styles.dropdownItemSelectedLight
                            : styles.dropdownItemSelectedDark),
                      ]}
                      onPress={async () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setDashboardTheme('pixelated');
                        setShowThemeDropdown(false);
                        await updateSettings({ dashboard_theme: 'pixelated' });
                      }}
                    >
                      <Text style={[styles.dropdownItemText, { color: themeText }]}>
                        {t.themePixelated}
                      </Text>
                      {dashboardTheme === 'pixelated' && (
                        <MaterialCommunityIcons name="check" size={14} color="#6C63FF" />
                      )}
                    </Pressable>
                    <Pressable
                      style={[
                        styles.dropdownItem,
                        dashboardTheme === 'gt3' &&
                          (isLight
                            ? styles.dropdownItemSelectedLight
                            : styles.dropdownItemSelectedDark),
                      ]}
                      onPress={async () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setDashboardTheme('gt3');
                        setShowThemeDropdown(false);
                        await updateSettings({ dashboard_theme: 'gt3' });
                      }}
                    >
                      <Text style={[styles.dropdownItemText, { color: themeText }]}>
                        {t.themeGt3}
                      </Text>
                      {dashboardTheme === 'gt3' && (
                        <MaterialCommunityIcons name="check" size={14} color="#6C63FF" />
                      )}
                    </Pressable>
                    <Pressable
                      style={[
                        styles.dropdownItem,
                        dashboardTheme === 'minimal' &&
                          (isLight
                            ? styles.dropdownItemSelectedLight
                            : styles.dropdownItemSelectedDark),
                      ]}
                      onPress={async () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setDashboardTheme('minimal');
                        setShowThemeDropdown(false);
                        await updateSettings({ dashboard_theme: 'minimal' });
                      }}
                    >
                      <Text style={[styles.dropdownItemText, { color: themeText }]}>
                        {t.themeMinimal}
                      </Text>
                      {dashboardTheme === 'minimal' && (
                        <MaterialCommunityIcons name="check" size={14} color="#6C63FF" />
                      )}
                    </Pressable>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.divider} />

            {/* Dashboard Indicators Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>
                  {t.dashboardIndicators}
                </Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.dashboardIndicatorsDesc}
                </Text>
              </View>
            </View>
            <Text style={[styles.settingDesc, { color: themeDescColor, marginBottom: 8 }]}>
              Choose 3 or 6 indicators to show on Pixelated.
            </Text>
            <View
              style={[
                styles.segmentedContainer,
                { alignSelf: 'flex-start', backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F' },
              ]}
            >
              {VALID_DASHBOARD_INDICATOR_COUNTS.map((count) => (
                <Pressable
                  key={count}
                  style={[
                    styles.segmentBtn,
                    dashboardIndicators.length === count && styles.segmentBtnActive,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: dashboardIndicators.length === count }}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const next = normalizeDashboardIndicators(dashboardIndicators, count);
                    setDashboardIndicators(next);
                    await updateSettings({ dashboard_indicators: next });
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: dashboardIndicators.length === count ? '#F0F0FF' : themeSubText },
                    ]}
                  >
                    Show {count}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.indicatorGrid}>
              {DASHBOARD_INDICATOR_IDS.map((id) => {
                const active = dashboardIndicators.includes(id);
                return (
                  <Pressable
                    key={id}
                    style={[
                      styles.indicatorChip,
                      {
                        borderColor: themeBorder,
                        backgroundColor: active ? '#6C63FF' : isLight ? '#EAEAEA' : '#0A0A0F',
                      },
                    ]}
                    onPress={async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      if (active && dashboardIndicators.length <= MIN_DASHBOARD_INDICATORS) {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                        Alert.alert(t.dashboardIndicators, t.dashboardIndicatorsMinWarning);
                        return;
                      }
                      if (!active && dashboardIndicators.length >= MAX_DASHBOARD_INDICATORS) {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                        Alert.alert(t.dashboardIndicators, t.dashboardIndicatorsMaxWarning);
                        return;
                      }
                      const next = active
                        ? dashboardIndicators.filter((x) => x !== id)
                        : [...dashboardIndicators, id].sort(
                            (a, b) =>
                              DASHBOARD_INDICATOR_IDS.indexOf(a) -
                              DASHBOARD_INDICATOR_IDS.indexOf(b),
                          );
                      setDashboardIndicators(next);
                      // Only persist once the selection count keeps the 3-per-row grid symmetric (3, 6, or 9)
                      if (
                        (VALID_DASHBOARD_INDICATOR_COUNTS as readonly number[]).includes(
                          next.length,
                        )
                      ) {
                        await updateSettings({ dashboard_indicators: next });
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.indicatorChipText,
                        { color: active ? '#F0F0FF' : themeSubText },
                      ]}
                    >
                      {INDICATOR_LABELS[id](t)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text
              style={[
                styles.indicatorCountHint,
                {
                  color: (VALID_DASHBOARD_INDICATOR_COUNTS as readonly number[]).includes(
                    dashboardIndicators.length,
                  )
                    ? isLight
                      ? '#008B00'
                      : '#00E676'
                    : '#FF9100',
                },
              ]}
            >
              {(VALID_DASHBOARD_INDICATOR_COUNTS as readonly number[]).includes(
                dashboardIndicators.length,
              )
                ? t.dashboardIndicatorsCountOk.replace(
                    '{count}',
                    String(dashboardIndicators.length),
                  )
                : t.dashboardIndicatorsCountWarning}
            </Text>

            <View style={styles.divider} />

            {/* AMOLED Mode Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.amoledMode}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.amoledModeDesc}
                </Text>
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

            {/* Low-power Mode Selector: auto (battery saver or <20%), always on, or off */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.lowPowerMode}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.lowPowerModeDesc}
                </Text>
              </View>
            </View>
            <View
              style={[
                styles.segmentedContainer,
                {
                  backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F',
                  borderColor: themeBorder,
                  marginBottom: 12,
                },
              ]}
            >
              {(['auto', 'on', 'off'] as const).map((mode) => {
                const active = lowPowerMode === mode;
                const label =
                  mode === 'auto' ? t.lowPowerAuto : mode === 'on' ? t.lowPowerOn : t.lowPowerOff;
                return (
                  <Pressable
                    key={mode}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setLowPowerMode(mode);
                      await updateSettings({ low_power_mode: mode });
                    }}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { color: active ? '#F0F0FF' : isLight ? '#555566' : '#444466' },
                        active && styles.segmentTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.divider} />

            {/* Keep Screen Awake Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.keepScreenAwake}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.keepScreenAwakeDesc}
                </Text>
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
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.useGpsSpeedDesc}
                </Text>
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
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.autoRecordLogsDesc}
                </Text>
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

            {/* Display meter toggle (diagnostic) */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.displayMeter}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.displayMeterDesc}
                </Text>
              </View>
              <Switch
                value={!!settings.show_display_meter}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  await updateSettings({ show_display_meter: val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={settings.show_display_meter ? '#FFFFFF' : '#888899'}
              />
            </View>

            <View style={styles.divider} />

            {/* Traction control notice toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.tcNoticeSetting}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.tcNoticeSettingDesc}
                </Text>
              </View>
              <Switch
                value={!settings.tc_confirm_skip}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  await updateSettings({ tc_confirm_skip: !val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={!settings.tc_confirm_skip ? '#FFFFFF' : '#888899'}
              />
            </View>

            <View style={styles.divider} />

            {/* Auto-connect Last Device Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>
                  {t.autoConnectLastDevice}
                </Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.autoConnectLastDeviceDesc}
                </Text>
              </View>
              <Switch
                value={autoConnectLastDevice}
                onValueChange={async (val) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setAutoConnectLastDevice(val);
                  await updateSettings({ auto_connect_last_device: val });
                }}
                trackColor={{ false: '#333344', true: '#6C63FF' }}
                thumbColor={autoConnectLastDevice ? '#FFFFFF' : '#888899'}
              />
            </View>

            <View style={styles.divider} />

            {/* Use G-Force Toggle */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.useGforce}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.useGforceDesc}
                </Text>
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
                    <Text style={[styles.settingLabel, { color: themeText }]}>
                      {t.gforceOnlyConnected}
                    </Text>
                    <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                      {t.gforceOnlyConnectedDesc}
                    </Text>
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

          <View
            style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}
          >
            {/* Speed Unit */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.speedUnit}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.speedUnitDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.segmentedContainer,
                  { backgroundColor: isLight ? '#EAEAEA' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
                <Pressable
                  style={[styles.segmentBtn, speedUnit === 'kmh' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSpeedUnit('kmh');
                    await updateSettings({ speed_unit: 'kmh' });
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          isLight && speedUnit !== 'kmh'
                            ? '#555566'
                            : speedUnit === 'kmh'
                              ? '#F0F0FF'
                              : '#444466',
                      },
                      speedUnit === 'kmh' && styles.segmentTextActive,
                    ]}
                  >
                    KM/H
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.segmentBtn, speedUnit === 'mph' && styles.segmentBtnActive]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSpeedUnit('mph');
                    await updateSettings({ speed_unit: 'mph' });
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          isLight && speedUnit !== 'mph'
                            ? '#555566'
                            : speedUnit === 'mph'
                              ? '#F0F0FF'
                              : '#444466',
                      },
                      speedUnit === 'mph' && styles.segmentTextActive,
                    ]}
                  >
                    MPH
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Motor Poles */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.motorPoles}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.motorPolesDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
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
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.gearRatioDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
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
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.wheelDiameterDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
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

          <View
            style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}
          >
            {/* FET Warnings */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.fetTemp}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>{t.fetTempDesc}</Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FFB300',
                    },
                  ]}
                  keyboardType="number-pad"
                  value={tempFetWarning}
                  onChangeText={setTempFetWarning}
                  placeholder="Warn"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FF3D5A',
                    },
                  ]}
                  keyboardType="number-pad"
                  value={tempFetDanger}
                  onChangeText={setTempFetDanger}
                  placeholder="Danger"
                  placeholderTextColor="#888"
                />
              </View>
            </View>

            <View style={styles.divider} />

            {/* Motor Temp Warnings */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.motorTemp}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.motorTempDesc}
                </Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FFB300',
                    },
                  ]}
                  keyboardType="number-pad"
                  value={tempMotorWarning}
                  onChangeText={setTempMotorWarning}
                  placeholder="Warn"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FF3D5A',
                    },
                  ]}
                  keyboardType="number-pad"
                  value={tempMotorDanger}
                  onChangeText={setTempMotorDanger}
                  placeholder="Danger"
                  placeholderTextColor="#888"
                />
              </View>
            </View>

            <View style={styles.divider} />

            {/* Current Limits */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>
                  {language === 'es' ? 'LÍMITE DE CORRIENTE (A)' : 'CURRENT LIMIT (A)'}
                </Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {language === 'es'
                    ? 'Corriente de motor (Alerta / Peligro)'
                    : 'Motor current thresholds (Warn / Danger)'}
                </Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FFB300',
                    },
                  ]}
                  keyboardType="number-pad"
                  value={currentWarning}
                  onChangeText={setCurrentWarning}
                  placeholder="Warn"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FF3D5A',
                    },
                  ]}
                  keyboardType="number-pad"
                  value={currentDanger}
                  onChangeText={setCurrentDanger}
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

          <View
            style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}
          >
            {/* Battery Cells Selection */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.batteryCells}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.batteryCellsDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustBatteryCells(-1)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText }]}
                  keyboardType="number-pad"
                  value={batteryCells}
                  onChangeText={handleBatteryCellsChange}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustBatteryCells(1)}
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
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.batteryParallelDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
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
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {t.cellCapacityDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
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

            {/* Total Pack Cutoff Voltage (0% BMS) */}
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>
                  {t.packCutoffVoltage}
                </Text>
                <Text style={[styles.settingDesc, { color: themeDescColor, marginBottom: 4 }]}>
                  {t.packCutoffVoltageDesc}
                </Text>
                <Text
                  style={{
                    color: isLight ? '#008B00' : '#00E676',
                    fontSize: 10,
                    fontWeight: '700',
                    fontFamily: 'monospace',
                  }}
                >
                  {t.packCutoffPerCellEq.replace(
                    '{v}',
                    (
                      (parseFloat(packCutoffVoltage) || 0) / (parseInt(batteryCells, 10) || 12)
                    ).toFixed(2),
                  )}
                </Text>
              </View>
              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F', borderColor: themeBorder },
                ]}
              >
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustPackCutoff(-0.5)}
                >
                  <Text style={[styles.stepperBtnText, { color: themeSubText }]}>-</Text>
                </Pressable>
                <TextInput
                  style={[styles.textInput, { color: themeText, width: 55 }]}
                  keyboardType="numeric"
                  value={packCutoffVoltage}
                  onChangeText={handlePackCutoffChange}
                />
                <Pressable
                  style={[styles.stepperBtn, { backgroundColor: isLight ? '#EAEAEA' : '#1C1C27' }]}
                  onPress={() => adjustPackCutoff(0.5)}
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
                <Text style={[styles.settingDesc, { color: themeDescColor, marginBottom: 4 }]}>
                  {t.lowVoltageDesc}
                </Text>
                <Text
                  style={{
                    color: isLight ? '#008B00' : '#00E676',
                    fontSize: 10,
                    fontWeight: '700',
                    fontFamily: 'monospace',
                  }}
                >
                  {t.lowVoltagePack
                    .replace(
                      '{warn}',
                      (
                        (parseFloat(voltageWarningPerCell) || 0) *
                        (parseInt(batteryCells, 10) || 12)
                      ).toFixed(1),
                    )
                    .replace(
                      '{danger}',
                      (
                        (parseFloat(voltageDangerPerCell) || 0) * (parseInt(batteryCells, 10) || 12)
                      ).toFixed(1),
                    )}
                </Text>
              </View>
              <View style={styles.dualInputs}>
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FFB300',
                    },
                  ]}
                  keyboardType="numeric"
                  value={voltageWarningPerCell}
                  onChangeText={setVoltageWarningPerCell}
                  placeholder="Warn"
                  placeholderTextColor="#888"
                />
                <TextInput
                  style={[
                    styles.smallTextInput,
                    {
                      backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F',
                      color: themeText,
                      borderColor: '#FF3D5A',
                    },
                  ]}
                  keyboardType="numeric"
                  value={voltageDangerPerCell}
                  onChangeText={handleVoltageDangerChange}
                  placeholder="Danger"
                  placeholderTextColor="#888"
                />
              </View>
            </View>
          </View>

          {/* Section 4: Gear Limits & Drive Modes */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="car-shift-pattern" size={16} color="#00E676" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.gearSettings}</Text>
          </View>

          <View
            style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}
          >
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>{t.gearSettings}</Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {language === 'es'
                    ? 'Ajustar porcentajes de potencia, freno y velocidad para los Modos 1, 2 y 3 (100% en RAM).'
                    : 'Adjust power, brake and speed percentages for Modes 1, 2 and 3 (100% in RAM).'}
                </Text>
              </View>
              <Pressable
                style={[styles.vescTuneBtn, { backgroundColor: '#00E676' }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setGearLimitsVisible(true);
                }}
              >
                <MaterialCommunityIcons name="tune-variant" size={16} color="#000000" />
                <Text style={[styles.vescTuneBtnText, { color: '#000000' }]}>
                  {language === 'es' ? 'CONFIGURAR' : 'CONFIGURE'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Section 5: App Updates */}
          <View style={styles.sectionHeaderContainer}>
            <MaterialCommunityIcons name="cloud-download-outline" size={16} color="#00E676" />
            <Text style={[styles.sectionTitle, { color: themeSubText }]}>{t.appUpdates}</Text>
          </View>

          <View
            style={[styles.card, { backgroundColor: themeCardBg, borderColor: themeCardBorder }]}
          >
            <View style={styles.settingRow}>
              <View style={styles.labelCol}>
                <Text style={[styles.settingLabel, { color: themeText }]}>
                  {`BitDrive v${appJson?.expo?.version || '1.0.26'}`}
                </Text>
                <Text style={[styles.settingDesc, { color: themeDescColor }]}>
                  {checkingUpdates ? t.checkingUpdates : t.updateSubtitle}
                </Text>
              </View>
              <Pressable
                style={[
                  styles.vescTuneBtn,
                  {
                    backgroundColor: checkingUpdates ? '#333344' : '#00E676',
                    borderColor: '#00E676',
                  },
                ]}
                disabled={checkingUpdates}
                onPress={handleCheckUpdates}
              >
                <MaterialCommunityIcons
                  name="sync"
                  size={16}
                  color={checkingUpdates ? '#8888AA' : '#000000'}
                />
                <Text
                  style={[
                    styles.vescTuneBtnText,
                    { color: checkingUpdates ? '#8888AA' : '#000000' },
                  ]}
                >
                  {checkingUpdates ? t.checkingUpdates : t.checkForUpdates}
                </Text>
              </Pressable>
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
              {t.linkState}:{' '}
              <Text
                style={{
                  color: connectionState === 'connected' ? '#00E676' : '#FF3D5A',
                  fontWeight: 'bold',
                }}
              >
                {connectionState.toUpperCase()}
              </Text>
            </Text>
            <Text style={[styles.statusFooterText, { color: themeDescColor, fontSize: 11 }]}>
              {t.developedBy}
            </Text>
            <Text style={[styles.statusFooterText, { color: themeSubText }]}>
              {t.appVersionFooter.replace('v1.1.0', `v${appJson?.expo?.version || '1.0.1'}`)}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <GearLimitsModal visible={gearLimitsVisible} onClose={() => setGearLimitsVisible(false)} />
      <UpdateModal
        visible={updateModalVisible}
        updateInfo={updateInfo}
        onDismiss={() => setUpdateModalVisible(false)}
      />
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
  dropdownItemSelectedLight: {
    backgroundColor: '#DCDCE6',
  },
  dropdownItemSelectedDark: {
    backgroundColor: '#1C1C2A',
  },
  dropdownItemText: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '700',
  },
  indicatorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  indicatorChip: {
    borderWidth: 0.5,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  indicatorChipText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  indicatorCountHint: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 8,
  },
  vescTuneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  vescTuneBtnText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
});
