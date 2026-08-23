// OnboardingScreen.tsx
// First-launch screen explaining why Settings calibration matters for accurate telemetry.

import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BitDriveLogo } from './BitDriveLogo';

interface OnboardingScreenProps {
  onDismiss: () => void;
}

const SETTINGS_SECTIONS = [
  {
    icon: 'speedometer' as const,
    title: 'SPEED ACCURACY',
    desc: 'Configure motor poles, gear ratio, and wheel diameter so speed and distance calculations match your exact vehicle setup.',
  },
  {
    icon: 'battery' as const,
    title: 'BATTERY CONFIGURATION',
    desc: 'Set your pack voltage (S count), parallel cells (P), and cell capacity (Ah) for accurate battery percentage, range estimates, and energy metrics.',
  },
  {
    icon: 'thermometer-alert' as const,
    title: 'SAFETY THRESHOLDS',
    desc: 'Customize temperature and current warning/danger limits so the dashboard alerts you before components reach critical levels.',
  },
  {
    icon: 'bluetooth-connect' as const,
    title: 'BLUETOOTH & DEVICES',
    desc: 'Scan for VESC controllers nearby, connect to your device, and the dashboard comes to life with real-time telemetry.',
  },
];

export const OnboardingScreen = ({ onDismiss }: OnboardingScreenProps) => {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Header with Logo */}
        <View style={styles.header}>
          <BitDriveLogo theme="dark" />
          <Text style={styles.version}>v1.0.15</Text>
        </View>

        {/* Welcome Title */}
        <Text style={styles.title}>WELCOME TO BITDRIVE</Text>
        <Text style={styles.subtitle}>
          For accurate speed, distance, battery range and safety alerts, configure your vehicle
          specs before your first ride.
        </Text>

        {/* Settings explanation cards */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {SETTINGS_SECTIONS.map((section, idx) => (
            <View key={idx} style={styles.card}>
              <View style={styles.cardIconRow}>
                <MaterialCommunityIcons name={section.icon} size={20} color="#6C63FF" />
                <Text style={styles.cardTitle}>{section.title}</Text>
              </View>
              <Text style={styles.cardDesc}>{section.desc}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Action Buttons */}
        <View style={styles.footer}>
          <Pressable style={styles.primaryBtn} onPress={onDismiss}>
            <Text style={styles.primaryBtnText}>GET STARTED</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={onDismiss}>
            <Text style={styles.secondaryBtnText}>I'll configure later — go to Dashboard</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0F',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderColor: '#1C1C27',
  },
  version: {
    fontFamily: 'Inter',
    fontSize: 10,
    color: '#555566',
    fontWeight: '700',
  },
  title: {
    fontFamily: 'Inter',
    fontSize: 20,
    fontWeight: '800',
    color: '#F0F0FF',
    letterSpacing: 0.5,
    marginTop: 24,
  },
  subtitle: {
    fontFamily: 'Inter',
    fontSize: 13,
    color: '#8888AA',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 16,
    gap: 10,
  },
  card: {
    backgroundColor: '#13131A',
    borderColor: '#2A2A3A',
    borderWidth: 0.5,
    borderRadius: 10,
    padding: 14,
  },
  cardIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  cardTitle: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '700',
    color: '#F0F0FF',
    letterSpacing: 0.8,
  },
  cardDesc: {
    fontFamily: 'Inter',
    fontSize: 11.5,
    color: '#8888AA',
    lineHeight: 17,
    marginLeft: 28,
  },
  footer: {
    paddingVertical: 20,
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: '#6C63FF',
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6C63FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  primaryBtnText: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '800',
    color: '#F0F0FF',
    letterSpacing: 0.8,
  },
  secondaryBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '600',
    color: '#555577',
  },
});
