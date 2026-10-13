// LogsScreen.tsx
// Two-tab panel displaying real-time victory charts of the active session and history of saved CSV logs.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Dimensions,
  FlatList,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CartesianChart, Line } from 'victory-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

import { useVescStore } from '../store/useVescStore';
import SessionLogger, { SessionRecord } from '../utils/SessionLogger';
import { TRANSLATIONS } from '../utils/translations';
import { kmToMi } from '../utils/constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const LogsScreen = () => {
  const [activeSubTab, setActiveSubTab] = useState<'current' | 'history'>('current');
  const [isRecording, setIsRecording] = useState(SessionLogger.isRecording());
  const [historyList, setHistoryList] = useState<SessionRecord[]>([]);

  const activeEscId = useVescStore((state) => state.activeEscId);
  const settings = useVescStore((state) => state.settings);
  const escHistory = useVescStore((state) => state.history[activeEscId]);
  const connectionState = useVescStore((state) => state.connectionState);

  const t = TRANSLATIONS[settings.language || 'en'];

  // Load CSV histories — reloads every time the Logs tab is focused
  const loadHistory = useCallback(async () => {
    try {
      const list = await SessionLogger.getHistory();
      console.log('[LOGS SCREEN] Loaded history:', list.length, 'sessions');
      setHistoryList(list);
    } catch (e) {
      console.error('[LOGS SCREEN] loadHistory failed:', e);
    }
  }, []);

  // Reload history whenever this screen gains focus (user navigates to Logs tab)
  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory]),
  );

  // Reload history when recording stops (manual or auto-stop)
  const prevRecordingRef = React.useRef(isRecording);
  useEffect(() => {
    const unsubscribe = SessionLogger.subscribe((recordingState) => {
      setIsRecording(recordingState);
      // When recording stops, refresh the history list
      if (!recordingState && prevRecordingRef.current) {
        console.log('[LOGS SCREEN] Recording stopped, refreshing history...');
        loadHistory();
      }
      prevRecordingRef.current = recordingState;
    });
    return unsubscribe;
  }, [loadHistory]);

  const handleRecordToggle = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isRecording) {
      const sessionId = await SessionLogger.stopRecording();
      if (sessionId) {
        Alert.alert('', t.sessionSaved);
        loadHistory();
      }
    } else {
      if (connectionState !== 'connected') {
        Alert.alert('', t.cannotRecordNoConnection);
        return;
      }
      SessionLogger.startRecording();
    }
  };

  const handleExport = async (record: SessionRecord) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await SessionLogger.exportCSV(record);
  };

  const handleDelete = async (record: SessionRecord) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await SessionLogger.deleteSession(record.id);
    loadHistory();
  };

  // Helper to downsample 1200 values down to 60 for smooth 60fps graph plots
  const getDownsampledData = useCallback((data: number[]) => {
    if (!data || data.length === 0) return [];
    const step = Math.max(1, Math.floor(data.length / 60));
    const list: { x: number; y: number }[] = [];
    for (let i = 0; i < data.length; i += step) {
      list.push({ x: list.length, y: data[i] || 0 });
    }
    return list;
  }, []);

  // Prepare downsampled telemetry histories
  const isLight = settings.theme === 'light';
  const isAmoled = !isLight && settings.amoled_mode === true;
  const themeBg = isLight ? '#FFFFFF' : isAmoled ? '#000000' : '#0A0A0F';
  const themeCardBg = isLight ? '#F5F5FA' : isAmoled ? '#050508' : '#13131A';
  const themeBorder = isLight ? '#E2E2EC' : isAmoled ? '#111116' : '#1C1C27';

  const isMph = settings.speed_unit === 'mph';
  const speedHistory = escHistory?.speed;
  const currentHistory = escHistory?.current;
  const tempHistory = escHistory?.temp;
  const voltageHistory = escHistory?.voltage;

  const convertedSpeedData = useMemo(() => {
    const raw = speedHistory || [];
    return isMph ? raw.map((val) => kmToMi(val)) : raw;
  }, [isMph, speedHistory]);

  const speedData = useMemo(
    () => getDownsampledData(convertedSpeedData),
    [convertedSpeedData, getDownsampledData],
  );
  const currentData = useMemo(
    () => getDownsampledData(currentHistory || []),
    [currentHistory, getDownsampledData],
  );
  const tempData = useMemo(
    () => getDownsampledData(tempHistory || []),
    [tempHistory, getDownsampledData],
  );
  const voltageData = useMemo(
    () => getDownsampledData(voltageHistory || []),
    [voltageHistory, getDownsampledData],
  );

  // Format session durations
  const formatSecs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s.toString().padStart(2, '0')}s`;
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeBg }]}>
      {/* Top Segment Subtabs */}
      <View style={[styles.header, { borderColor: themeBorder }]}>
        <View style={styles.tabContainer}>
          <Pressable
            onPress={() => setActiveSubTab('current')}
            style={[styles.tab, activeSubTab === 'current' && styles.activeTab]}
          >
            <Text style={[styles.tabText, activeSubTab === 'current' && styles.activeTabText]}>
              {t.currentSession}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setActiveSubTab('history');
              loadHistory();
            }}
            style={[styles.tab, activeSubTab === 'history' && styles.activeTab]}
          >
            <Text style={[styles.tabText, activeSubTab === 'history' && styles.activeTabText]}>
              {t.logHistory}
            </Text>
          </Pressable>
        </View>
      </View>

      {activeSubTab === 'current' ? (
        /* Real-Time Session Graphs Panel */
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
          {/* Recording Controller Header Card */}
          <View style={styles.recordCard}>
            <View style={styles.recordCardDetails}>
              <View style={styles.recordPulseContainer}>
                {isRecording && <View style={styles.pulseIndicator} />}
                <Text style={styles.recordTitle}>
                  {isRecording ? t.recordingActive : t.recordingInactive}
                </Text>
              </View>
              <Text style={styles.recordSubtitle}>
                {isRecording ? t.recordingDescActive : t.recordingDescInactive}
              </Text>
            </View>
            <Pressable
              style={[styles.recordBtn, isRecording && styles.recordingActiveBtn]}
              onPress={handleRecordToggle}
            >
              <MaterialCommunityIcons
                name={isRecording ? 'stop-circle-outline' : 'record-circle-outline'}
                size={18}
                color="#F0F0FF"
              />
              <Text style={styles.recordBtnText}>{isRecording ? 'STOP' : 'REC'}</Text>
            </Pressable>
          </View>

          {/* 4 Stacked Victory Line Graphs */}
          {connectionState !== 'connected' ? (
            <View style={styles.noConnectionContainer}>
              <MaterialCommunityIcons name="chart-bell-curve" size={48} color="#2A2A3A" />
              <Text style={styles.noConnectionText}>{t.noConnectionLogs}</Text>
            </View>
          ) : (
            <View style={styles.chartsStack}>
              {/* Chart 1: Speed */}
              <View style={styles.chartBox}>
                <View style={styles.chartLabelRow}>
                  <Text style={[styles.chartLabelText, { color: '#6C63FF' }]}>
                    {t.speedTitle} ({isMph ? 'MPH' : 'KM/H'})
                  </Text>
                  <Text style={styles.chartMaxText}>
                    {t.limit}: {isMph ? '30 mph' : '50 km/h'}
                  </Text>
                </View>
                <View style={{ width: SCREEN_WIDTH - 32, height: 80, padding: 5 }}>
                  <CartesianChart data={speedData} xKey="x" yKeys={['y']}>
                    {({ points }) => <Line points={points.y} color="#6C63FF" strokeWidth={2} />}
                  </CartesianChart>
                </View>
              </View>

              {/* Chart 2: Motor Current */}
              <View style={styles.chartBox}>
                <View style={styles.chartLabelRow}>
                  <Text style={[styles.chartLabelText, { color: '#00D4FF' }]}>
                    {t.motorCurrentTitle}
                  </Text>
                  <Text style={styles.chartMaxText}>
                    {t.limit}: {settings.current_warning} A
                  </Text>
                </View>
                <View style={{ width: SCREEN_WIDTH - 32, height: 80, padding: 5 }}>
                  <CartesianChart data={currentData} xKey="x" yKeys={['y']}>
                    {({ points }) => <Line points={points.y} color="#00D4FF" strokeWidth={2} />}
                  </CartesianChart>
                </View>
              </View>

              {/* Chart 3: Temperature FET */}
              <View style={styles.chartBox}>
                <View style={styles.chartLabelRow}>
                  <Text style={[styles.chartLabelText, { color: '#FFB300' }]}>
                    {t.fetTempTitle}
                  </Text>
                  <Text style={styles.chartMaxText}>
                    {t.warn}: {settings.temp_fet_warning} °C
                  </Text>
                </View>
                <View style={{ width: SCREEN_WIDTH - 32, height: 80, padding: 5 }}>
                  <CartesianChart data={tempData} xKey="x" yKeys={['y']}>
                    {({ points }) => <Line points={points.y} color="#FFB300" strokeWidth={2} />}
                  </CartesianChart>
                </View>
              </View>

              {/* Chart 4: Voltage */}
              <View style={styles.chartBox}>
                <View style={styles.chartLabelRow}>
                  <Text style={[styles.chartLabelText, { color: '#00E676' }]}>
                    {t.batteryVoltageTitle}
                  </Text>
                  <Text style={styles.chartMaxText}>
                    {t.min}:{' '}
                    {(
                      settings.battery_voltage_cutoff_total &&
                      settings.battery_voltage_cutoff_total > 0
                        ? settings.battery_voltage_cutoff_total
                        : settings.voltage_danger_per_cell * (settings.battery_cells || 12)
                    ).toFixed(1)}{' '}
                    V
                  </Text>
                </View>
                <View style={{ width: SCREEN_WIDTH - 32, height: 80, padding: 5 }}>
                  <CartesianChart data={voltageData} xKey="x" yKeys={['y']}>
                    {({ points }) => <Line points={points.y} color="#00E676" strokeWidth={2} />}
                  </CartesianChart>
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      ) : (
        /* Historical CSV Sessions Panel */
        <View style={styles.historyListContainer}>
          {historyList.length === 0 ? (
            <View style={styles.emptyHistoryContainer}>
              <MaterialCommunityIcons name="history" size={42} color="#2A2A3A" />
              <Text style={styles.emptyHistoryText}>{t.noSavedLogs}</Text>
            </View>
          ) : (
            <FlatList
              data={historyList}
              keyExtractor={(item: SessionRecord) => item.id}
              contentContainerStyle={{ padding: 15 }}
              renderItem={({ item }: { item: SessionRecord }) => (
                <View style={styles.historyCard}>
                  <View style={styles.historyMetaRow}>
                    <Text style={styles.historyDate}>{item.date}</Text>
                    <Text style={styles.historyDuration}>{formatSecs(item.duration)}</Text>
                  </View>

                  <View style={styles.historyStatsRow}>
                    <View style={styles.historyStatBox}>
                      <Text style={styles.historyStatLabel}>{t.distance}</Text>
                      <Text style={styles.historyStatVal}>
                        {(isMph ? kmToMi(item.distance) : item.distance).toFixed(2)}
                        <Text style={styles.historyStatUnit}> {isMph ? 'mi' : 'km'}</Text>
                      </Text>
                    </View>
                    <View style={styles.historyStatBox}>
                      <Text style={styles.historyStatLabel}>{t.maxPower}</Text>
                      <Text style={styles.historyStatVal}>
                        {item.maxPower.toFixed(0)}
                        <Text style={styles.historyStatUnit}> W</Text>
                      </Text>
                    </View>
                  </View>

                  <View style={styles.historyActionRow}>
                    <Pressable style={styles.actionBtn} onPress={() => handleExport(item)}>
                      <MaterialCommunityIcons name="share-variant" size={14} color="#6C63FF" />
                      <Text style={[styles.actionBtnText, { color: '#6C63FF' }]}>
                        {t.exportCsv}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[styles.actionBtn, styles.deleteBtn]}
                      onPress={() => handleDelete(item)}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={14} color="#FF3D5A" />
                      <Text style={[styles.actionBtnText, { color: '#FF3D5A' }]}>{t.delete}</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0F',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderColor: '#1C1C27',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#13131A',
    borderRadius: 8,
    padding: 3,
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    backgroundColor: '#1C1C27',
  },
  tabText: {
    fontFamily: 'Inter',
    fontSize: 9.5,
    fontWeight: '700',
    color: '#444466',
    letterSpacing: 0.8,
  },
  activeTabText: {
    color: '#F0F0FF',
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  recordCard: {
    backgroundColor: '#13131A',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    borderRadius: 10,
    margin: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordCardDetails: {
    flex: 1,
    marginRight: 10,
  },
  recordPulseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pulseIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF3D5A',
    marginRight: 6,
  },
  recordTitle: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    color: '#F0F0FF',
    letterSpacing: 0.5,
  },
  recordSubtitle: {
    fontFamily: 'Inter',
    fontSize: 9,
    color: '#8888AA',
    marginTop: 2,
  },
  recordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6C63FF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    width: 72,
  },
  recordingActiveBtn: {
    backgroundColor: '#FF3D5A',
  },
  recordBtnText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    color: '#F0F0FF',
    marginLeft: 4,
    letterSpacing: 0.5,
  },
  noConnectionContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 120,
    paddingHorizontal: 40,
  },
  noConnectionText: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#444466',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 18,
  },
  chartsStack: {
    paddingHorizontal: 10,
  },
  chartBox: {
    backgroundColor: '#13131A',
    borderColor: '#1C1C27',
    borderWidth: 0.5,
    borderRadius: 10,
    marginBottom: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  chartLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: SCREEN_WIDTH - 40,
    paddingHorizontal: 5,
    marginBottom: -5,
  },
  chartLabelText: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  chartMaxText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 8.5,
    color: '#FF3D5A',
    fontWeight: '700',
  },
  historyListContainer: {
    flex: 1,
  },
  emptyHistoryContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 120,
    paddingHorizontal: 40,
  },
  emptyHistoryText: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#444466',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 18,
  },
  historyCard: {
    backgroundColor: '#13131A',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
  },
  historyMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 0.5,
    borderColor: '#1C1C27',
    paddingBottom: 8,
    marginBottom: 8,
  },
  historyDate: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '600',
    color: '#F0F0FF',
  },
  historyDuration: {
    fontFamily: 'JetBrains Mono',
    fontSize: 10,
    color: '#8888AA',
  },
  historyStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  historyStatBox: {
    flex: 1,
  },
  historyStatLabel: {
    fontFamily: 'Inter',
    fontSize: 7.5,
    fontWeight: '700',
    color: '#444466',
    letterSpacing: 0.5,
  },
  historyStatVal: {
    fontFamily: 'JetBrains Mono',
    fontSize: 14,
    fontWeight: '500',
    color: '#F0F0FF',
    marginTop: 2,
  },
  historyStatUnit: {
    fontFamily: 'Inter',
    fontSize: 9,
    color: '#8888AA',
  },
  historyActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    borderTopWidth: 0.5,
    borderColor: '#1C1C27',
    paddingTop: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0A0A0F',
    borderWidth: 0.5,
    borderColor: '#2A2A3A',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 10,
  },
  deleteBtn: {
    borderColor: 'rgba(255, 61, 90, 0.2)',
  },
  actionBtnText: {
    fontFamily: 'Inter',
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginLeft: 6,
  },
});
