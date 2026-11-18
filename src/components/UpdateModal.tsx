// UpdateModal.tsx
// Modal dialog prompting user to update the app when a newer version is published on GitHub.

import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Platform,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVescStore } from '../store/useVescStore';
import { TRANSLATIONS } from '../utils/translations';
import { UpdateInfo, downloadAndInstallApk, downloadAndInstallUpdate } from '../utils/AppUpdater';
import BitDriveNative from '../native/BitDriveNative';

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

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0); // 0..100
  const [writtenMb, setWrittenMb] = useState('0');
  const [totalMb, setTotalMb] = useState('0');
  const [downloadStatusText, setDownloadStatusText] = useState<string | null>(null);
  const [downloadedUri, setDownloadedUri] = useState<string | null>(null);
  const [permissionNeeded, setPermissionNeeded] = useState(false);

  if (!updateInfo || !visible) return null;

  const themeBg = isAmoled ? '#000000' : isLight ? '#FFFFFF' : '#0E0E18';
  const themeCardBg = isLight ? '#F5F5FA' : '#141424';
  const themeBorder = isLight ? '#E2E2EC' : '#222238';
  const themeText = isLight ? '#111122' : '#FFFFFF';
  const themeSub = isLight ? '#666677' : '#8888AA';

  const handleDismiss = () => {
    if (!isDownloading) {
      setIsDownloading(false);
      setDownloadProgress(0);
      setPermissionNeeded(false);
      setDownloadStatusText(null);
      setDownloadedUri(null);
      onDismiss();
    }
  };

  const handleDownload = async () => {
    // If APK is already downloaded, launch installer directly
    if (downloadedUri) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setDownloadStatusText(t.installingUpdate);
      try {
        const res = await BitDriveNative.installApk(downloadedUri);
        if (res === 'PERMISSION_REQUIRED') {
          setPermissionNeeded(true);
        } else if (res !== 'INSTALL_LAUNCHED' && updateInfo.apkDownloadUrl) {
          // Native installer unavailable: fall back to the browser download.
          await Linking.openURL(updateInfo.apkDownloadUrl);
        }
      } catch (e) {
        console.error('[UpdateModal] Install failed:', e);
        setDownloadStatusText(null);
      }
      return;
    }

    try {
      setIsDownloading(true);
      setDownloadProgress(0);
      setPermissionNeeded(false);
      setDownloadStatusText(t.downloadingUpdate);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const apkUrl = updateInfo.apkDownloadUrl;
      if (apkUrl && Platform.OS === 'android') {
        const res = await downloadAndInstallApk(apkUrl, (pct, written, total) => {
          setDownloadProgress(pct);
          setWrittenMb((written / (1024 * 1024)).toFixed(1));
          setTotalMb((total / (1024 * 1024)).toFixed(1));
        });

        if (res.localUri) {
          setDownloadedUri(res.localUri);
        }

        if (res.status === 'PERMISSION_REQUIRED') {
          setPermissionNeeded(true);
          setDownloadStatusText(null);
          setIsDownloading(false);
        } else if (res.status === 'INSTALL_LAUNCHED') {
          setDownloadStatusText(t.installingUpdate);
        } else {
          setIsDownloading(false);
        }
      } else {
        // Fallback for non-Android
        await downloadAndInstallUpdate(updateInfo);
        setIsDownloading(false);
      }
    } catch (e) {
      console.error('[UpdateModal] Download failed:', e);
      setIsDownloading(false);
      setDownloadStatusText(null);
    }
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

          {/* Download Progress Bar */}
          {isDownloading && (
            <View style={styles.progressContainer}>
              <View style={styles.progressLabelRow}>
                <Text style={[styles.progressStatusText, { color: themeText }]}>
                  {downloadStatusText || t.downloadingUpdate}
                </Text>
                <Text style={[styles.progressPctText, { color: '#00E676' }]}>
                  {`${downloadProgress}%`}
                </Text>
              </View>
              <View
                style={[
                  styles.progressBarBg,
                  { backgroundColor: themeCardBg, borderColor: themeBorder },
                ]}
              >
                <View style={[styles.progressBarFill, { width: `${downloadProgress}%` }]} />
              </View>
              {totalMb !== '0' && (
                <Text style={[styles.progressBytesText, { color: themeSub }]}>
                  {`${writtenMb} MB / ${totalMb} MB`}
                </Text>
              )}
            </View>
          )}

          {/* Unknown Apps Permission Prompt */}
          {permissionNeeded && (
            <View style={styles.permissionBox}>
              <MaterialCommunityIcons name="shield-alert-outline" size={18} color="#FFB300" />
              <View style={{ flex: 1 }}>
                <Text style={styles.permissionText}>{t.installPermissionRequired}</Text>
                <Pressable
                  style={styles.openSettingsBtn}
                  onPress={() => BitDriveNative.openInstallPermissionSettings()}
                >
                  <Text style={styles.openSettingsText}>
                    {lang === 'es' ? 'ABRIR AJUSTES DE PERMISOS' : 'OPEN PERMISSION SETTINGS'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonsCol}>
            <Pressable
              style={({ pressed }) => [
                styles.downloadBtn,
                isDownloading && downloadProgress < 100 && styles.btnDisabled,
                downloadedUri && { backgroundColor: '#00E676' },
                pressed && styles.btnPressed,
              ]}
              disabled={isDownloading && downloadProgress < 100}
              onPress={handleDownload}
            >
              {isDownloading && downloadProgress < 100 ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialCommunityIcons
                  name={downloadedUri ? 'cellphone-arrow-down' : 'download'}
                  size={18}
                  color={downloadedUri ? '#000000' : '#FFFFFF'}
                />
              )}
              <Text
                style={[styles.downloadBtnText, downloadedUri && { color: '#000000' }]}
              >
                {downloadedUri
                  ? t.retryInstall
                  : isDownloading
                    ? `${t.downloadingUpdate} (${downloadProgress}%)`
                    : t.downloadUpdate}
              </Text>
            </Pressable>

            {!isDownloading && (
              <Pressable
                style={({ pressed }) => [styles.dismissBtn, pressed && styles.btnPressed]}
                onPress={handleDismiss}
              >
                <Text style={[styles.dismissBtnText, { color: themeSub }]}>
                  {t.remindLater || 'Remind Me Later'}
                </Text>
              </Pressable>
            )}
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
  btnDisabled: {
    opacity: 0.65,
  },
  progressContainer: {
    width: '100%',
    marginBottom: 16,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressStatusText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '600',
  },
  progressPctText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 12,
    fontWeight: '800',
  },
  progressBarBg: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#00E676',
    borderRadius: 4,
  },
  progressBytesText: {
    fontFamily: 'JetBrains Mono',
    fontSize: 10,
    marginTop: 4,
    textAlign: 'right',
  },
  permissionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    width: '100%',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FFB30018',
    borderColor: '#FFB30044',
    borderWidth: 1,
    marginBottom: 16,
  },
  permissionText: {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#FFB300',
    lineHeight: 15,
  },
  openSettingsBtn: {
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: '#FFB300',
    alignSelf: 'flex-start',
  },
  openSettingsText: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '800',
    color: '#000000',
  },
});
