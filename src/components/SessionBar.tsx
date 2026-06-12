// SessionBar.tsx
// Fixed bottom analytics strip showing Distance, Duration, Amp Hours, and Fault Code status.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useVescStore } from '../store/useVescStore';
import { kmToMi } from '../utils/constants';

export const SessionBar = () => {
  const sessionDistance = useVescStore((state) => state.sessionDistance);
  const sessionDuration = useVescStore((state) => state.sessionDuration);
  const settings = useVescStore((state) => state.settings);
  const activeEscId = useVescStore((state) => state.activeEscId);
  const values = useVescStore((state) => state.values[activeEscId]);
  const connectionState = useVescStore((state) => state.connectionState);

  // Formatting session time
  const formatTime = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = Math.floor(totalSecs % 60);
    return [
      hrs.toString().padStart(2, '0'),
      mins.toString().padStart(2, '0'),
      secs.toString().padStart(2, '0'),
    ].join(':');
  };

  const isMph = settings.speed_unit === 'mph';
  const convertedDistance = isMph ? kmToMi(sessionDistance) : sessionDistance;
  const displayDistance = connectionState === 'connected' ? `${convertedDistance.toFixed(2)}` : '0.00';
  const distanceUnit = isMph ? 'mi' : 'km';
  
  const displayTime = connectionState === 'connected' ? formatTime(sessionDuration) : '00:00:00';
  const displayAh = connectionState === 'connected' && values ? `${values.amp_hours.toFixed(3)}` : '0.000';
  
  const faultCode = connectionState === 'connected' && values ? values.fault_code : 0;
  const faultText = faultCode === 0 ? 'OK' : `ERR:${faultCode}`;
  const faultColor = faultCode === 0 ? '#00E676' : '#FF3D5A';

  return (
    <View style={styles.container}>
      <View style={styles.statBox}>
        <Text style={styles.label}>DISTANCE</Text>
        <Text style={styles.value}>{displayDistance}<Text style={styles.unit}>{distanceUnit}</Text></Text>
      </View>
      
      <View style={styles.separator} />

      <View style={styles.statBox}>
        <Text style={styles.label}>ELAPSED</Text>
        <Text style={styles.value}>{displayTime}</Text>
      </View>

      <View style={styles.separator} />

      <View style={styles.statBox}>
        <Text style={styles.label}>ENERGY</Text>
        <Text style={styles.value}>{displayAh}<Text style={styles.unit}>Ah</Text></Text>
      </View>

      <View style={styles.separator} />

      <View style={styles.statBox}>
        <Text style={styles.label}>DIAGS</Text>
        <Text style={[styles.value, { color: faultColor }]}>{faultText}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0D0D14',
    borderTopWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#2A2A3A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 62,
    width: '100%',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: {
    width: 0.5,
    height: 30,
    backgroundColor: '#2A2A3A',
  },
  label: {
    fontFamily: 'Inter',
    fontSize: 10.5,
    fontWeight: '700',
    color: '#8888AA',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  value: {
    fontFamily: 'JetBrains Mono',
    fontSize: 15,
    fontWeight: '500',
    color: '#F0F0FF',
  },
  unit: {
    fontFamily: 'Inter',
    fontSize: 10.5,
    color: '#8888AA',
    marginLeft: 1,
    fontWeight: '600',
  },
});
