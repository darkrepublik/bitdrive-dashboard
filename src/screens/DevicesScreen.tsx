// DevicesScreen.tsx
// BLE scanning radar screen, listing nearby devices using FlashList, and providing multi-ESC link status.

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Platform,
  PermissionsAndroid,
  Alert,
  FlatList,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import VescBLE, { BleDevice } from '../ble/VescBLE';
import { currentPollHz } from '../hooks/useLowPowerMonitor';
import { getEscLabel, resolvePolledEscIds } from '../utils/escIds';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const requestBluetoothPermissions = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') return true;

  try {
    const apiLevel = Number(Platform.Version);
    if (apiLevel >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);

      return (
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
          PermissionsAndroid.RESULTS.GRANTED
      );
    } else {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.error('Failed to request Bluetooth permissions:', err);
    return false;
  }
};

const RadarRipple = ({ delay }: { delay: number }) => {
  const animatedValue = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: 2500,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [animatedValue, delay]);

  const scale = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 2.2],
  });

  const opacity = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 0],
  });

  return (
    <Animated.View
      style={[
        styles.ripple,
        {
          transform: [{ scale }],
          opacity,
        },
      ]}
    />
  );
};

const RadarRipples = () => {
  return (
    <View style={styles.radarContainer}>
      <RadarRipple delay={0} />
      <RadarRipple delay={800} />
      <RadarRipple delay={1600} />
      <View style={styles.radarCenter}>
        <Ionicons name="bluetooth" size={32} color="#00D4FF" />
      </View>
    </View>
  );
};

