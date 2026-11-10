import React from 'react';
import { render } from '@testing-library/react-native';
import { MinimalDashboardView } from '../components/MinimalDashboardView';

// The view reads the low-power mode from the store, which imports AsyncStorage.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

const baseProps = {
  speedStr: '32',
  speedUnit: 'kmh' as const,
  regenWatts: 125,
  powerWatts: 860,
  odometer: 2042.6,
  tempFet: 43,
  tempMotor: 44,
  batteryPct: 91,
  displayRemainingRange: 38,
  elapsedTime: '26:30',
  displayTrip: 8.6,
  connected: true,
  isLight: false,
  isAmoled: true,
  labels: {
    regen: 'REGEN',
    power: 'POWER',
    odometer: 'ODOMETER',
    controller: 'CONTROLLER',
    motor: 'MOTOR',
    battery: 'BATTERY',
    range: 'RANGE',
    elapsed: 'ELAPSED TIME',
    trip: 'RIDE MILEAGE',
  },
  indicators: [],
};

describe('MinimalDashboardView', () => {
  it('renders symmetrical cockpit telemetry without unused controls (no sport, luces, hold to end ride)', async () => {
    const view = await render(<MinimalDashboardView {...baseProps} />);

    expect(view.getByText('REGEN')).toBeTruthy();
    expect(view.getByText('POWER')).toBeTruthy();
    expect(view.getByText('32')).toBeTruthy();
    expect(view.getByText('ODOMETER')).toBeTruthy();
    expect(view.getByText('CONTROLLER')).toBeTruthy();
    expect(view.getByText('MOTOR')).toBeTruthy();
    expect(view.getByText('91')).toBeTruthy();
    expect(view.getByText('38')).toBeTruthy();
    expect(view.getByText('26:30')).toBeTruthy();
    expect(view.getByText(/^8\.6/)).toBeTruthy();
    expect(view.getByTestId('minimal-battery-fill')).toBeTruthy();

    // Verify removed unused controls
    expect(view.queryByText('Sport')).toBeNull();
    expect(view.queryByTestId('minimal-headlight-button')).toBeNull();
    expect(view.queryByTestId('minimal-end-ride-button')).toBeNull();
    expect(view.queryByText('Hold to End Ride')).toBeNull();
  });

  it('keeps supplemental indicators in selected order, omits corner duplicates, and maintains symmetry', async () => {
    const view = await render(
      <MinimalDashboardView
        {...baseProps}
        indicators={[
          { id: 'erpm', label: 'ERPM', value: '12000', unit: '', color: '#FFFFFF' },
          {
            id: 'battery_pct',
            label: 'BATTERY',
            value: '91',
            unit: '%',
            color: '#FFFFFF',
          },
          {
            id: 'duty_cycle',
            label: 'DUTY',
            value: '48',
            unit: '%',
            color: '#FFFFFF',
          },
          {
            id: 'motor_temp',
            label: 'MOTOR TEMP',
            value: '44',
            unit: '°C',
            color: '#FFFFFF',
          },
          {
            id: 'efficiency',
            label: 'EFFICIENCY',
            value: '12.5',
            unit: 'Wh/km',
            color: '#FFFFFF',
          },
        ]}
      />,
    );

    const supplementalCards = view.getAllByTestId(/^minimal-indicator-/);
    expect(supplementalCards.map((card) => card.props.testID)).toEqual([
      'minimal-indicator-erpm',
      'minimal-indicator-duty_cycle',
      'minimal-indicator-efficiency',
    ]);
  });
});
