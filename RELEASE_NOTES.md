# VESC BLE Commander - Release History & Version Log

This document records the chronological development history, feature upgrades, bug reports, and resolutions for the **VESC BLE Commander** (BitDrive Dashboard) mobile application.

---

## 📱 Version 1.0.8 (code 9) - [Current]
**Release Date:** May 22, 2026  
**Type:** G-Force Smoothing & Telemetry Expansion

### 🛠️ Changes Implemented:
- **Low-Pass Filtered G-Force:** Replaced raw accelerometer calculations with a net G-Force magnitude ($|G - 1.0|$) smoothed using an Exponential Moving Average ($\alpha = 0.08$) and a noise threshold deadzone ($0.05\text{ G}$) to eliminate engine/road vibration noise.
- **Connective G-Force Tracking:** Configured the accelerometer to run only when connected to the VESC, displaying `-.--` on the dashboard when disconnected to save power.
- **Configurable Connectivity Lock:** Added a setting toggle **"G-FORCE ONLY WHEN CONNECTED"** / **"FUERZA G SOLO CONECTADA"** under settings to allow users to toggle this VESC connectivity lock.
- **GPS Speedometer Session Integration:** Calibrated session metrics (distance, odometer, top speed, average speed, and telemetry logs) to calculate values from mobile GPS when "USAR VELOCIDAD GPS" is active, ensuring complete data consistency.
- **Expanded CSV Session Logging:** Configured the session logger to record 27 telemetry variables including MOSFET temperatures, current metrics, voltages, tachometer readings, amp hours, watt hours, and G-Force. Saved sessions successfully to the history tab.
- **Version Bump:** Bumped app version to `1.0.8` (versionCode: `9`) in `app.json` and `package.json`.

---

## 📱 Version 1.0.7 (code 8)
**Release Date:** May 22, 2026  
**Type:** GPS Speedometer Improvement & Standalone Mode

### 🐛 Bug Fixed:
- Fixed a bug where GPS Speed did not display on the screen unless the app was actively connected to the VESC over Bluetooth.

### 🛠️ Changes Implemented:
- Modified the Dashboard speed display check so the speedometer renders real-time GPS speed even if the VESC connection is offline/disconnected.
- Added automatic checks for Location services and permissions.
- Added a visual alert banner on the Dashboard screen if "USAR VELOCIDAD GPS" is active but phone Location services are disabled globally or Location permissions are denied.
- Filtered out GPS speed jitter/drift when stationary (speeds below 1 km/h are rounded to 0).
- Bumped app version to `1.0.7` (versionCode: `8`) in `app.json` and `package.json`.

---

## 📱 Version 1.0.6 (code 7)
**Release Date:** May 22, 2026  
**Type:** Critical Hotfix & Animation Optimization

### 🐛 Bug Fixed:
- Resolved a catastrophic crash that occurred when clicking **"SEARCH VESC"** on the Bluetooth controller screen.

### 🔍 Root Cause:
- The `Moti` animation library context failed to resolve under React 19 / React Native 0.81.5 in release (production) builds. When mounting `<RadarRipples />` (which utilized `MotiView`), the engine threw:
  ```
  TypeError: Cannot read property 'useContext' of null at Moti
  ```

### 🛠️ Changes Implemented:
- **Removed Moti completely** from all active animated components in the codebase.
- Reimplemented all animations using standard, highly optimized **React Native `Animated` API** running on the native thread (`useNativeDriver: true`):
  - **BLE Scanning Radar** (`src/screens/DevicesScreen.tsx`): Re-engineered expanding ripple loops.
  - **Connection Pill** (`src/components/ConnectionStatusPill.tsx`): Reimplemented the pulse animation with an `Animated.sequence` loop.
  - **Fault Diagnostic Banner** (`src/components/FaultBanner.tsx`): Swapped out Moti transitions for a standard `Animated.spring` slide-down effect.
- Bumed app version to `1.0.6` (versionCode: `7`) in `app.json` and `package.json`.

---

## 📱 Version 1.0.5 (code 6)
**Release Date:** May 22, 2026  
**Type:** Feature Reversion (Diagnostics)

### 🛠️ Changes Implemented:
- Reverted the "Remember Connected Devices" feature back to the visual and functional state of version 1.0.2 to isolate the scanning crash.
- Removed state trackers (`previousDevices`, `lastConnectedDeviceId`) and all related AsyncStorage reading/writing operations.
- Cleaned the layout of `DevicesScreen.tsx` while retaining `FlatList` component overrides (instead of `@shopify/flash-list`) to avoid layout recycling crashes.
- Bumped app version to `1.0.5` (versionCode: `6`).

---

## 📱 Version 1.0.3 & 1.0.4 (code 4 & 5)
**Release Date:** May 20-22, 2026  
**Type:** Optimization & Native JNI Crash Fix

### 🐛 Bug Fixed:
- Fixed a native JNI unboxing crash on Android release builds during Bluetooth scans.

### 🔍 Root Cause:
- Under the New Architecture (`newArchEnabled: true`), release builds undergo strict R8 optimization. This optimized the signatures in `com.bleplx.adapter` to return primitive wrappers. When async BLE events occurred, a null state unboxing resulted in a `NullPointerException`.

### 🛠️ Changes Implemented:
- Added explicit **ProGuard rule exceptions** in `android/app/proguard-rules.pro` to preserve Polidea, RxAndroidBle, and BLE-PLX signatures from obfuscation/optimization.
- (1.0.4) Added experimental "Remember Connected Devices" list which was subsequently isolated as a Moti-related crash point.
- Bumped app version to `1.0.3` (code `4`) and then `1.0.4` (code `5`).

---

## 📱 Version 1.0.2 (code 3)
**Release Date:** May 20, 2026  
**Type:** Major Feature Update & Config Upgrades

### 🛠️ New Features Implemented:
1. **Prevent Screen Sleep (Keep Awake):** Integrated `expo-keep-awake` with a toggle control in Settings to keep the dashboard illuminated while riding.
2. **GPS Speedometer:** Integrated `expo-location` and added a setting toggle to switch the speedometer between VESC RPM calculations and phone GPS speed.
3. **Session Auto-Logging:** Added an "Auto-Record Logs" toggle. When active, connecting to a VESC automatically starts a telemetry logging session, and disconnecting automatically exports a CSV data log.
4. **Logs Screen Spanish Translation:** Added full Spanish translation dictionary bindings for all UI charts, labels, session metrics, and histories.
5. **Config Cleanup:** Removed the "Motor Warnings/Limits" inputs from the Settings Screen layout and state validations.
6. **Adaptive Branding Assets:** Updated app icons with a black-to-orange custom launcher aesthetic, and a transparent pixel graphic for the splash preloader.
7. **Minecraft Font Preloading:** Implemented local preloading for the retro `Minecraft.ttf` asset.
- Bumped app version to `1.0.2` (versionCode: `3`).

---

## 📱 Version 1.0.1 (code 2)
**Release Date:** May 19, 2026  
**Type:** Layout Calibration & Fonts

### 🛠️ Changes Implemented:
- Preloaded standard digital monospace configurations.
- Adjusted telemetry grid packing to fit neatly above bottom-aligned screen battery bars.
- Resized dashboard speedometer numbers to prevent overflow or wrapping at high speeds (100+ km/h).

---

## 📱 Version 1.0.0 (code 1)
**Release Date:** May 19, 2026  
**Type:** Initial Release Baseline

### 🛠️ Features:
- Real-time Skia canvas telemetry gauges.
- 3x3 telemetry grid (Master & Slave VESC link monitor).
- Dynamic light/dark theme settings.
- CSV session logs export mechanism.
