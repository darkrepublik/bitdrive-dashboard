# Play Store Listing — BitDrive Dashboard

## Short Description (80 chars max)
Real-time VESC telemetry dashboard via Bluetooth LE. Speed, temp, power, GPS, CSV logging.

---

## Full Description (English)

BitDrive Dashboard is a premium real-time telemetry monitoring application for VESC (Vedder Electronic Speed Controller) motor controllers, communicating over Bluetooth Low Energy (BLE). Designed for custom electric vehicles such as e-skateboards, e-bikes, e-scooters, and electric longboards.

**READ-ONLY MONITORING — NO MOTOR CONTROL**
The app is strictly read-only to ensure maximum safety. No throttle, brake, or configuration commands are sent to the controller.

**KEY FEATURES:**

- Real-time dashboard with speed, RPM, motor/battery current, MOSFET & motor temperature, battery voltage, power (W), and energy consumption (Ah/Wh)
- Semi-circular speed gauge with animated gradient (Skia canvas)
- Dual dashboard themes: Pixelated retro-LCD and GT3 racing-inspired with tachometer, shift lights, and compass
- GPS speedometer as alternative to VESC RPM-calculated speed
- G-force meter using device accelerometer with low-pass filtering
- Dual ESC support via CAN-Bus (Master + Slave monitoring)
- VESC fault code detection with animated slide-down diagnostic banner
- Configurable thermal and electrical warning/danger thresholds with haptic feedback
- Session CSV recording with 27 telemetry fields at 500ms intervals
- 4 stacked real-time charts (Speed, Current, Temperature, Voltage)
- Built-in driving simulator for testing without hardware
- Session log history with export via OS Share Sheet
- Battery percentage calculation with configurable cell count
- Light / Dark / AMOLED interface themes
- English & Spanish language support
- Keep screen awake option for riding sessions

**COMPATIBLE WITH:**
- VESC 4.x, VESC 6.x, and VESC 75/100 hardware
- Flipsky, MakerX, Trampa, Lacroix, Spintend (Dual 250A), Stormcore, and other VESC-based controllers
- HM-10, Nordic UART, and native VESC BLE modules

**PERMISSIONS EXPLAINED:**
- Bluetooth: Required to scan and connect to VESC controllers
- Location: Used ONLY for GPS speed calculation. Your location is never stored or transmitted
- Notifications: Required for foreground BLE service to maintain connection while riding

**PRIVACY FIRST:**
No accounts. No cloud sync. No analytics. No advertising. All data stays on your device. CSV logs are stored privately in the app's internal storage and can be exported only by you.

---

## Full Description (Spanish)

BitDrive Dashboard es una aplicación premium de monitoreo de telemetría en tiempo real para controladores de velocidad VESC (Vedder ESC) a través de Bluetooth Low Energy (BLE). Diseñada para vehículos eléctricos personalizados como e-skates, e-bikes, e-scooters y longboards eléctricos.

**SOLO LECTURA — SIN CONTROL DE MOTOR**
La aplicación es estrictamente de solo lectura para garantizar máxima seguridad. No se envían comandos de aceleración, freno ni configuración al controlador.

**CARACTERÍSTICAS PRINCIPALES:**

- Dashboard en tiempo real con velocidad, RPM, corriente de motor/batería, temperatura MOSFET y motor, voltaje de batería, potencia (W) y consumo energético (Ah/Wh)
- Velocímetro semicircular animado con gradiente (Skia canvas)
- Dos temas de dashboard: Pixelado retro-LCD y GT3 inspirado en competición con tacómetro, luces de cambio y brújula
- Velocímetro GPS como alternativa al cálculo por RPM del VESC
- Medidor de fuerzas G usando el acelerómetro del dispositivo con filtro de media móvil
- Soporte Dual ESC vía CAN-Bus (monitoreo Maestro + Esclavo)
- Detección de códigos de falla VESC con banner animado de diagnóstico
- Umbrales configurables de alerta térmica y eléctrica con feedback háptico
- Grabación de sesiones CSV con 27 campos de telemetría a intervalos de 500ms
- 4 gráficos en tiempo real apilados (Velocidad, Corriente, Temperatura, Voltaje)
- Simulador de conducción integrado para pruebas sin hardware
- Historial de sesiones con exportación vía Share Sheet del sistema
- Cálculo de porcentaje de batería con número de celdas configurable
- Temas de interfaz: Claro / Oscuro / AMOLED
- Soporte de idiomas: Inglés y Español
- Opción de mantener pantalla encendida durante sesiones

**COMPATIBLE CON:**
- VESC 4.x, VESC 6.x y VESC 75/100
- Flipsky, MakerX, Trampa, Lacroix, Spintend (Dual 250A), Stormcore y otros controladores basados en VESC
- Módulos BLE HM-10, Nordic UART y VESC nativo

