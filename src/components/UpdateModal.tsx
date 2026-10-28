// UpdateModal.tsx
// Modal dialog prompting user to update the app when a newer version is published on GitHub.

import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import { UpdateInfo, downloadAndInstallUpdate } from '../utils/AppUpdater';

interface UpdateModalProps {
  visible: boolean;
  updateInfo: UpdateInfo | null;
  onDismiss: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ visible, updateInfo, onDismiss }) => {
  const settings = useVescStore((state) => state.settings);
  const lang = settings.language || 'en';
  const t = TRANSLATIONS[lang];
  const isLight = settings.theme === 'light';
  const isAmoled = settings.amoled_mode ?? false;

  if (!updateInfo || !visible) return null;

  const themeBg = isAmoled ? '#000000' : isLight ? '#FFFFFF' : '#0E0E18';
  const themeCardBg = isLight ? '#F5F5FA' : '#141424';
  const themeBorder = isLight ? '#E2E2EC' : '#222238';
  const themeText = isLight ? '#111122' : '#FFFFFF';
  const themeSub = isLight ? '#666677' : '#8888AA';

  const handleDownload = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await downloadAndInstallUpdate(updateInfo);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onDismiss}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: themeBg, borderColor: themeBorder }]}>
          {/* Header Icon & Title */}
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="rocket-launch" size={32} color="#6C63FF" />
          </View>

          <Text style={[styles.title, { color: themeText }]}>
            {t.updateAvailable || 'Update Available!'}
          </Text>
          <Text style={[styles.subtitle, { color: themeSub }]}>
            {t.updateSubtitle || 'A new version of BitDrive Dashboard is ready.'}
          </Text>

          {/* Versions Badge */}
          <View
            style={[
              styles.versionsBadge,
              { backgroundColor: themeCardBg, borderColor: themeBorder },
            ]}
          >
            <View style={styles.versionCol}>
              <Text style={[styles.versionLabel, { color: themeSub }]}>
                {t.currentVersion || 'CURRENT'}
              </Text>
              <Text style={[styles.versionValue, { color: themeSub }]}>
                v{updateInfo.currentVersion}
              </Text>
            </View>
            <MaterialCommunityIcons name="arrow-right-bold" size={18} color="#6C63FF" />
            <View style={styles.versionCol}>
              <Text style={[styles.versionLabel, { color: '#00E676' }]}>
                {t.newVersion || 'NEW'}
              </Text>
              <Text style={[styles.versionValue, { color: '#00E676' }]}>
                v{updateInfo.latestVersion}
              </Text>
            </View>
          </View>

          {/* Release Notes */}
          {!!updateInfo.releaseNotes && (
            <View
              style={[
                styles.notesContainer,
                { backgroundColor: themeCardBg, borderColor: themeBorder },
              ]}
            >
              <Text style={[styles.notesHeading, { color: themeSub }]}>
                {t.releaseNotes || "WHAT'S NEW:"}
              </Text>
              <ScrollView style={styles.notesScroll} nestedScrollEnabled={true}>
                <Text style={[styles.notesText, { color: themeText }]}>
                  {updateInfo.releaseNotes}
                </Text>
              </ScrollView>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonsCol}>
            <Pressable
              style={({ pressed }) => [styles.downloadBtn, pressed && styles.btnPressed]}
              onPress={handleDownload}
            >
              <MaterialCommunityIcons name="download" size={18} color="#FFFFFF" />
              <Text style={styles.downloadBtnText}>
                {t.downloadUpdate || 'DOWNLOAD UPDATE (.APK)'}
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.dismissBtn, pressed && styles.btnPressed]}
              onPress={onDismiss}
            >
              <Text style={[styles.dismissBtnText, { color: themeSub }]}>
                {t.remindLater || 'Remind Me Later'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 16,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#6C63FF22',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: 'Orbitron-Bold',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontFamily: 'Inter',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  versionsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  versionCol: {
    alignItems: 'center',
  },
  versionLabel: {
    fontFamily: 'Inter',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  versionValue: {
    fontFamily: 'JetBrains Mono',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  notesContainer: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    maxHeight: 140,
    marginBottom: 20,
  },
  notesHeading: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  notesScroll: {
    maxHeight: 100,
  },
  notesText: {
    fontFamily: 'Inter',
    fontSize: 11,
    lineHeight: 16,
  },
  buttonsCol: {
    width: '100%',
    gap: 10,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6C63FF',
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
  },
  downloadBtnText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  dismissBtn: {
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtnText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '600',
  },
  btnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