export const DevicesScreen = () => {
  const connectionState = useVescStore((state) => state.connectionState);
  const setConnectionState = useVescStore((state) => state.setConnectionState);
  const activeEscId = useVescStore((state) => state.activeEscId);
  const setActiveEscId = useVescStore((state) => state.setActiveEscId);
  const values = useVescStore((state) => state.values);
  const settings = useVescStore((state) => state.settings);
  const isScanning = useVescStore((state) => state.isScanning);
  const setIsScanning = useVescStore((state) => state.setIsScanning);
  const polledEscIds = useVescStore((state) => state.polledEscIds);
  const localCanId = useVescStore((state) => state.localCanId);

  const isLight = settings.theme === 'light';
  const isAmoled = !isLight && settings.amoled_mode === true;
  const themeBg = isLight ? '#FFFFFF' : isAmoled ? '#000000' : '#0A0A0F';
  const themeBorder = isLight ? '#E2E2EC' : isAmoled ? '#111116' : '#1C1C27';

  const language = settings.language || 'en';
  const t = TRANSLATIONS[language];

  // local lists
  const [deviceList, setDeviceList] = useState<BleDevice[]>([]);
  const [isMockSwitch, setIsMockSwitch] = useState(VescBLE.isMockMode);
  const [lastDeviceName, setLastDeviceName] = useState<string | null>(null);
  const [lastDeviceId, setLastDeviceId] = useState<string | null>(null);

  const handleConnect = useCallback(
    async (device: { id: string; name: string }) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const hasPermission = await requestBluetoothPermissions();
      if (!hasPermission) {
        Alert.alert(
          t.permissionsRequired || 'Permissions Required',
          t.permissionsRequiredDescConnect ||
            'Bluetooth connect permission is required to link with your VESC.',
        );
        setConnectionState('error');
        return;
      }

      const state = await VescBLE.getBluetoothState();
      if (state !== 'PoweredOn') {
        Alert.alert(
          t.bluetoothRequired || 'Bluetooth Required',
          t.bluetoothRequiredDesc || 'Please turn on Bluetooth to scan for VESC controllers.',
        );
        setConnectionState('error');
        return;
      }

      setConnectionState('connecting');
      try {
        await VescBLE.connect(device.id);
      } catch (e: any) {
        console.error('[BLE CONNECT ERROR]', e);
        setConnectionState('error');
        Alert.alert(
          'Connection Failed',
          e?.message || 'An error occurred while connecting to the VESC Bluetooth module.',
        );
      }
    },
    [
      setConnectionState,
      t.bluetoothRequired,
      t.bluetoothRequiredDesc,
      t.permissionsRequired,
      t.permissionsRequiredDescConnect,
    ],
  );

  const autoConnectLastDevice = settings.auto_connect_last_device;

  // Load last connected device from storage on mount
  useEffect(() => {
    AsyncStorage.getItem('vesc_last_device').then(async (raw) => {
      if (raw) {
        try {
          const { id, name } = JSON.parse(raw);
          setLastDeviceId(id);
          setLastDeviceName(name);

          if (
            autoConnectLastDevice &&
            connectionState === 'disconnected' &&
            !VescBLE.isMockMode &&
            id &&
            !id.startsWith('MOCK-')
          ) {
            const hasPermission = await requestBluetoothPermissions();
            if (!hasPermission) return;
            const state = await VescBLE.getBluetoothState();
            if (state !== 'PoweredOn') return;
            await handleConnect({ id, name: name || 'VESC' });
          }
        } catch {}
      }
    });
  }, [autoConnectLastDevice, connectionState, handleConnect]);

  // Subscribe to VescBLE connection transitions
  useEffect(() => {
    // Request permissions on mount for smoother UX
    requestBluetoothPermissions().catch(() => {});

    VescBLE.onConnectionChange = async (state, isReconnect?) => {
      setConnectionState(state);
      if (state === 'connected') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Reset session metrics only on a fresh connection, not on auto-reconnect
        if (!isReconnect) {
          useVescStore.getState().resetSession();
        }

        // Persist the connected device for future quick-connect
        const deviceId = VescBLE.getConnectedDeviceId();
        const deviceName = VescBLE.getConnectedDeviceName();
        if (deviceId && deviceName && !deviceId.startsWith('MOCK-')) {
          const record = JSON.stringify({ id: deviceId, name: deviceName });
          AsyncStorage.setItem('vesc_last_device', record).catch(() => {});
          setLastDeviceId(deviceId);
          setLastDeviceName(deviceName);
        }

        try {
          // The scan is authoritative when the bus answers; with no answer keep the saved IDs.
          const canIds = await VescBLE.scanCanDevices();
          const currentPolled = useVescStore.getState().polledEscIds;
          const activeEscs = resolvePolledEscIds(canIds, currentPolled);
          console.log('[UI] Detected active ESCs:', activeEscs);
          useVescStore.getState().setPolledEscIds(activeEscs);
          VescBLE.startPolling(activeEscs, currentPollHz());
        } catch (err) {
          console.error('[UI] CAN scan error:', err);
          const currentPolled = useVescStore.getState().polledEscIds;
          const fallback = currentPolled.length > 0 ? currentPolled : [0];
          useVescStore.getState().setPolledEscIds(fallback);
          VescBLE.startPolling(fallback, currentPollHz());
        }

        // Automatically push active drive mode (gear limits) and sync Traction Control on connect
        try {
          await useVescStore.getState().syncHardwareOnConnect();
        } catch (syncErr) {
          console.warn('[UI] Hardware parameter sync on connect failed:', syncErr);
        }
      } else if (state === 'disconnected' || state === 'error') {
        if (state === 'error') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        // Stop Polling
        VescBLE.stopPolling();
      }
    };

    VescBLE.onValues = (escId, values) => {
      useVescStore.getState().updateValues(escId, values);
    };

    VescBLE.onFault = (escId, faultCode) => {
      useVescStore.getState().triggerFault(escId, faultCode);
    };

    return () => {
      VescBLE.stopPolling();
    };
  }, [setConnectionState]);

  const startScan = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const hasPermission = await requestBluetoothPermissions();
    if (!hasPermission) {
      Alert.alert(
        t.permissionsRequired || 'Permissions Required',
        t.permissionsRequiredDesc ||
          'Bluetooth and Location permissions are required to scan for and connect to VESC controllers.',
      );
      return;
    }

    const state = await VescBLE.getBluetoothState();
    if (state !== 'PoweredOn') {
      Alert.alert(
        t.bluetoothRequired || 'Bluetooth Required',
        t.bluetoothRequiredDesc || 'Please turn on Bluetooth to scan for VESC controllers.',
      );
      setIsScanning(false);
      return;
    }

    setDeviceList([]);
    setIsScanning(true);

    const subscription = VescBLE.scan().subscribe((devices) => {
      const vescOnly = devices.filter((d) => d.isVesc);
      setDeviceList(vescOnly);
    });

    // Stop scan automatically after 10 seconds
    setTimeout(() => {
      subscription.unsubscribe();
      setIsScanning(false);
    }, 10000);
  };

  const stopScan = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsScanning(false);
    VescBLE.stopPolling(); // just safety
  };

  const handleDisconnect = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    VescBLE.disconnect();
  };

  const toggleMockMode = (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    VescBLE.isMockMode = val;
    setIsMockSwitch(val);
    if (connectionState === 'connected') {
      VescBLE.disconnect();
    }
  };

  // Signal Strength Renderer
  const renderSignalStrength = (rssi: number) => {
    let activeBars = 1;
    if (rssi >= -60) activeBars = 4;
    else if (rssi >= -75) activeBars = 3;
    else if (rssi >= -90) activeBars = 2;

    return (
      <View style={styles.signalContainer}>
        {[1, 2, 3, 4].map((bar) => (
          <View
            key={`bar-${bar}`}
            style={[
              styles.signalBar,
              {
                height: bar * 3,
                backgroundColor: bar <= activeBars ? '#00D4FF' : '#2A2A3A',
              },
            ]}
          />
        ))}
        <Text style={styles.rssiText}>{rssi}dBm</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeBg }]}>
      <View style={[styles.header, { borderColor: themeBorder }]}>
        <Text style={styles.title}>CONTROLLERS & BLE</Text>
      </View>

      {/* Last connected device — Quick Connect strip */}
      {lastDeviceId && !lastDeviceId.startsWith('MOCK-') && connectionState !== 'connected' && (
        <Pressable
          style={[
            styles.quickConnectBar,
            { borderColor: themeBorder, backgroundColor: isLight ? '#F5F5FA' : '#0D0D1A' },
          ]}
          onPress={() => handleConnect({ id: lastDeviceId, name: lastDeviceName || 'VESC' })}
        >
          <MaterialCommunityIcons name="history" size={14} color="#6C63FF" />
          <Text style={[styles.quickConnectText, { color: isLight ? '#333344' : '#A0A0C0' }]}>
            Quick connect:{' '}
            <Text style={{ color: '#6C63FF', fontWeight: '800' }}>
              {lastDeviceName || lastDeviceId}
            </Text>
          </Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color="#6C63FF" />
        </Pressable>
      )}

      {/* Reconnecting indicator */}
      {connectionState === 'disconnected' && !VescBLE.isMockMode && lastDeviceId && (
        <View style={styles.reconnectingBar}>
          <MaterialCommunityIcons name="bluetooth-connect" size={12} color="#FFB300" />
          <Text style={styles.reconnectingText}>Auto-reconnect active...</Text>
        </View>
      )}
      {/* Connection Panel */}
      {connectionState === 'connected' ? (
        <View style={styles.connectedCard}>
          <View style={styles.connectedHeader}>
            <View>
              <Text style={styles.connectedLabel}>CONNECTED VESC NODE</Text>
              <Text style={styles.connectedName}>
                {VescBLE.isMockMode
                  ? 'MOCK-VESC-DUAL-PRO'
                  : VescBLE.getConnectedDeviceName() || lastDeviceName || 'VESC UART ADAPTER'}
              </Text>
            </View>
            <Pressable style={styles.disconnectBtn} onPress={handleDisconnect}>
              <Text style={styles.disconnectBtnText}>DISCONNECT</Text>
            </Pressable>
          </View>

          {/* Dual ESC link monitor */}
          <View style={styles.multiEscHeader}>
            <MaterialCommunityIcons name="lan" size={14} color="#6C63FF" />
            <Text style={styles.multiEscTitle}>
              CAN-BUS LINK STATUS ({polledEscIds.length > 1 ? 'MULTI ESC' : 'SINGLE ESC'})
            </Text>
          </View>

          <View style={styles.escStatusRow}>
            {polledEscIds.map((escId, index) => {
              const escValues = values[escId];
              const isActive = activeEscId === escId;
              const ESC_COLORS = ['#6C63FF', '#00D4FF', '#FF6B6B', '#1DD1A1', '#FF9F43'];
              const activeColor = ESC_COLORS[index % ESC_COLORS.length];
              const label = getEscLabel(escId, localCanId);

              return (
                <Pressable
                  key={escId}
                  onPress={() => setActiveEscId(escId)}
                  style={[styles.escStatusBox, isActive && { borderColor: activeColor }]}
                >
                  <View style={styles.escBoxHeader}>
                    <Text style={styles.escBoxId}>{label}</Text>
                    {isActive && (
                      <View style={[styles.activeIndicator, { backgroundColor: activeColor }]} />
                    )}
                  </View>
                  <View style={styles.escValueRow}>
                    <Text style={styles.escValueLabel}>TEMP FET</Text>
                    <Text style={styles.escValueText}>
                      {escValues ? `${escValues.temp_fet.toFixed(1)}°C` : '--'}
                    </Text>
                  </View>
                  <View style={styles.escValueRow}>
                    <Text style={styles.escValueLabel}>CURRENT</Text>
                    <Text style={styles.escValueText}>
                      {escValues ? `${escValues.current_motor.toFixed(1)}A` : '--'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        /* Radar component */
        <View style={styles.scanHeader}>
          {isScanning ? (
            <RadarRipples />
          ) : (
            <View style={styles.idleRadar}>
              <Ionicons name="bluetooth" size={32} color="#444466" />
            </View>
          )}

          <Pressable
            style={[styles.scanBtn, isScanning && styles.stopScanBtn]}
            onPress={isScanning ? stopScan : startScan}
          >
            <Text style={styles.scanBtnText}>{isScanning ? 'STOP SEARCH' : 'SEARCH VESC'}</Text>
          </Pressable>
        </View>
      )}

      {/* Discovered BLE devices list */}
      <View style={styles.listWrapper}>
        <Text style={styles.sectionTitle}>
          {connectionState === 'connected' ? 'MONITORED DEVICES' : t.discoveredDevices}
        </Text>

        {connectionState !== 'connected' && deviceList.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="bluetooth-audio" size={34} color="#2A2A3A" />
            <Text style={styles.emptyText}>
              {isScanning
                ? 'Searching VESC controllers nearby...'
                : 'Bluetooth idle. Start search to locate VESC.'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={connectionState === 'connected' ? [] : deviceList}
            keyExtractor={(item: BleDevice) => item.id}
            renderItem={({ item }: { item: BleDevice }) => (
              <View style={styles.deviceCard}>
                <View style={styles.deviceDetails}>
                  <View style={styles.nameRow}>
                    <Text style={styles.deviceName}>{item.name}</Text>
                    {item.isVesc && (
                      <View style={styles.vescBadge}>
                        <Text style={styles.vescBadgeText}>VESC</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.deviceId}>{item.id}</Text>
                </View>

                <View style={styles.deviceAction}>
                  {renderSignalStrength(item.rssi)}
                  <Pressable
                    disabled={connectionState === 'connecting'}
                    style={[
                      styles.connectBtn,
                      connectionState === 'connecting' && styles.connectingBtn,
                    ]}
                    onPress={() => handleConnect(item)}
                  >
                    <Text style={styles.connectBtnText}>
                      {connectionState === 'connecting' ? '...' : 'CONNECT'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          />
        )}
      </View>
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
  quickConnectBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    gap: 8,
  },
  quickConnectText: {
    flex: 1,
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '600',
  },
  reconnectingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: 'rgba(255, 179, 0, 0.08)',
    borderBottomWidth: 0.5,
    borderColor: 'rgba(255, 179, 0, 0.3)',
    gap: 6,
  },
  reconnectingText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '600',
    color: '#FFB300',
  },
  mockToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mockToggleLabel: {
    fontFamily: 'Inter',
    fontSize: 8.5,
    fontWeight: '700',
    color: '#8888AA',
    marginRight: 6,
    letterSpacing: 0.5,
  },
  scanHeader: {
    alignItems: 'center',
    paddingVertical: 24,
    backgroundColor: '#13131A',
    borderBottomWidth: 0.5,
    borderColor: '#2A2A3A',
  },
  radarContainer: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    marginBottom: 16,
  },
  ripple: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1.5,
    borderColor: '#00D4FF',
    backgroundColor: 'rgba(0, 212, 255, 0.05)',
  },
  radarCenter: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#1C1C27',
    borderWidth: 1,
    borderColor: '#2A2A3A',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },
  idleRadar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#13131A',
    borderWidth: 1,
    borderColor: '#1C1C27',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  scanBtn: {
    backgroundColor: '#6C63FF',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  stopScanBtn: {
    backgroundColor: '#FF3D5A',
    shadowColor: '#FF3D5A',
  },
  scanBtnText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
    color: '#F0F0FF',
    letterSpacing: 0.8,
  },
  connectedCard: {
    margin: 15,
    backgroundColor: '#13131A',
    borderColor: '#00E676',
    borderWidth: 0.5,
    borderRadius: 10,
    padding: 14,
  },
  connectedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 0.5,
    borderColor: '#2A2A3A',
    paddingBottom: 10,
  },
  connectedLabel: {
    fontFamily: 'Inter',
    fontSize: 8.5,
    fontWeight: '700',
    color: '#00E676',
    letterSpacing: 0.5,
  },
  connectedName: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '600',
    color: '#F0F0FF',
    marginTop: 2,
  },
  disconnectBtn: {
    backgroundColor: 'rgba(255, 61, 90, 0.1)',
    borderColor: '#FF3D5A',
    borderWidth: 0.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  disconnectBtnText: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    color: '#FF3D5A',
  },
  multiEscHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  multiEscTitle: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.5,
    marginLeft: 6,
  },
  escStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  escStatusBox: {
    flex: 1,
    backgroundColor: '#0A0A0F',
    borderWidth: 0.5,
    borderColor: '#2A2A3A',
    borderRadius: 8,
    padding: 10,
    marginHorizontal: 3,
  },
  activeEscBox0: {
    borderColor: '#6C63FF',
  },
  activeEscBox2: {
    borderColor: '#00D4FF',
  },
  escBoxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 0.5,
    borderColor: '#1C1C27',
    paddingBottom: 4,
    marginBottom: 6,
  },
  escBoxId: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    color: '#F0F0FF',
  },
  activeIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  escValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 1,
  },
  escValueLabel: {
    fontFamily: 'Inter',
    fontSize: 7.5,
    fontWeight: '700',
    color: '#8888AA',
  },
  escValueText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 10.5,
    fontWeight: '500',
    color: '#F0F0FF',
  },
  listWrapper: {
    flex: 1,
    paddingHorizontal: 15,
  },
  sectionTitle: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.8,
    marginVertical: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 40,
  },
  emptyText: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#444466',
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 240,
  },
  deviceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  deviceDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deviceName: {
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: '600',
    color: '#F0F0FF',
  },
  vescBadge: {
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    borderColor: '#6C63FF',
    borderWidth: 0.5,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 8,
  },
  vescBadgeText: {
    fontFamily: 'Inter',
    fontSize: 8,
    fontWeight: '800',
    color: '#6C63FF',
    letterSpacing: 0.5,
  },
  deviceId: {
    fontFamily: 'JetBrains Mono',
    fontSize: 9,
    color: '#444466',
    marginTop: 2,
  },
  deviceAction: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  signalContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginRight: 14,
  },
  signalBar: {
    width: 2.5,
    marginHorizontal: 0.5,
    borderRadius: 0.5,
  },
  rssiText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 8,
    color: '#444466',
    marginLeft: 4,
  },
  connectBtn: {
    backgroundColor: '#1C1C27',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  connectingBtn: {
    opacity: 0.5,
  },

  connectBtnText: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    color: '#F0F0FF',
  },
});
