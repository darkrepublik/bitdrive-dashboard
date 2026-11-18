// AppUpdater.ts
// Handles checking for remote releases from the public GitHub repository and prompting update.

import { Linking, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import BitDriveNative from '../native/BitDriveNative';
import appConfig from '../../app.json';

export const CURRENT_APP_VERSION = appConfig.expo.version || '1.0.34';
export const RELEASE_REPO = 'darkrepublik/BitDrive-Release';
export const FALLBACK_RELEASE_REPO = 'darkrepublik/bitdrive-dashboard';

/** Status returned by the JS no-op stub of BitDriveNative.installApk when the native module is missing. */
export const NATIVE_STUB_STATUS = 'NOOP';

export interface UpdateInfo {
  isAvailable: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  releaseUrl: string;
  apkDownloadUrl: string | null;
  publishedAt: string;
}

/**
 * Compares two semantic version strings (e.g. "1.0.27" vs "1.0.26").
 * Returns > 0 if v1 > v2, < 0 if v1 < v2, and 0 if equal.
 */
export function compareVersions(v1: string, v2: string): number {
  const clean1 = v1.replace(/^v/, '').trim();
  const clean2 = v2.replace(/^v/, '').trim();

  const parts1 = clean1.split('.').map((p) => parseInt(p, 10) || 0);
  const parts2 = clean2.split('.').map((p) => parseInt(p, 10) || 0);

  const maxLen = Math.max(parts1.length, parts2.length);
  for (let i = 0; i < maxLen; i++) {
    const num1 = parts1[i] ?? 0;
    const num2 = parts2[i] ?? 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

async function fetchRepoRelease(repo: string): Promise<UpdateInfo | null> {
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github.v3+json',
      },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const tagName: string = data.tag_name || '';
    const cleanLatest = tagName.replace(/^v/, '').trim();

    if (!cleanLatest) return null;

    const isNewer = compareVersions(cleanLatest, CURRENT_APP_VERSION) > 0;

    // Locate .apk asset if present
    let apkUrl: string | null = null;
    if (Array.isArray(data.assets)) {
      const apkAsset = data.assets.find(
        (a: any) =>
          typeof a.name === 'string' &&
          a.name.toLowerCase().endsWith('.apk') &&
          typeof a.browser_download_url === 'string',
      );
      if (apkAsset) {
        apkUrl = apkAsset.browser_download_url;
      }
    }

    return {
      isAvailable: isNewer,
      currentVersion: CURRENT_APP_VERSION,
      latestVersion: cleanLatest,
      releaseName: data.name || `v${cleanLatest}`,
      releaseNotes: data.body || '',
      releaseUrl: data.html_url || `https://github.com/${repo}/releases/tag/${tagName}`,
      apkDownloadUrl: apkUrl,
      publishedAt: data.published_at || '',
    };
  } catch (err) {
    console.warn(`[AppUpdater] Failed checking updates on ${repo}:`, err);
    return null;
  }
}

/**
 * Checks GitHub Releases API for the latest release in the public release repository.
 * Queries all provider repositories in parallel asynchronously.
 */
export async function checkForAppUpdates(): Promise<UpdateInfo> {
  const defaultInfo: UpdateInfo = {
    isAvailable: false,
    currentVersion: CURRENT_APP_VERSION,
    latestVersion: CURRENT_APP_VERSION,
    releaseName: '',
    releaseNotes: '',
    releaseUrl: `https://github.com/${RELEASE_REPO}/releases`,
    apkDownloadUrl: null,
    publishedAt: '',
  };

  const reposToCheck = [RELEASE_REPO, FALLBACK_RELEASE_REPO];

  // Request all release providers concurrently
  const results = await Promise.allSettled(
    reposToCheck.map((repo) => fetchRepoRelease(repo)),
  );

  let bestUpdate: UpdateInfo | null = null;
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value) {
      if (
        !bestUpdate ||
        compareVersions(r.value.latestVersion, bestUpdate.latestVersion) > 0
      ) {
        bestUpdate = r.value;
      }
    }
  }

  return bestUpdate || defaultInfo;
}

/**
 * Direct in-app APK downloader and installer.
 * Downloads the APK into local cache with progress updates and then launches
 * the native Android package installer without opening an external browser.
 */
export async function downloadAndInstallApk(
  apkUrl: string,
  onProgress?: (percent: number, writtenBytes: number, totalBytes: number) => void,
): Promise<{ success: boolean; status: string; localUri?: string }> {
  if (Platform.OS !== 'android') {
    // Non-android platform fallback
    await Linking.openURL(apkUrl);
    return { success: true, status: 'BROWSER_OPENED' };
  }

  try {
    const targetPath = `${FileSystem.cacheDirectory}BitDrive-Update.apk`;

    // Ensure clean state before starting download
    const info = await FileSystem.getInfoAsync(targetPath);
    if (info.exists) {
      await FileSystem.deleteAsync(targetPath, { idempotent: true });
    }

    const downloadResumable = FileSystem.createDownloadResumable(
      apkUrl,
      targetPath,
      {},
      (downloadProgress) => {
        const total = downloadProgress.totalBytesExpectedToWrite;
        const written = downloadProgress.totalBytesWritten;
        const pct = total > 0 ? Math.min(100, Math.round((written / total) * 100)) : 0;
        onProgress?.(pct, written, total);
      },
    );

    const result = await downloadResumable.downloadAsync();
    if (!result?.uri) {
      throw new Error('Download failed: No file URI was returned');
    }

    // Launch native package installer
    const status = await BitDriveNative.installApk(result.uri);
    if (status === NATIVE_STUB_STATUS) {
      // The native module is not linked (JS fell back to its no-op stub), so nothing was
      // launched. Don't fail silently: let the browser download/install the APK instead.
      console.warn('[AppUpdater] Native installer unavailable, opening download in browser');
      try {
        await Linking.openURL(apkUrl);
      } catch {}
      return { success: false, status, localUri: result.uri };
    }
    return { success: true, status, localUri: result.uri };
  } catch (err: any) {
    console.error('[AppUpdater] Direct download & install failed:', err);
    // If direct install fails, fallback to opening download URL in browser
    try {
      await Linking.openURL(apkUrl);
    } catch {}
    return { success: false, status: err?.message || 'FAILED' };
  }
}

/**
 * Downloads and installs update. If on Android with APK URL, downloads in-app and launches installer.
 * Otherwise falls back to opening browser release page.
 */
export async function downloadAndInstallUpdate(
  updateInfo: UpdateInfo,
  onProgress?: (percent: number, writtenBytes: number, totalBytes: number) => void,
): Promise<boolean> {
  const apkUrl = updateInfo.apkDownloadUrl;
  if (apkUrl && Platform.OS === 'android') {
    const res = await downloadAndInstallApk(apkUrl, onProgress);
    return res.success;
  }

  const fallbackUrl = updateInfo.apkDownloadUrl || updateInfo.releaseUrl;
  try {
    await Linking.openURL(fallbackUrl);
    return true;
  } catch (err) {
    console.error('[AppUpdater] Failed to open download URL:', err);
    return false;
  }
}
