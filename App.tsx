// App.tsx
// Main entrypoint loading custom Google Fonts, initializing settings, and rendering bottom tab navigation.

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, LogBox, Text, Pressable } from 'react-native';

LogBox.ignoreLogs(['SafeAreaView has been deprecated']);
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import {
  Orbitron_400Regular,
  Orbitron_700Bold,
  Orbitron_900Black,
} from '@expo-google-fonts/orbitron';
import {
  ChakraPetch_400Regular,
  ChakraPetch_500Medium,
  ChakraPetch_600SemiBold,
  ChakraPetch_700Bold,
} from '@expo-google-fonts/chakra-petch';

import { DashboardScreen } from './src/screens/DashboardScreen';
import { DevicesScreen } from './src/screens/DevicesScreen';
import { LogsScreen } from './src/screens/LogsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { useVescStore } from './src/store/useVescStore';
import { useLowPowerMonitor, useLowPowerActive } from './src/hooks/useLowPowerMonitor';
import { colorForMode } from './src/utils/monochrome';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { OnboardingScreen } from './src/components/OnboardingScreen';
import { UpdateModal } from './src/components/UpdateModal';
import { checkForAppUpdates, UpdateInfo } from './src/utils/AppUpdater';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as keepAwake from 'expo-keep-awake';
import SessionLogger from './src/utils/SessionLogger';

const Tab = createBottomTabNavigator();

const DarkAppTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0A0A0F',
    card: '#0D0D14',
    border: '#1C1C27',
    primary: '#6C63FF',
    text: '#F0F0FF',
  },
};

const LightAppTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#FFFFFF',
    card: '#F5F5FA',
    border: '#E2E2EC',
    primary: '#6C63FF',
    text: '#000000',
  },
};