**PERMISOS:**
- Bluetooth: Necesario para escanear y conectar controladores VESC
- Ubicación: Usado SOLO para calcular velocidad GPS. Tu ubicación nunca se almacena ni transmite
- Notificaciones: Requerido para servicio BLE en primer plano durante las sesiones

**PRIVACIDAD:**
Sin cuentas. Sin sincronización en la nube. Sin analíticas. Sin publicidad. Todos los datos permanecen en tu dispositivo. Los logs CSV se almacenan de forma privada en el almacenamiento interno de la app y solo tú puedes exportarlos.

---

## What's New (Google Play Store — Latest Version)

v1.0.15:
- Fixed CSV session logging not saving files or history on newer Android versions
- Improved file storage reliability using internal app storage
- CSV export now available via system Share Sheet
- Privacy policy updated

v1.0.14:
- Shared speed calculator utility for consistent conversion across screens
- Error boundary component with recovery UI
- Font loading timeout for faster startup
- Dynamic voltage range display in DualCard
- CSV file write verification
- Storage path updated
- Settings validation enhancements

---

## Tags / Keywords (for Play Store search)
VESC, electric skateboard, eskate, electric vehicle, telemetry, BLE, Bluetooth, speedometer, battery monitor, motor controller, ebike, electric scooter, onewheel, Onewheel, PEV, DIY electric, Flipsky, MakerX, Trampa, Stormcore, Spintend, dashboard, data logger, CSV export, RPM, GPS speed, real-time monitor, VESC tool, VESC monitor

---

## Data Safety Section (Play Console)

### Data Collection & Security

| Data Type | Collected? | Shared? | Purpose | Encryption in Transit |
|---|---|---|---|---|
| Location (approximate) | Yes | No | GPS speed calculation | N/A (local only) |
| Location (precise) | Yes | No | GPS speed calculation | N/A (local only) |
| Device or other IDs | No | No | — | — |
| App activity (session logs) | Yes (local only) | No | User-requested CSV recording | N/A (local only) |

**Data Deletion:** All data is stored locally. Delete the app to remove all data, or use the in-app delete function for individual session logs.

---

## Content Rating Questionnaire Answers

- Violence: No
- Sexuality: No
- Language: No
- Controlled Substances: No (alcohol, tobacco, drugs)
- Hate Speech: No
- Gambling: No
- User Generated Content: No
- User Interaction: No
- Shares Location: Yes (only for GPS speed, not shared)
- Digital Purchases: No

**Expected Rating: Everyone (3+)**

---

## App Category
**Primary:** Auto & Vehicles
**Secondary:** Sports

---

## Target Audience
18+ (due to electric vehicle operation context)

---

## Screenshot Requirements
- Minimum 2 screenshots (recommended 6-8)
- Resolution: 1440 x 2560 px (portrait)
- Format: JPEG or 24-bit PNG
- No transparency, no device frames in the image itself

### Suggested Screenshots:
1. Dashboard (Pixelated theme) — main telemetry display
2. Dashboard (GT3 theme) — racing-inspired view
3. Devices screen — BLE scanner with detected controllers
4. Logs screen — real-time charts + session history
5. Settings screen — calibration cockpit
6. Export flow — share sheet showing CSV export

---

## Feature Graphic
- 1024 x 500 px
- JPEG or 24-bit PNG
- Should include: App name + icon + tagline "Real-time VESC Telemetry Dashboard"

---

## Icon
- 512 x 512 px
- PNG with transparency
- Use the same icon as `assets/icon.png` (scaled up if necessary)

---

## Play App Signing
When publishing, Google will offer Play App Signing. You have two options:

**Option A: Let Google manage signing key (Recommended)**
- Upload your `bitdrive-release.keystore` when prompted
- Google stores it and signs all future releases
- You use an "upload key" for each update

**Option B: Manage your own key**
- Keep using `bitdrive-release.keystore` for all builds
- **RISK:** If you lose the keystore or forget the password, you can never update the app

**Keystore details:**
- File: `bitdrive-release.keystore`
- Alias: `bitdrive-release`
- Password: `bitdrive2026`

> ⚠️ BACK UP THIS KEYSTORE FILE IN MULTIPLE SAFE LOCATIONS

---

## Publishing Checklist

- [ ] Create Play Console account ($25 USD one-time)
- [ ] Host privacy policy URL (GitHub Pages recommended)
- [ ] Generate and upload AAB file
- [ ] Fill in store listing (short + full description, screenshots, icon, feature graphic)
- [ ] Select category (Auto & Vehicles)
- [ ] Fill in Data Safety section
- [ ] Complete Content Rating questionnaire
- [ ] Set pricing: Free
- [ ] Select countries: All available
- [ ] Set up Play App Signing
- [ ] Fill in contact email and developer name
- [ ] Upload to Internal Testing track first
- [ ] Install and test on physical device from Internal Testing
- [ ] After internal testing, promote to Closed Testing (20 testers × 14 days — required for new accounts)
- [ ] After closed testing passes, apply for Production access
- [ ] Submit for review
