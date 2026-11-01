// AppUpdater.ts
// Handles checking for remote releases from the public GitHub repository and prompting update.

import { Linking } from 'react-native';
import appConfig from '../../app.json';

export const CURRENT_APP_VERSION = appConfig.expo.version || '1.0.30';
export const RELEASE_REPO = 'darkrepublik/BitDrive-Release';
export const FALLBACK_RELEASE_REPO = 'darkrepublik/bitdrive-dashboard';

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

/**
 * Checks GitHub Releases API for the latest release in the public release repository.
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

  for (const repo of reposToCheck) {
    try {
      const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: {
          Accept: 'application/vnd.github.v3+json',
        },
      });

      if (!response.ok) {
        continue;
      }

      const data = await response.json();
      const tagName: string = data.tag_name || '';
      const cleanLatest = tagName.replace(/^v/, '').trim();

      if (!cleanLatest) continue;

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
    }
  }

  return defaultInfo;
}

/**
 * Opens browser or downloader for the APK release asset.
 */
export async function downloadAndInstallUpdate(updateInfo: UpdateInfo): Promise<boolean> {
  const url = updateInfo.apkDownloadUrl || updateInfo.releaseUrl;
  try {
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
      return true;
    }
    // Fallback direct open
    await Linking.openURL(updateInfo.releaseUrl);
    return true;
  } catch (err) {
    console.error('[AppUpdater] Failed to open download URL:', err);
    return false;
  }
}