function AppContent() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets?.bottom || 0, 16);
  const settings = useVescStore((state) => state.settings);
  // Mirrors OS battery state and applies the low-power mode to BLE polling.
  useLowPowerMonitor();
  const lowPowerActive = useLowPowerActive();

  const isLight = settings.theme === 'light';
  // Low-power mode also forces the pure-black background: black OLED pixels draw no power.
  const isAmoled = !isLight && (settings.amoled_mode === true || lowPowerActive);
  const activeTheme = isLight
    ? LightAppTheme
    : {
        ...DarkAppTheme,
        colors: {
          ...DarkAppTheme.colors,
          background: isAmoled ? '#000000' : '#0A0A0F',
          card: isAmoled ? '#000000' : '#0D0D14',
          border: isAmoled ? '#111116' : '#1C1C27',
        },
      };

  // Load custom fonts asynchronously
  const [fontsLoaded] = useFonts({
    Inter: Inter_400Regular,
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-Bold': Inter_700Bold,
    'Inter-ExtraBold': Inter_800ExtraBold,
    'JetBrains Mono': JetBrainsMono_400Regular,
    'JetBrainsMono-Regular': JetBrainsMono_400Regular,
    'JetBrainsMono-Medium': JetBrainsMono_500Medium,
    'JetBrainsMono-Bold': JetBrainsMono_700Bold,
    Minecraft: require('./assets/fonts/Minecraft.ttf'),
    'Orbitron-Regular': Orbitron_400Regular,
    'Orbitron-Bold': Orbitron_700Bold,
    'Orbitron-Black': Orbitron_900Black,
    'ChakraPetch-Regular': ChakraPetch_400Regular,
    'ChakraPetch-Medium': ChakraPetch_500Medium,
    'ChakraPetch-SemiBold': ChakraPetch_600SemiBold,
    'ChakraPetch-Bold': ChakraPetch_700Bold,
  });

  // Font-loading timeout: after 10s, proceed with fallback fonts
  const [fontTimedOut, setFontTimedOut] = useState(false);
  useEffect(() => {
    if (fontsLoaded) return;
    const timer = setTimeout(() => {
      console.warn('[APP] Font loading timed out after 10s — proceeding with system fonts.');
      setFontTimedOut(true);
    }, 10000);
    return () => clearTimeout(timer);
  }, [fontsLoaded]);

  // Onboarding first-launch state
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);

  // In-app update check state
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);

  // Check for remote releases shortly after launch
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const info = await checkForAppUpdates();
        if (info.isAvailable) {
          setUpdateInfo(info);
          setShowUpdateModal(true);
        }
      } catch (e) {
        console.warn('[APP] Background update check failed:', e);
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  // Load persistent configurations from AsyncStorage on mount
  useEffect(() => {
    useVescStore.getState().loadSettings();
    // Check if onboarding has been completed
    AsyncStorage.getItem('onboarding_done')
      .then((val) => {
        setShowOnboarding(val !== 'true');
      })
      .catch(() => {
        setShowOnboarding(false);
      });
  }, []);

  const handleOnboardingDismiss = async () => {
    try {
      await AsyncStorage.setItem('onboarding_done', 'true');
    } catch (_) {}
    setShowOnboarding(false);
  };

  const keepScreenAwakeSetting = settings.keep_screen_awake ?? true;

  // Screen Keep Awake management
  useEffect(() => {
    if (keepScreenAwakeSetting) {
      keepAwake.activateKeepAwakeAsync().catch(() => {});
    } else {
      keepAwake.deactivateKeepAwake();
    }
    return () => {
      keepAwake.deactivateKeepAwake();
    };
  }, [keepScreenAwakeSetting]);

  const connectionState = useVescStore((state) => state.connectionState);
  const autoRecordLogsSetting = settings.auto_record_logs ?? false;

  // Auto-record session logs when connected to VESC
  useEffect(() => {
    if (autoRecordLogsSetting && connectionState === 'connected') {
      SessionLogger.startRecording();
    } else {
      if (
        SessionLogger.isRecording() &&
        (!autoRecordLogsSetting || connectionState !== 'connected')
      ) {
        SessionLogger.stopRecording().catch((err) => {
          console.error('[LOGGER] Failed to auto-stop recording:', err);
        });
      }
    }
  }, [connectionState, autoRecordLogsSetting]);

  if (!fontsLoaded && !fontTimedOut) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F' }]}>
        <ActivityIndicator size="large" color="#6C63FF" />
        <Text style={styles.loadingText}>Loading fonts...</Text>
      </View>
    );
  }

  // Show onboarding on first launch (while checking AsyncStorage, show spinner)
  if (showOnboarding === true) {
    return <OnboardingScreen onDismiss={handleOnboardingDismiss} />;
  }

  if (showOnboarding === null) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: isLight ? '#FFFFFF' : '#0A0A0F' }]}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <NavigationContainer theme={activeTheme}>
          <Tab.Navigator
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarIcon: ({ focused, color, size }) => {
                let iconName: any = '';

                if (route.name === 'Dashboard') {
                  iconName = focused ? 'view-dashboard' : 'view-dashboard-outline';
                } else if (route.name === 'Devices') {
                  iconName = focused ? 'bluetooth' : 'bluetooth-audio';
                } else if (route.name === 'Logs') {
                  iconName = focused ? 'chart-timeline-variant' : 'chart-timeline-variant-shimmer';
                } else if (route.name === 'Settings') {
                  iconName = focused ? 'cog' : 'cog-outline';
                }

                return (
                  <MaterialCommunityIcons name={iconName as any} size={size - 2} color={color} />
                );
              },
              tabBarActiveTintColor: colorForMode('#6C63FF', lowPowerActive),
              tabBarInactiveTintColor: colorForMode(
                isLight ? '#8888AA' : '#444466',
                lowPowerActive,
              ),
              tabBarStyle: [
                styles.tabBar,
                {
                  backgroundColor: colorForMode(
                    isLight ? '#F5F5FA' : isAmoled ? '#000000' : '#0D0D14',
                    lowPowerActive,
                  ),
                  borderColor: colorForMode(
                    isLight ? '#E2E2EC' : isAmoled ? '#111116' : '#1C1C27',
                    lowPowerActive,
                  ),
                  height: 56 + bottomInset,
                  paddingBottom: bottomInset,
                  paddingTop: 8,
                },
              ],
              tabBarLabelStyle: styles.tabBarLabel,
            })}
          >
            <Tab.Screen name="Dashboard" component={DashboardScreen} />
            <Tab.Screen name="Devices" component={DevicesScreen} />
            <Tab.Screen name="Logs" component={LogsScreen} />
            <Tab.Screen name="Settings" component={SettingsScreen} />
          </Tab.Navigator>
        </NavigationContainer>
        <UpdateModal
          visible={showUpdateModal}
          updateInfo={updateInfo}
          onDismiss={() => setShowUpdateModal(false)}
        />
      </>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0A0A0F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: '#8888AA',
    marginTop: 16,
    letterSpacing: 0.5,
  },
  tabBar: {
    backgroundColor: '#0D0D14',
    borderTopWidth: 0.5,
    borderColor: '#1C1C27',
  },
  tabBarLabel: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
