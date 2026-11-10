import { useDashboardColor } from '../hooks/useDashboardColor';
import React from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { DashboardIndicatorId } from '../utils/constants';

export interface MinimalDashboardIndicator {
  id: DashboardIndicatorId;
  label: string;
  value: string;
  unit: string;
  color: string;
}

interface MinimalDashboardLabels {
  regen: string;
  power: string;
  odometer: string;
  controller: string;
  motor: string;
  battery: string;
  range: string;
  elapsed: string;
  trip: string;
}

interface MinimalDashboardViewProps {
  speedStr: string;
  speedUnit: 'kmh' | 'mph';
  regenWatts: number;
  powerWatts: number;
  odometer: number;
  tempFet: number;
  tempMotor: number;
  batteryPct: number;
  displayRemainingRange: number | null;
  elapsedTime: string;
  displayTrip: number;
  connected: boolean;
  isLight: boolean;
  isAmoled: boolean;
  labels: MinimalDashboardLabels;
  indicators: MinimalDashboardIndicator[];
  rideMode?: string;
  headlightOn?: boolean;
  onToggleHeadlight?: () => void;
  onEndRide?: () => void;
}

const PRIMARY_INDICATOR_IDS = new Set<DashboardIndicatorId>([
  'battery_pct',
  'range',
  'esc_temp',
  'motor_temp',
]);

