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
    const { width, height } = useWindowDimensions();
    const compact = height < 740;
    const gaugeSize = Math.min(width - 64, compact ? 250 : 300);
    const colors = {
      background: isLight ? '#FFFFFF' : isAmoled ? '#000000' : '#07080C',
      surface: isLight ? '#F4F5F7' : isAmoled ? '#08090B' : '#111318',
      text: isLight ? '#111318' : '#F7F8FA',
      muted: isLight ? '#646A73' : '#9298A3',
      ring: isLight ? '#D9DCE1' : '#24272D',
      border: isLight ? '#D5D8DE' : '#2C3038',
      accent: '#27D17F',
      regen: isLight ? '#087A4B' : '#56E3A0',
      power: isLight ? '#9A5C00' : '#F5B942',
    };
    const supplementalIndicators = indicators.filter(
      (indicator) => !PRIMARY_INDICATOR_IDS.has(indicator.id),
    );
    const telemetryOpacity = connected ? 1 : 0.52;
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
        <View style={[styles.powerRow, { opacity: telemetryOpacity }]}>
          <Metric
            value={Math.round(regenWatts).toString()}
            unit="W"
            label={labels.regen}
            align="left"
            valueColor={colors.regen}
            mutedColor={colors.muted}
          />
          <Metric
            value={Math.round(powerWatts).toString()}
            unit="W"
            label={labels.power}
            align="right"
            valueColor={colors.power}
            mutedColor={colors.muted}
          />
        </View>

        <View style={[styles.gaugeSection, compact && styles.compactGaugeSection]}>
          <View
            style={[
              styles.gauge,
              {
                width: gaugeSize,
                height: gaugeSize,
                borderRadius: gaugeSize / 2,
                borderColor: colors.ring,
              },
            ]}
          >
            <View
              style={[
                styles.gaugeAccent,
                {
                  width: gaugeSize,
                  height: gaugeSize,
                  borderRadius: gaugeSize / 2,
                  borderBottomColor: colors.accent,
                },
              ]}
            />
            <View style={styles.speedBlock}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.speedValue,
                  compact && styles.compactSpeedValue,
                  { color: colors.text, opacity: telemetryOpacity },
                ]}
              >
                {speedStr}
              </Text>
              <Text style={[styles.speedUnit, { color: colors.muted }]}>
                {speedUnit === 'mph' ? 'mph' : 'km/h'}
              </Text>
            </View>
          </View>

          <View style={styles.odometerBlock}>
            <Text style={[styles.odometerValue, { color: colors.text }]}>
              {odometer.toFixed(1)}
              <Text style={[styles.inlineUnit, { color: colors.muted }]}> {distanceUnit}</Text>
            </Text>
            <Text style={[styles.label, { color: colors.muted }]}>{labels.odometer}</Text>
          </View>
        </View>

        <View style={[styles.temperatureRow, { opacity: telemetryOpacity }]}>
          <Metric
            value={tempFet.toFixed(0)}
            unit="°C"
            label={labels.controller}
            align="left"
            valueColor={colors.text}
            mutedColor={colors.muted}
          />
          <Metric
            value={tempMotor.toFixed(0)}
            unit="°C"
            label={labels.motor}
            align="right"
            valueColor={colors.text}
            mutedColor={colors.muted}
          />
        </View>

        <View
          style={[
            styles.batteryCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.batteryFill,
              {
                backgroundColor: colors.accent,
                width: `${Math.max(0, Math.min(100, batteryPct))}%`,
              },
            ]}
          />
          <View style={styles.batteryMetric}>
            <Text style={[styles.batteryValue, { color: colors.text }]}>
              {batteryPct.toFixed(0)}
            </Text>
            <Text style={[styles.batteryUnit, { color: colors.muted }]}>%</Text>
            <Text style={[styles.batteryLabel, { color: colors.muted }]}>{labels.battery}</Text>
          </View>
          <View style={[styles.batteryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.batteryMetric}>
            <Text style={[styles.batteryValue, { color: colors.text }]}>
              {displayRemainingRange === null ? '---' : displayRemainingRange.toFixed(0)}
            </Text>
            <Text style={[styles.batteryUnit, { color: colors.muted }]}>{distanceUnit}</Text>
            <Text style={[styles.batteryLabel, { color: colors.muted }]}>{labels.range}</Text>
          </View>
        </View>

        {supplementalIndicators.length > 0 && (
          <View style={styles.indicatorRow}>
            {supplementalIndicators.map((indicator) => (
              <View
                key={indicator.id}
                testID={`minimal-indicator-${indicator.id}`}
                style={[styles.indicatorCard, { backgroundColor: colors.surface }]}
              >
                <Text style={[styles.indicatorLabel, { color: colors.muted }]}>
                  {indicator.label}
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.indicatorValue, { color: indicator.color }]}
                >
                  {indicator.value}
                  {!!indicator.unit && (
                    <Text style={[styles.indicatorUnit, { color: colors.muted }]}>
                      {' '}
                      {indicator.unit}
                    </Text>
                  )}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.rideRow}>
          <Metric
            value={elapsedTime}
            unit=""
            label={labels.elapsed}
            align="left"
            valueColor={colors.text}
            mutedColor={colors.muted}
          />
          <Metric
            value={displayTrip.toFixed(1)}
            unit={distanceUnit}
            label={labels.trip}
            align="right"
            valueColor={colors.text}
            mutedColor={colors.muted}
          />
        </View>
      </ScrollView>
    );
  },
);

