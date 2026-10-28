import React from 'react';
import { render, waitFor, within } from '@testing-library/react-native';

const mockGetItem = jest.fn();
const mockLoadSettings = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (...args: unknown[]) => mockGetItem(...args),
  setItem: jest.fn(),
}));

jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(),
}));

jest.mock('@expo-google-fonts/inter', () => ({
  useFonts: () => [true],
  Inter_400Regular: 'Inter_400Regular',
  Inter_500Medium: 'Inter_500Medium',
  Inter_700Bold: 'Inter_700Bold',
  Inter_800ExtraBold: 'Inter_800ExtraBold',
}));

jest.mock('@expo-google-fonts/jetbrains-mono', () => ({
  JetBrainsMono_400Regular: 'JetBrainsMono_400Regular',
  JetBrainsMono_500Medium: 'JetBrainsMono_500Medium',
  JetBrainsMono_700Bold: 'JetBrainsMono_700Bold',
}));

jest.mock('@expo-google-fonts/orbitron', () => ({
  Orbitron_400Regular: 'Orbitron_400Regular',
  Orbitron_700Bold: 'Orbitron_700Bold',
  Orbitron_900Black: 'Orbitron_900Black',
}));

jest.mock('@expo-google-fonts/chakra-petch', () => ({
  ChakraPetch_400Regular: 'ChakraPetch_400Regular',
  ChakraPetch_500Medium: 'ChakraPetch_500Medium',
  ChakraPetch_600SemiBold: 'ChakraPetch_600SemiBold',
  ChakraPetch_700Bold: 'ChakraPetch_700Bold',
}));

jest.mock('react-native-safe-area-context', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');

  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      ReactModule.createElement(View, { testID: 'safe-area-provider' }, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }),
  };
});

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));

jest.mock('@react-navigation/native', () => ({
  DarkTheme: { colors: {} },
  DefaultTheme: { colors: {} },
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@react-navigation/bottom-tabs', () => ({
  createBottomTabNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: () => null,
  }),
}));

jest.mock('../screens/DashboardScreen', () => ({ DashboardScreen: () => null }));
jest.mock('../screens/DevicesScreen', () => ({ DevicesScreen: () => null }));
jest.mock('../screens/LogsScreen', () => ({ LogsScreen: () => null }));
jest.mock('../screens/SettingsScreen', () => ({ SettingsScreen: () => null }));
jest.mock('../components/ErrorBoundary', () => ({
  ErrorBoundary: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('../components/OnboardingScreen', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');

  return {
    OnboardingScreen: () => ReactModule.createElement(View, { testID: 'onboarding-screen' }),
  };
});
jest.mock('../utils/SessionLogger', () => ({
  __esModule: true,
  default: {
    isRecording: jest.fn(() => false),
    startRecording: jest.fn(),
    stopRecording: jest.fn(() => Promise.resolve()),
  },
}));
jest.mock('../store/useVescStore', () => {
  const state = {
    settings: {
      theme: 'dark',
      amoled_mode: false,
      keep_screen_awake: false,
      auto_record_logs: false,
    },
    connectionState: 'disconnected',
  };
  const useVescStore = (selector: (currentState: typeof state) => unknown) => selector(state);
  useVescStore.getState = () => ({ ...state, loadSettings: mockLoadSettings });

  return { useVescStore };
});

import App from '../../App';

describe('App safe-area boundary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
  });

  it('renders first-launch onboarding inside the root SafeAreaProvider', async () => {
    const view = await render(<App />);

    await waitFor(() => expect(view.getByTestId('onboarding-screen')).toBeTruthy());

    expect(
      within(view.getByTestId('safe-area-provider')).getByTestId('onboarding-screen'),
    ).toBeTruthy();
  });
});