export const MinimalDashboardView = React.memo(
  ({
    speedStr,
    speedUnit,
    regenWatts,
    powerWatts,
    odometer,
    tempFet,
    tempMotor,
    batteryPct,
    displayRemainingRange,
    elapsedTime,
    displayTrip,
    connected,
    isLight,
    isAmoled,
    labels,
    indicators,
  }: MinimalDashboardViewProps) => {
    const dc = useDashboardColor();
    const { width, height } = useWindowDimensions();
    const compact = height < 760;

    const clampedBatteryPct = Math.max(0, Math.min(100, batteryPct));

    const batteryColor =
      clampedBatteryPct <= 15
        ? dc('#FF3D5A')
        : clampedBatteryPct <= 30
          ? dc('#FFB300')
          : dc('#27D17F');

    const gaugeSize = Math.min(width - 76, compact ? 234 : 264);

    const colors = {
      background: isLight ? dc('#F5F6F9') : isAmoled ? dc('#000000') : dc('#07080C'),
      cardBg: isLight ? dc('#FFFFFF') : isAmoled ? dc('#0A0B0E') : dc('#111319'),
      border: isLight ? dc('#E0E3EB') : dc('#1F222B'),
      text: isLight ? dc('#111318') : dc('#FFFFFF'),
      muted: isLight ? dc('#717682') : dc('#8A8F9B'),
      dimLabel: isLight ? dc('#8B919D') : dc('#6F7480'),
      ringTrack: isLight ? dc('#DCDFE5') : dc('#1C1E24'),
      batteryBg: isLight ? dc('#E3F8EC') : dc('#0A1C12'),
      batteryBorder: isLight ? dc('#1DA362') : batteryColor,
      batteryDivider: isLight ? dc('#C2ECD5') : dc('#163823'),
    };

    const supplementalIndicators = indicators.filter(
      (indicator) => !PRIMARY_INDICATOR_IDS.has(indicator.id),
    );
    const telemetryOpacity = connected ? 1 : 0.55;
    const distanceUnit = speedUnit === 'mph' ? 'mi' : 'km';

    return (
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[
          styles.content,
          compact && styles.compactContent,
          { backgroundColor: colors.background },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top row: Symmetrical REGEN (left) & POWER (right) */}
        <View style={[styles.topRow, { opacity: telemetryOpacity }]}>
          <View style={styles.metricLeft}>
            <Text style={[styles.metricValueLarge, { color: colors.text }]}>
              {Math.round(regenWatts)}
              <Text style={[styles.metricUnitSmall, { color: colors.text }]}> W</Text>
            </Text>
            <Text style={[styles.metricLabel, { color: colors.dimLabel }]}>{labels.regen}</Text>
          </View>

          <View style={styles.metricRight}>
            <Text style={[styles.metricValueLarge, { color: colors.text }]}>
              {Math.round(powerWatts)}
              <Text style={[styles.metricUnitSmall, { color: colors.text }]}> W</Text>
            </Text>
            <Text style={[styles.metricLabel, { color: colors.dimLabel }]}>{labels.power}</Text>
          </View>
        </View>

        {/* Central Hero Gauge + Flanking Controller/Motor Temperatures */}
        <View style={[styles.gaugeContainer, { height: gaugeSize + 18 }]}>
          {/* Clean Main Dial Ring */}
          <View
            style={[
              styles.gaugeDial,
              {
                width: gaugeSize,
                height: gaugeSize,
                borderRadius: gaugeSize / 2,
                borderColor: colors.ringTrack,
              },
            ]}
          >
            {/* Dial Center: Speed, Unit, and Integrated Odometer */}
            <View style={styles.gaugeInnerContent}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.speedNumber,
                  compact && styles.compactSpeedNumber,
                  { color: colors.text, opacity: telemetryOpacity },
                ]}
              >
                {speedStr}
              </Text>

              <Text style={[styles.speedUnitText, { color: colors.muted }]}>
                {speedUnit === 'mph' ? 'mph' : 'km/h'}
              </Text>

              <View style={styles.odometerInsideBlock}>
                <Text style={[styles.odometerNumber, { color: colors.text }]}>
                  {odometer.toFixed(1)}
                  <Text style={[styles.odometerUnit, { color: colors.muted }]}>
                    {' '}
                    {distanceUnit}
                  </Text>
                </Text>
                <Text style={[styles.odometerLabel, { color: colors.dimLabel }]}>
                  {labels.odometer}
                </Text>
              </View>
            </View>
          </View>

          {/* Flanking Temperatures: Controller (Left) and Motor (Right) */}
          <View style={[styles.flankLeft, { opacity: telemetryOpacity }]}>
            <Text style={[styles.flankValue, { color: colors.text }]}>
              {tempFet.toFixed(0)}
              <Text style={[styles.flankUnit, { color: colors.muted }]}> °C</Text>
            </Text>
            <Text style={[styles.flankLabel, { color: colors.dimLabel }]}>{labels.controller}</Text>
          </View>

          <View style={[styles.flankRight, { opacity: telemetryOpacity }]}>
            <Text style={[styles.flankValue, { color: colors.text }]}>
              {tempMotor.toFixed(0)}
              <Text style={[styles.flankUnit, { color: colors.muted }]}> °C</Text>
            </Text>
            <Text style={[styles.flankLabel, { color: colors.dimLabel }]}>{labels.motor}</Text>
          </View>
        </View>

        {/* Battery Container: Physical cell shape with grey border and dynamic charge fill */}
        <View style={styles.batteryContainer}>
          <View
            style={[
              styles.batteryCellBody,
              {
                backgroundColor: colors.batteryBg,
                borderColor: colors.border,
                width: Math.min(width - 76, 276),
              },
            ]}
          >
            {/* Fill bar that dynamically drains based on remaining battery */}
            <View
              testID="minimal-battery-fill"
              style={[
                styles.batteryProgressFill,
                {
                  width: `${clampedBatteryPct}%`,
                  backgroundColor: batteryColor,
                },
              ]}
            />

            <View style={styles.batteryColumn}>
              <Text style={[styles.batteryDigit, { color: colors.text }]}>
                {batteryPct.toFixed(0)}
              </Text>
              <Text style={[styles.batterySmallUnit, { color: colors.dimLabel }]}> %</Text>
            </View>

            <View style={[styles.batteryCellDivider, { backgroundColor: colors.batteryDivider }]} />

            <View style={styles.batteryColumn}>
              <Text style={[styles.batteryDigit, { color: colors.text }]}>
                {displayRemainingRange === null ? '---' : displayRemainingRange.toFixed(0)}
              </Text>
              <Text style={[styles.batterySmallUnit, { color: colors.dimLabel }]}>
                {' '}
                {distanceUnit}
              </Text>
            </View>
          </View>

          {/* Battery Positive Terminal Nub */}
          <View
            style={[
              styles.batteryTerminalNub,
              {
                backgroundColor: colors.batteryBg,
                borderColor: colors.border,
              },
            ]}
          />
        </View>

        {/* Bottom Section: Symmetrical Elapsed Time (left) and Ride Mileage (right) */}
        <View style={styles.bottomSection}>
          <View style={styles.bottomMetricLeft}>
            <Text style={[styles.bottomMetricValue, { color: colors.text }]}>{elapsedTime}</Text>
            <Text style={[styles.bottomMetricLabel, { color: colors.dimLabel }]}>
              {labels.elapsed}
            </Text>
          </View>

          <View style={styles.bottomMetricRight}>
            <Text style={[styles.bottomMetricValue, { color: colors.text }]}>
              {displayTrip.toFixed(1)}
              <Text style={[styles.bottomMetricUnit, { color: colors.muted }]}>
                {' '}
                {distanceUnit}
              </Text>
            </Text>
            <Text style={[styles.bottomMetricLabel, { color: colors.dimLabel }]}>
              {labels.trip}
            </Text>
          </View>
        </View>

        {/* Symmetrical Supplemental Indicators Grid */}
        {supplementalIndicators.length > 0 && (
          <View style={styles.supplementalRow}>
            {supplementalIndicators.map((indicator, index) => {
              const isLastSingle =
                index === supplementalIndicators.length - 1 &&
                supplementalIndicators.length % 2 === 1;
              return (
                <View
                  key={indicator.id}
                  testID={`minimal-indicator-${indicator.id}`}
                  style={[
                    styles.supplementalCard,
                    { backgroundColor: colors.cardBg, borderColor: colors.border },
                    isLastSingle && styles.supplementalCardFull,
                  ]}
                >
                  <Text style={[styles.supplementalLabel, { color: colors.dimLabel }]}>
                    {indicator.label}
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[styles.supplementalValue, { color: indicator.color }]}
                  >
                    {indicator.value}
                    {!!indicator.unit && (
                      <Text style={[styles.supplementalUnit, { color: colors.muted }]}>
                        {' '}
                        {indicator.unit}
                      </Text>
                    )}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    );
  },
);

MinimalDashboardView.displayName = 'MinimalDashboardView';

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    justifyContent: 'space-between',
  },
  compactContent: {
    paddingTop: 4,
    paddingBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    width: '100%',
    marginBottom: 6,
  },
  metricLeft: {
    alignItems: 'flex-start',
  },
  metricRight: {
    alignItems: 'flex-end',
  },
  metricValueLarge: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  metricUnitSmall: {
    fontSize: 16,
    fontWeight: '600',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  gaugeContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  gaugeDial: {
    borderWidth: 11,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  gaugeInnerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  speedNumber: {
    fontSize: 88,
    fontWeight: '900',
    lineHeight: 92,
    letterSpacing: -2,
    textAlign: 'center',
  },
  compactSpeedNumber: {
    fontSize: 72,
    lineHeight: 76,
  },
  speedUnitText: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: -4,
    marginBottom: 8,
  },
  odometerInsideBlock: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  odometerNumber: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  odometerUnit: {
    fontSize: 13,
    fontWeight: '600',
  },
  odometerLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  flankLeft: {
    position: 'absolute',
    left: 4,
    bottom: 22,
    alignItems: 'flex-start',
  },
  flankRight: {
    position: 'absolute',
    right: 4,
    bottom: 22,
    alignItems: 'flex-end',
  },
  flankValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  flankUnit: {
    fontSize: 13,
    fontWeight: '600',
  },
  flankLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  batteryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginVertical: 8,
  },
  batteryCellBody: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    height: 58,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  batteryProgressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 6,
    opacity: 0.28,
  },
  batteryColumn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    zIndex: 2,
  },
  batteryDigit: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  batterySmallUnit: {
    fontSize: 14,
    fontWeight: '600',
  },
  batteryCellDivider: {
    width: 1.5,
    height: 30,
    zIndex: 2,
  },
  batteryTerminalNub: {
    width: 5,
    height: 20,
    borderWidth: 1.5,
    borderLeftWidth: 0,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    marginLeft: -1,
  },
  bottomSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 6,
    paddingTop: 4,
  },
  bottomMetricLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  bottomMetricRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  bottomMetricValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  bottomMetricUnit: {
    fontSize: 13,
    fontWeight: '600',
  },
  bottomMetricLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 3,
    textTransform: 'uppercase',
  },
  supplementalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
    width: '100%',
  },
  supplementalCard: {
    width: '48%',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  supplementalCardFull: {
    width: '100%',
    alignItems: 'center',
  },
  supplementalLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  supplementalValue: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  supplementalUnit: {
    fontSize: 12,
    fontWeight: '500',
  },
});
