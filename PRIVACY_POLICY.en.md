# Privacy Policy — BitDrive Dashboard

**Last updated:** June 5, 2026

## Summary

BitDrive Dashboard **does not collect, store, or transmit** any personal data to external servers. All information processed by the application remains exclusively on the user's device.

---

## 1. Information We Collect

### 1.1 VESC Telemetry Data (Bluetooth LE)
The application connects via Bluetooth Low Energy to VESC motor controllers to read telemetry data in read-only mode:
- Speed, RPM, temperature, voltage, current, duty cycle, power consumption
- Controller fault codes

This data is displayed in real-time on the dashboard and is **never sent to any server**.

### 1.2 Location (GPS)
- **Exclusive purpose:** Calculate speed as an alternative to VESC RPM-based speed.
- **Foreground only:** Location is only requested while the app is visible.
- **Accuracy:** Uses `BestForNavigation` for maximum precision.
- **Frequency:** One sample every 400ms.
- Location data is **not stored or transmitted**.

### 1.3 Accelerometer
- **Purpose:** Measure G-forces during rides.
- **Frequency:** 10Hz with moving average filter.
- Accelerometer data is **not stored or transmitted**.

### 1.4 CSV Session Logs
- The app allows recording riding sessions to CSV files.
- Files are saved locally in the app's internal storage (accessible only by the app).
- The user explicitly controls when to start/stop recording.
- Export is done via the device's native sharing sheet, allowing the file to be saved or sent anywhere.
- CSV files are **not automatically sent to any server**.

### 1.5 User Preferences
- Mechanical settings, alert thresholds, UI preferences, and odometer.
- Stored locally using `AsyncStorage`.
- **Not synced or backed up to the cloud** (unless the OS does so via its own encrypted local backup).

---

## 2. App Permissions

| Permission | Purpose |
|---|---|
| `BLUETOOTH_SCAN` | Discover and connect to VESC controllers |
| `BLUETOOTH_CONNECT` | Maintain BLE connection to VESC |
| `ACCESS_FINE_LOCATION` | Alternative GPS speed |
| `ACCESS_COARSE_LOCATION` | Required for BLE on Android 12+ |
| `POST_NOTIFICATIONS` | Foreground service to keep BLE connection alive |

---

## 3. We Do NOT Collect

- **No** user accounts
- **No** email or personal information
- **No** analytics SDKs
- **No** advertising SDKs
- **No** third-party data sharing
- **No** data transmitted to external servers
- **No** persistent GPS location storage
- **No** audio or video recording

---

## 4. Storage & Security

- All data resides exclusively on the device's local storage.
- There is no cloud infrastructure, backend, or external API.
- CSV files are stored in the user-accessible Downloads directory.
- No additional encryption is implemented because data never leaves the device.

---

## 5. Third-Party Services

The application uses the following open-source libraries and services:

| SDK/Library | Purpose |
|---|---|
| `react-native-ble-plx` | Bluetooth LE communication with VESC |
| `expo-location` | GPS speed |
| `expo-sensors` (Accelerometer) | G-force measurement |
| `expo-file-system` | CSV log storage |
| `expo-sharing` | File export via Share Sheet |
| `@react-native-async-storage/async-storage` | Local preference storage |

None of these services collect data on our behalf. All operate locally on the device.

---

## 6. Data Retention & Deletion

- **CSV files:** Recording can be started/stopped at any time. Files can be deleted from the app (Logs screen > History tab) or directly from the device file manager.
- **Preferences:** Deleted when uninstalling the app or clearing app data from System Settings.
- **No retention on our part** because we do not store data on servers.

---

## 7. Changes to This Policy

We may update this privacy policy occasionally. The "Last updated" date at the top reflects the most recent change. Material changes will be notified through the app's Google Play Store description.

---

## 8. Contact

**Developer:** Ronny R  
**Email:** darkrepublik@gmail.com  
**App:** BitDrive Dashboard for Android

---

## 9. Legal Compliance

This policy complies with:
- **GDPR (General Data Protection Regulation)** — since we do not collect personal data, no consent for data processing is required.
- **CCPA (California Consumer Privacy Act)** — we do not sell or share personal information.
- **Google Play Data Safety** — all data declared in this policy is reflected in the Google Play Data Safety section.
