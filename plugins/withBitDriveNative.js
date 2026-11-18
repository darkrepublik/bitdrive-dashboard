// withBitDriveNative.js
// Expo config plugin that restores the Android native module, background BLE service,
// and home screen widget after `expo prebuild`.

const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const path = require('path');
const fs = require('fs');

function withNativeKotlinFiles(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const backupDir = path.join(modConfig.modRequest.projectRoot, '.android_backup');
      const destDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app/src/main/java/com/bitdrive/dashboard'
      );

      // Copy Kotlin source files
      const ktFiles = [
        'BitDriveNativeModule.kt',
        'BackgroundBleService.kt',
        'BitDriveWidget.kt',
        'WidgetDataManager.kt',
      ];

      for (const file of ktFiles) {
        const src = path.join(backupDir, file);
        const dst = path.join(destDir, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, dst);
          console.log(`[withBitDriveNative] Restored ${file}`);
        }
      }

      // Copy widget layout to res/layout/
      const layoutSrc = path.join(backupDir, 'bitdrive_widget.xml');
      const layoutDst = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app/src/main/res/layout/bitdrive_widget.xml'
      );
      if (fs.existsSync(layoutSrc)) {
        fs.mkdirSync(path.dirname(layoutDst), { recursive: true });
        fs.copyFileSync(layoutSrc, layoutDst);
        console.log('[withBitDriveNative] Restored bitdrive_widget.xml → res/layout/');
      }

      // Copy widget info to res/xml/
      const infoSrc = path.join(backupDir, 'bitdrive_widget_info.xml');
      const infoDst = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app/src/main/res/xml/bitdrive_widget_info.xml'
      );
      if (fs.existsSync(infoSrc)) {
        fs.mkdirSync(path.dirname(infoDst), { recursive: true });
        fs.copyFileSync(infoSrc, infoDst);
        console.log('[withBitDriveNative] Restored bitdrive_widget_info.xml → res/xml/');
      }

      // Merge strings.xml (add BLE notification strings if missing)
      const backupStringsPath = path.join(backupDir, 'strings.xml');
      const currentStringsPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app/src/main/res/values/strings.xml'
      );
      if (fs.existsSync(backupStringsPath) && fs.existsSync(currentStringsPath)) {
        const backupStrings = fs.readFileSync(backupStringsPath, 'utf-8');
        const currentStrings = fs.readFileSync(currentStringsPath, 'utf-8');

        const newLines = [];
        const backupLines = backupStrings.split('\n');
        for (const line of backupLines) {
          const match = line.match(/<string name="([^"]+)">/);
          if (match && !currentStrings.includes(match[1])) {
            newLines.push(line);
          }
        }

        if (newLines.length > 0) {
          const insertPoint = currentStrings.lastIndexOf('</resources>');
          const merged = currentStrings.slice(0, insertPoint) + newLines.join('\n') + '\n</resources>';
          fs.writeFileSync(currentStringsPath, merged, 'utf-8');
          console.log(`[withBitDriveNative] Merged ${newLines.length} strings from backup`);
        }
      }

      return modConfig;
    },
  ]);
}


// Native sources kept in the repo (plugins/native) so `expo prebuild` does not lose them.
const DISPLAY_NATIVE_DIR = path.join(__dirname, 'native');
const DISPLAY_NATIVE_FILES = [
  'BitDriveDisplayModule.kt',
  'BitDriveNativeModule.kt',
  'BitDrivePackage.kt',
];

function withDisplayNativeModule(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const destDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app/src/main/java/com/bitdrive/dashboard'
      );
      fs.mkdirSync(destDir, { recursive: true });

      for (const file of DISPLAY_NATIVE_FILES) {
        const src = path.join(DISPLAY_NATIVE_DIR, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(destDir, file));
          console.log(`[withBitDriveNative] Restored ${file} -> android`);
        }
      }

      // Register the package so the native module is reachable from JS.
      const mainApp = path.join(destDir, 'MainApplication.kt');
      if (fs.existsSync(mainApp)) {
        let content = fs.readFileSync(mainApp, 'utf-8');
        if (!content.includes('add(BitDrivePackage())')) {
          content = content.replace(
            /(\/\/ add\(MyReactNativePackage\(\)\))/,
            '$1\n              add(BitDrivePackage())'
          );
          fs.writeFileSync(mainApp, content, 'utf-8');
          console.log('[withBitDriveNative] Registered BitDrivePackage in MainApplication.kt');
        }
      }

      return modConfig;
    },
  ]);
}