MinimalDashboardView.displayName = 'MinimalDashboardView';

const Metric = ({
  value,
  unit,
  label,
  align,
  valueColor,
  mutedColor,
}: {
  value: string;
  unit: string;
  label: string;
  align: 'left' | 'right';
  valueColor: string;
  mutedColor: string;
}) => (
  <View style={[styles.metric, align === 'right' && styles.metricRight]}>
    <Text style={[styles.metricValue, { color: valueColor }]}>
      {value}
      {!!unit && <Text style={[styles.metricUnit, { color: mutedColor }]}> {unit}</Text>}
    </Text>
    <Text style={[styles.label, { color: mutedColor }]}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    justifyContent: 'space-between',
    gap: 12,
  },
  compactContent: {
    gap: 8,
    paddingTop: 6,
    paddingBottom: 8,
  },
  powerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metric: {
    flex: 1,
    alignItems: 'flex-start',
  },
  metricRight: {
    alignItems: 'flex-end',
  },
  metricValue: {
    fontFamily: 'Inter',
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricUnit: {
    fontSize: 13,
    fontWeight: '500',
  },
  label: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  gaugeSection: {
    alignItems: 'center',
    marginTop: -4,
  },
  compactGaugeSection: {
    marginTop: -10,
  },
  gauge: {
    borderWidth: 15,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  gaugeAccent: {
    position: 'absolute',
    borderWidth: 15,
    borderColor: 'transparent',
    transform: [{ rotate: '-35deg' }],
  },
  speedBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '72%',
  },
  speedValue: {
    fontFamily: 'Inter',
    fontSize: 128,
    lineHeight: 132,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  compactSpeedValue: {
    fontSize: 108,
    lineHeight: 112,
  },
  speedUnit: {
    fontFamily: 'Inter',
    fontSize: 17,
    marginTop: -6,
  },
  odometerBlock: {
    alignItems: 'center',
    marginTop: -52,
    zIndex: 2,
  },
  odometerValue: {
    fontFamily: 'Inter',
    fontSize: 30,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  inlineUnit: {
    fontSize: 13,
    fontWeight: '500',
  },
  temperatureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  batteryCard: {
    minHeight: 82,
    borderWidth: 1.5,
    borderRadius: 14,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
  },
  batteryFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.16,
  },
  batteryMetric: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  batteryValue: {
    fontFamily: 'Inter',
    fontSize: 40,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  batteryUnit: {
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },
  batteryLabel: {
    width: '100%',
    textAlign: 'center',
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.7,
  },
  batteryDivider: {
    width: 1,
    height: 50,
  },
  indicatorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  indicatorCard: {
    minWidth: '30%',
    flex: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 5,
    alignItems: 'center',
  },
  indicatorLabel: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  indicatorValue: {
    fontFamily: 'JetBrains Mono',
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  indicatorUnit: {
    fontSize: 10,
  },
  rideRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
