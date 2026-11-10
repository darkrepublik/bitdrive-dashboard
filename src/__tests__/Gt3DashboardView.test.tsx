import React from 'react';
import { render } from '@testing-library/react-native';
import { Gt3DashboardView } from '../components/Gt3DashboardView';

// The view reads the low-power mode from the store, which imports AsyncStorage.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

jest.mock('@shopify/react-native-skia', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');
  return {
    Canvas: ({ children, style }: any) =>
      ReactModule.createElement(View, { testID: 'skia-canvas', style }, children),
    Path: () => null,
    Line: () => null,
    Skia: {
      Path: {
        Make: () => ({
          moveTo: jest.fn(),
          lineTo: jest.fn(),
        }),
      },
    },
  };
});

const defaultProps = {
  voltage: 48.2,
  batteryPct: 85,
  speedStr: '42',
  speedVal: 42,
  speedUnit: 'kmh',
  erpm: 12500,
  erpmStr: '12500',
  tempFet: 38,
  displayRemainingRange: 24.5,
  displayTrip: 5.2,
  connectionState: 'connected' as const,
  activeEscId: 0,
  settings: {
    battery_cells: 12,
    voltage_warning_per_cell: 3.4,
    voltage_danger_per_cell: 3.1,
    temp_fet_warning: 65,
    temp_fet_danger: 80,
    language: 'en' as const,
  } as any,
  t: {},
  isLight: false,
  isAmoled: true,
  indicators: [
    { label: 'BATTERY V', value: '48.2', unit: 'V', color: '#00E676' },
    { label: 'TOP SPEED', value: '45.0', unit: 'km/h', color: '#FFFFFF' },
    { label: 'PEAK POWER', value: '1200', unit: 'W', color: '#00D4FF' },
  ],
};

describe('Gt3DashboardView', () => {
  it('renders correctly with telemetry values without collision', async () => {
    const view = await render(<Gt3DashboardView {...defaultProps} />);

    expect(view.getByText('42')).toBeTruthy();
    expect(view.getByText('KMH')).toBeTruthy();
    expect(view.getByText('BITDRIVE PERFORMANCE')).toBeTruthy();
    expect(view.getByText('BATTERY STATE')).toBeTruthy();
    expect(view.getByText('85%')).toBeTruthy();
    expect(view.getByText('RANGE')).toBeTruthy();
    expect(view.getByText('RPM')).toBeTruthy();
    expect(view.getByText('TEMP')).toBeTruthy();
    expect(view.getByText('TRIP')).toBeTruthy();
    expect(view.getByTestId('skia-canvas')).toBeTruthy();

    // Verify indicators
    expect(view.getByText('BATTERY V')).toBeTruthy();
    expect(view.getByText('TOP SPEED')).toBeTruthy();
    expect(view.getByText('PEAK POWER')).toBeTruthy();
  });
});
