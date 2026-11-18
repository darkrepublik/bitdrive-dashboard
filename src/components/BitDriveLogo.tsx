// BitDriveLogo.tsx
// Self-contained pixel-art logo matching the SVG design for both light and dark themes.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDashboardColor } from '../hooks/useDashboardColor';

interface BitDriveLogoProps {
  theme?: 'light' | 'dark';
}

const LOGO_COLORS = [
  '#00FF3A', // Green (D)
  '#90FF00', // Light Green (A)
  '#FFF800', // Yellow (S)
  '#FFC400', // Amber (H)
  '#FF9C16', // Orange (B)
  '#FF653A', // Light Red (O)
  '#FF3F00', // Dark Orange (A)
  '#FF000A', // Red (R)
  '#FF000A', // Red (D)
];

const DASHBOARD_LETTERS = ['D', 'A', 'S', 'H', 'B', 'O', 'A', 'R', 'D'];

export const BitDriveLogo = ({ theme = 'dark' }: BitDriveLogoProps) => {
  const isLight = theme === 'light';
  const dc = useDashboardColor();
  const textColor = dc(isLight ? '#000000' : '#FFFFFF');

  return (
    <View style={styles.container}>
      {/* Top Brand Name - Distributed evenly to match bottom row width */}
      <View style={styles.brandRow}>
        {['B', 'i', 't', 'D', 'r', 'i', 'v', 'e'].map((letter, idx) => (
          <Text key={`brand-char-${idx}`} style={[styles.brandText, { color: textColor }]}>
            {letter}
          </Text>
        ))}
      </View>

      {/* Bottom Segmented Dashboard Tag */}
      <View style={styles.squaresRow}>
        {DASHBOARD_LETTERS.map((letter, idx) => (
          <View
            key={`logo-sq-${idx}`}
            style={[styles.square, { backgroundColor: dc(LOGO_COLORS[idx]) }]}
          >
            <Text style={styles.squareText}>{letter}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 117.9,
    paddingHorizontal: 0.5,
  },
  brandText: {
    fontFamily: 'Minecraft',
    fontSize: 15.5,
    fontWeight: '900',
    lineHeight: 18,
  },
  squaresRow: {
    flexDirection: 'row',
    marginTop: 2.5,
    gap: 1.8,
    width: 117.9,
  },
  square: {
    width: 11.5,
    height: 11.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0.5,
  },
  squareText: {
    fontFamily: 'monospace',
    fontSize: 7.5,
    fontWeight: '900',
    color: '#000000',
    lineHeight: 9,
    textAlign: 'center',
  },
});
export default BitDriveLogo;