const MISSING_PERMISSIONS = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE',
  'android.permission.POST_NOTIFICATIONS',
];

// Native sources the service and widget need. They live in .android_backup/ (gitignored).
const NATIVE_SOURCE_FILES = [
  'BitDriveNativeModule.kt',
  'BackgroundBleService.kt',
  'BitDriveWidget.kt',
  'WidgetDataManager.kt',
  'bitdrive_widget.xml',
  'bitdrive_widget_info.xml',
];

function nativeSourcesPresent(projectRoot) {
  const backupDir = path.join(projectRoot, '.android_backup');
  return NATIVE_SOURCE_FILES.every((file) => fs.existsSync(path.join(backupDir, file)));
}

function withManifestPatches(config) {
  return withAndroidManifest(config, (modConfig) => {
    const root = modConfig.modResults;
    const manifest = root?.manifest;
    // Without the native sources, declaring the service and widget would reference missing
    // classes and resources (AAPT fails on @xml/bitdrive_widget_info). Skip them then.
    const withNative = nativeSourcesPresent(modConfig.modRequest.projectRoot);
    if (!withNative) {
      console.warn('[withBitDriveNative] Native sources missing in .android_backup/: skipping BackgroundBleService and BitDriveWidget manifest entries.');
    }

    // Add missing permissions for foreground BLE service
    if (manifest) {
      const existingPerms = (manifest['uses-permission'] || []).map(
        (p) => p.$['android:name']
      );
      for (const permName of MISSING_PERMISSIONS) {
        if (!existingPerms.includes(permName)) {
          manifest['uses-permission'] = [
            ...(manifest['uses-permission'] || []),
            { $: { 'android:name': permName } },
          ];
          console.log(`[withBitDriveNative] Added permission: ${permName}`);
        }
      }

      // Restrict to phones and tablets only (excludes Chromebooks, Android TV, Wear OS)
      const requiredFeatures = [
        'android.hardware.touchscreen',
      ];
      for (const featureName of requiredFeatures) {
        const hasFeature = (manifest['uses-feature'] || []).some(
          (f) => f.$['android:name'] === featureName
        );
        if (!hasFeature) {
          manifest['uses-feature'] = [
            ...(manifest['uses-feature'] || []),
            { $: { 'android:name': featureName, 'android:required': 'true' } },
          ];
          console.log(`[withBitDriveNative] Added required feature: ${featureName}`);
        }
      }
    }

    const appElements = manifest?.application;

    if (!appElements || appElements.length === 0) {
      return modConfig;
    }

    const app = appElements[0];

    if (!withNative) {
      return modConfig;
    }

    // Add BackgroundBleService if not present
    const hasService =
      app.service &&
      app.service.some(
        (s) => s.$['android:name'] === '.BackgroundBleService'
      );

    if (!hasService) {
      app.service = [
        ...(app.service || []),
        {
          $: {
            'android:name': '.BackgroundBleService',
            'android:foregroundServiceType': 'connectedDevice',
            'android:exported': 'false',
          },
        },
      ];
      console.log('[withBitDriveNative] Added BackgroundBleService to manifest');
    }

    // Add BitDriveWidget receiver if not present
    const hasWidget =
      app.receiver &&
      app.receiver.some(
        (r) => r.$['android:name'] === '.BitDriveWidget'
      );

    if (!hasWidget) {
      app.receiver = [
        ...(app.receiver || []),
        {
          $: {
            'android:name': '.BitDriveWidget',
            'android:exported': 'true',
          },
          'intent-filter': [
            {
              action: [
                { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              ],
            },
          ],
          'meta-data': [
            {
              $: {
                'android:name': 'android.appwidget.provider',
                'android:resource': '@xml/bitdrive_widget_info',
              },
            },
          ],
        },
      ];
      console.log('[withBitDriveNative] Added BitDriveWidget receiver to manifest');
    }

    return modConfig;
  });
}

module.exports = function withBitDriveNative(config) {
  config = withNativeKotlinFiles(config);
  config = withDisplayNativeModule(config);
  config = withManifestPatches(config);
  return config;
};
