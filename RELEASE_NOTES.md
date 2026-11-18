# BitDrive Dashboard - Release History & Version Log

This document records the chronological development history, feature upgrades, bug reports, and resolutions for the **BitDrive Dashboard** mobile application.

---

## 📱 Version 1.0.45 (code 45) - [Current]
**Release Date:** November 18, 2026  
**Type:** Low-Power Monochrome Icon Fix

### 🛠️ Changes Implemented:
- **Icono de LÍMITES en gris en bajo consumo:** medido en el Fold 8, el icono del botón LÍMITES seguía verde en bajo consumo; ahora también pasa a gris. El resto de elementos del dashboard ya estaban en blanco y grises (verificado con la captura de pantalla).
- **Verificado en el Fold 8:** con la batería simulada al 15 % la app entra sola en bajo consumo en unos 12 segundos, el medidor marca 20 Hz y al restaurar la batería sale del modo.

---

## 📱 Version 1.0.44 (code 44)
**Release Date:** November 18, 2026  
**Type:** Low-Power Detection Fix

### 🛠️ Changes Implemented:
- **Detección del bajo consumo más fiable:** en una prueba en el Fold 8 con la batería simulada al 15 %, la app no entró en bajo consumo hasta que se reanudó. Los eventos de batería pueden llegar tarde, así que ahora la app también lee el estado de batería del sistema cada 20 segundos mientras está abierta (además de al volver a primer plano).
- **Medidor de pantalla:** la etiqueta ahora queda justo debajo de la barra de estado.

---

## 📱 Version 1.0.43 (code 43)
**Release Date:** November 18, 2026  
**Type:** Display Meter

### 🛠️ Changes Implemented:
- **Medidor de pantalla (opcional):**
  - Nuevo ajuste "MEDIDOR DE PANTALLA" (apagado por defecto). Al encenderlo aparece una etiqueta en el dashboard con la frecuencia real de la pantalla en Hz y los cuadros por segundo que dibuja la app, por ejemplo `20 Hz · 10 fps`.
  - Sirve para comprobar que el modo bajo consumo baja la frecuencia de la pantalla.
- **Bajo consumo:** la app vuelve a leer el estado de batería del sistema al volver a primer plano, porque los eventos de batería pueden perderse mientras está en segundo plano.

---

## 📱 Version 1.0.42 (code 42)
**Release Date:** November 18, 2026  
**Type:** Lower Refresh Rate in Low-Power Mode

### 🛠️ Changes Implemented:
- **Frecuencia de pantalla más baja en bajo consumo:**
  - En un Galaxy Z Fold 8 (Android 17, pantalla de refresco variable) medimos que la pantalla acepta frecuencias de hasta 20 Hz, pero la lista de modos que Android muestra a las apps solo incluye 60 y 120 Hz, por lo que la app se quedaba en 60 Hz.
  - Ahora, con el modo bajo consumo activo, la app pide siempre la frecuencia más baja posible (10 Hz) y Android la ajusta al mínimo que soporta el panel (20 Hz en el Fold 8). Al desactivarse, vuelve la frecuencia normal del sistema.
  - Pruebas en el Fold: peticiones de 40, 30 y 20 Hz se aplicaron tal cual y las de 15, 10 y 1 Hz quedaron en 20 Hz. La API por vista de Android 15 no tuvo efecto y no se usa.
- **Nota:** los 1-10 Hz de las pantallas LTPO con la imagen estática los gestiona el sistema; las apps no pueden fijarlos.

---

## 📱 Version 1.0.41 (code 41)
**Release Date:** November 18, 2026  
**Type:** Fully Monochrome Low-Power Mode

### 🛠️ Changes Implemented:
- **Modo Bajo Consumo en blanco y grises:**
  - Con el modo activo, el dashboard muestra solo blanco y grises. Se eliminó la excepción de los colores de estado (temperatura, batería, zonas de RPM, LEDs, fallos) y la de la velocidad: todos se convierten a su gris equivalente.
  - La conversión ahora también entiende colores `rgb()`, `rgba()` y `#RGB`.
  - El indicador de conexión, el logo, el banner de fallos, la barra de controles rápidos (modos, TC y límites), el aviso de GPS y la barra de pestañas siguen la misma paleta.
  - Con el modo apagado, todos los colores se ven como siempre.
- **Nota:** en bajo consumo las alertas de temperatura o batería ya no se distinguen por color; las vibraciones de alerta se mantienen. Las pantallas de Ajustes, Dispositivos, Registros y las ventanas emergentes conservan sus colores.

---

## 📱 Version 1.0.40 (code 40)
**Release Date:** November 18, 2026  
**Type:** TC Notice Option & Speed Color Fix

### 🛠️ Changes Implemented:
- **Aviso del Control de Tracción (TC):**
  - El aviso de cambio permanente ahora ofrece "Aplicar y no volver a avisar". Con esa opción el botón TC aplica el cambio directamente.
  - En Ajustes hay un nuevo interruptor "AVISO DEL CONTROL DE TRACCIÓN" para volver a activar el aviso cuando se quiera.
  - Si el cambio falla, el motivo se sigue mostrando.
- **Color de la velocidad:**
  - El número de velocidad del dashboard Pixelated vuelve a su color lima/amarillo (`#D4FF00` en tema oscuro, `#7E9B00` en claro). El modo de bajo consumo lo convertía a gris y se veía blanco; ahora conserva su color.

---

## 📱 Version 1.0.39 (code 39)
**Release Date:** November 18, 2026  
**Type:** Traction Control Support for VESC 7.00

### 🛠️ Changes Implemented:
- **Control de Tracción (TC) en firmware VESC 7.00:**
  - La tabla de diseños de configuración por firma no incluía el firmware 7.00 (el de los Spintend Ubox), por lo que el botón TC se negaba a escribir y mostraba "Unsupported APPCONF signature 2384027283".
  - Se añadieron la firma de VESC 7.00 y la de la rama de desarrollo 7.x, con offsets calculados del código fuente de VESC. Los bytes `tc` de PPM, ADC y Chuk quedan en 75, 132 y 170 para 7.00.
  - Se mantiene la protección: lectura fresca, validación, escritura solo del flag `tc`, relectura y restauración si cambia algo más.
  - Nota: el TC solo actúa si `multi_esc` está activo y la app de entrada activa soporta TC (PPM, ADC o Chuk).

---

## 📱 Version 1.0.38 (code 38)
**Release Date:** November 18, 2026  
**Type:** Traction Control Layout Fix & ESC ID Fix

### 🛠️ Changes Implemented:
- **Control de Tracción (TC) por versión de firmware:**
  - El flag `tc` de la app Chuk se escribía en el byte 176 cuando en firmware 6.x está en el 170, y en firmware 5.x todos los offsets son distintos. Ahora la app elige los offsets según la firma de la configuración del VESC (tabla para firmware 5.00-5.03 y 6.00-6.06, calculada del código fuente de VESC) y no escribe nada si la firma es desconocida.
  - El estado de TC se lee con los offsets de su firmware.
  - Si el cambio falla, el aviso muestra el motivo (por ejemplo, la firma no compatible).
- **IDs de ESC:**
  - El controlador conectado por Bluetooth ya no se llama "ESC 0": se muestra con su ID CAN real (`controller_id`), el mismo que ve VESC Tool.
  - Un escaneo CAN con respuesta reemplaza la lista guardada de IDs, eliminando ESC fantasma de sesiones anteriores o del modo demo. Sin respuesta se conserva la lista guardada.
  - Se quitó el relleno inventado `[0, 1]` cuando falla el escaneo.

---

## 📱 Version 1.0.37 (code 37)
**Release Date:** November 18, 2026  
**Type:** In-App Updater Fix

### 🛠️ Changes Implemented:
- **Botón "Instalar ahora" de la actualización dentro de la app:**
  - El módulo nativo `BitDriveNative` nunca se registraba (era un módulo Expo que nada enlazaba), por lo que la app usaba un sustituto vacío y `installApk` no hacía nada tras descargar el APK.
  - Ahora es un módulo nativo clásico registrado en `BitDrivePackage`, igual que el de refresco de pantalla. Abre el instalador de paquetes de Android o la pantalla de permiso de "instalar apps desconocidas".
  - Si el módulo nativo no estuviera disponible, la app abre la descarga en el navegador en lugar de quedarse sin responder.
  - Con el módulo registrado también funcionan el servicio BLE en segundo plano y los datos del widget.
- **Nota:** la versión 1.0.36 trae este fallo, por lo que debe actualizarse manualmente descargando el APK desde la página del release.

---

## 📱 Version 1.0.36 (code 36)
**Release Date:** November 18, 2026  
**Type:** Traction Control Safety Fix & Display Refresh Hint

### 🛠️ Changes Implemented:
- **Control de Tracción (TC) seguro:**
  - El botón TC escribía la configuración completa de la app del VESC (`COMM_SET_APPCONF`), que el controlador guarda de forma permanente en flash, modificando bytes en posiciones fijas y alternando también `multi_esc`. Con un firmware de estructura distinta esto podía corromper la configuración guardada.
  - Ahora la app lee la configuración fresca, se niega a escribir si la estructura no es la esperada, modifica únicamente el indicador `tc` (nunca `multi_esc`), omite la escritura si ya tiene ese valor, relee y verifica el resultado y restaura la configuración original si cambió algo más.
  - El botón solo cambia cuando el resultado está verificado; si falla, muestra un aviso y no modifica nada.
  - Pide confirmación antes de aplicar, porque este ajuste se guarda de forma permanente en el VESC (a diferencia de los modos 1/2/3 y los límites, que siguen siendo temporales en RAM).
  - Tras el cambio se reaplica el modo de marcha activo.
  - Nota: el TC solo tiene efecto si `multi_esc` ya está activo en VESC Tool.
- **Frecuencia de Pantalla en Bajo Consumo:**
  - Pista nativa de tasa de refresco que solicita la menor frecuencia soportada por el panel mientras el modo bajo consumo está activo.

---

## 📱 Version 1.0.35 (code 35)
**Release Date:** November 10, 2026  
**Type:** Low-Power Mode & Type/Build Fixes

### 🛠️ Changes Implemented:
- **Modo Bajo Consumo (Low-Power Mode):**
  - Nuevo ajuste `Modo bajo consumo` con tres opciones: `AUTO` (por defecto), `SIEMPRE` y `NUNCA`. En `AUTO` se activa con el ahorro de energía del sistema o con batería por debajo del 20 %.
  - Con el modo activo, la telemetría BLE baja de 10 Hz a 5 Hz y el dashboard se refresca 10 veces por segundo en lugar de en cada paquete.
  - Las animaciones de progreso del velocímetro, tarjetas y tacómetro dejan de usar spring y el pulso del indicador de conexión se detiene, reduciendo el trabajo de render.
  - El fondo pasa a negro puro en modo bajo consumo.
- **Paleta Monocroma en Modo Bajo Consumo:**
  - Los acentos decorativos de los tres dashboards se convierten a gris por luminancia.
  - Los colores de estado (temperatura, batería baja, zonas de RPM, LEDs y fallos) conservan su color para que las alertas sigan siendo legibles.
- **Correcciones de Tipos y Build:**
  - `AppUpdater` usa `expo-file-system/legacy`, restaurando la descarga e instalación de actualizaciones dentro de la app.
  - Se añadieron los helpers `kmhToSpeed` y `speedToKmh` que faltaban, corrigiendo el crash al abrir los límites de marcha en mph.
  - El modo de conducción 0 (apagado/sin restricción) es válido en la telemetría de prueba.
  - El plugin de configuración ya no declara el servicio BLE ni el widget cuando faltan sus fuentes nativas, evitando fallos de AAPT.
- **Unificación de Ramas:**
  - Todo el trabajo de `feat/pixelated-fold-layout` y `feat/low-power-mode` converge en `main`.

---

## 📱 Version 1.0.34 (code 34)
**Release Date:** November 2, 2026  
**Type:** Settings Fix & Traction Control Restoration

### 🛠️ Changes Implemented:
- **Corrección de Crash en Pantalla de Ajustes (Settings):**
  - Se solucionó la excepción `Property 'lang' doesn't exist` en `SettingsScreen.tsx` que impedía entrar a la pantalla de configuración. La propiedad de idioma se referencia correctamente (`language`).
- **Restauración del Botón de Control de Tracción (TC):**
  - Se restituyó el botón de activación/desactivación rápida de Control de Tracción (`TC ON` / `TC OFF`) en la barra de controles rápidos (`QuickControlsBar`), permitiendo alternar el control de tracción fácilmente desde el Dashboard.
  - Se reincorporó la lectura segura de estado de TC de la controladora Master ESC 0 al conectar por Bluetooth para reflejar el estado real en tiempo real.
- **Armonización de Controles Rápidos del Dashboard:**
  - La barra inferior ahora alberga armónicamente los 3 Modos de Conducción (1 ECO, 2 STD, 3 PRO con toggle off), el botón de Tracción (`TC`) y el botón de configuración de `LÍMITES`.

---

## 📱 Version 1.0.33 (code 33)
**Release Date:** November 2, 2026  
**Type:** Safe Temporary Gear Mode Limiting & VESC Tuning Removal

### 🛠️ Changes Implemented:
- **Eliminación Total de la Sección VESC Tuning:**
  - Se eliminó completamente el modal y las peticiones de lectura/escritura profunda de configuración motor y app (`COMM_GET_MCCONF`, `COMM_GET_APPCONF`, `COMM_SET_APPCONF`), eliminando de raíz cualquier riesgo de reprogramación o reseteo de la memoria Flash/EEPROM de la VESC.
- **Modos de Marcha (Gears 1, 2, 3) 100% Temporales en RAM:**
  - Se preservó únicamente el sistema de Gears que limita en base a porcentaje de corriente (aceleración y freno) y velocidad máxima (ERPM).
  - Los límites se envían estrictamente mediante `COMM_SET_MCCONF_TEMP` con `store: false` (exclusivamente en memoria RAM volátil).
  - Al apagar el vehículo o reiniciar la VESC, no se guarda ningún cambio permanente y la controladora arranca intacta con su configuración original.
- **Opción de Desactivar / Modo Libre:**
  - Al tocar nuevamente el modo activo en la barra rápida, este se desactiva (Modo 0 / Libre), eliminando cualquier restricción temporal en RAM.
- **Nuevo Modal de Límites de Marchas (`GearLimitsModal`):**
  - Permite configurar para cada Modo (ECO, STD, PRO) los porcentajes de aceleración, freno y velocidad límite de manera intuitiva y segura desde el Dashboard y Ajustes.

---

## 📱 Version 1.0.32 (code 32)
**Release Date:** November 1, 2026  
**Type:** OTA In-App Update Verification Release

### 🛠️ Changes Implemented:
- **Verificación de Actualización en la App (In-App OTA Test):**
  - Versión bump generada para validar el flujo completo de detección, descarga directa en caché mediante `expo-file-system` y lanzamiento del instalador nativo de Android sin intermediación del navegador web.

---

## 📱 Version 1.0.31 (code 31)
**Release Date:** November 1, 2026  
**Type:** In-App Seamless APK Download & Native Package Installer

### 🛠️ Changes Implemented:
- **Descarga e Instalación Totalmente Integrada en la App (In-App Update):**
  - Ya no es necesario abrir el navegador externo (Chrome/Safari) para descargar e instalar el archivo APK de actualización.
  - La aplicación descarga directamente el APK mediante `expo-file-system` (`createDownloadResumable`) almacenándolo en la caché segura de la aplicación (`BitDrive-Update.apk`).
- **Instalador Nativo de Paquetes Android:**
  - Implementación nativa en `BitDriveNativeModule.kt` (`installApk`) utilizando `FileProvider` (`com.bitdrive.dashboard.FileSystemFileProvider`) e intent `ACTION_VIEW` con MIME `application/vnd.android.package-archive` y flags `FLAG_GRANT_READ_URI_PERMISSION`.
  - Soporte para permisos de orígenes desconocidos (`REQUEST_INSTALL_PACKAGES` y `canRequestPackageInstalls()`), guiando al usuario directamente a la pantalla de ajustes de Android si se requiere autorización previa.
- **Interfaz de Usuario con Barra de Progreso en Vivo:**
  - `UpdateModal.tsx` ahora muestra el porcentaje en tiempo real, megabytes descargados vs totales (`writtenMb / totalMb`), estado de descarga/instalación y botón de reintento en caso de permisos pendientes.

---

## 📱 Version 1.0.30 (code 30)
**Release Date:** November 1, 2026  
**Type:** Safe Temporary RAM Tuning (COMM_SET_MCCONF_TEMP) & Flash Reset Prevention

### 🛠️ Changes Implemented:
- **Protección contra Reseteo de Configuración VESC:**
  - Se sustituyó el comando de escritura permanente en memoria Flash/EEPROM (`COMM_SET_MCCONF`, ID 13) por el comando seguro en memoria RAM (`COMM_SET_MCCONF_TEMP`, ID 48) con `store: false`.
  - Evita que la controladora VESC intente validar firmas de firmware (`MCCONF_SIGNATURE`) o flashear sectores no volátiles, eliminando el riesgo de que la VESC active el fallback de fábrica (`confgenerator_set_defaults_mcconf`) y borre la calibración del motor.
- **Cálculo Dinámico de Factores de Escala de Corriente:**
  - Amperios máximos y de frenado se escalan proporcionalmente respecto a la configuración base de la controladora (`currentMaxScale`, `currentMinScale`).
  - Límites de corriente de batería (máxima y regenerativa) se configuran directamente en amperios de forma segura en RAM.
  - Soporte completo para ESC Maestro (0) y transmisión transparente a esclavos CAN vía `COMM_FORWARD_CAN`.
- **Optimización de Traction Control en el Modal de Tuning:**
  - Removidas las llamadas repetitivas y redundantes de escritura de Traction Control en cada controlador esclavo.
  - La configuración de aplicación solo se actualiza en el Master ESC 0 cuando el usuario efectivamente conmuta el interruptor de TC.
- **Indicador Visual en UI:**
  - Incorporado distintivo visual de confirmación informando que los ajustes se aplican en RAM de forma segura sin re-escritura ni reseteo de Flash.

---

## 📱 Version 1.0.29 (code 29)
**Release Date:** October 29, 2026  
**Type:** Auto-Push Hardware Parameters on Connect, Unrestricted PRO Mode Fix & Traction Control BLE Queue Serialization

### 🛠️ Changes Implemented:
- **Automatic Hardware Parameter Push on Connect:**
  - Upon establishing connection to the VESC controller (initial link or auto-reconnect), the app automatically pushes the active gear mode's parameters (current %, brake %, wattage, and top speed/ERPM limit) to Master ESC 0 and all detected CAN bus slaves via `COMM_SET_MCCONF_TEMP`.
  - Eliminates the need to open the VESC Tuning modal or manually re-select the mode to activate saved parameters.
- **Unrestricted PRO Mode (Mode 3) Limits Removal:**
  - Removed artificial 100,000 ERPM cap and 95% duty cycle ceiling when in unrestricted mode (`max_speed === 0`).
  - Unrestricted ERPM now scales to full VESC hardware limit (`250,000 ERPM`) and `98%` duty cycle (`0.98`), providing 100% full motor power and top speed without throttle cutoff.
- **Traction Control (TC) Fix & BLE Queue Serialization:**
  - Added a strict FIFO Promise queue (`writeQueue`) in `VescBLE.writeRaw` to eliminate packet collision and interleaving between multi-chunk payloads (like 305-byte `COMM_SET_APPCONF`) and high-frequency telemetry polling packets (`COMM_GET_VALUES`).
  - Targeted Traction Control updates directly to Master ESC 0 (which hosts the active throttle application and CAN motor current distribution), avoiding unresponsive slave CAN requests and timeouts.
  - Implemented pre-fetching of APPCONF on connection and instant optimistic toggling for seamless UI response.

---

## 📱 Version 1.0.28 (code 28)
**Release Date:** October 28, 2026  
**Type:** Top Speed Limit in Drive Modes / Gear Tuning, Real-time ERPM Limit Transmission & Multi-ESC Sync

### 🛠️ Changes Implemented:
- **Top Speed Limit for All Drive Modes (Gears 1, 2, 3):**
  - Added dedicated Top Speed Limit (Velocidad Tope) control to each gear profile (ECO, STD, PRO) in the VESC Tuning modal.
  - Steppers (-5 / +5) and direct numeric input support with live unit indicators (KM/H or MPH).
  - Setting the speed limit to `0` cleanly represents unrestricted mode (`Sin límite / No limit (Off)`).
  - Configurable default limits: Gear 1 (ECO: 25 km/h), Gear 2 (STD: 45 km/h), Gear 3 (PRO: 0 / unrestricted).
- **Real-Time ERPM Calculation & Multi-Controller Forwarding:**
  - Dynamic conversion between linear speed (km/h) and electrical RPM (ERPM) based on user-configured motor poles, gear ratio, and wheel diameter.
  - Limits are encoded into temporary motor configurations (`COMM_SET_MCCONF_TEMP`) and applied instantly over BLE to Master (ESC 0) and forwarded via CAN bus to all slave controllers without requiring power cycling or flash writes.
- **Mock Telemetry Speed Capping:**
  - Realistic mock telemetry simulator now enforces the active gear's speed limit for testing in simulator environments.

---

## 📱 Version 1.0.27 (code 27)
**Release Date:** October 28, 2026  
**Type:** Customizable Gear Specs & Tuning, Simultaneous Multi-ESC Auto-Write, Hardware CAN ID Detection & In-App GitHub Releases Updater

### 🛠️ Changes Implemented:
- **Customizable Gear Limits & Specs Tuning:**
  - Added dedicated Gear Limits & Specs card in VESC Tuning modal with tabs for Gear 1 (ECO), Gear 2 (STD), and Gear 3 (PRO).
  - Displays clear profile specifications and allows live customization of Motor Current Limit (%), Brake Current Limit (%), and Max Wattage (W) with AsyncStorage persistence.
  - Automatically pushes active limits to connected ESCs immediately upon saving without requiring a controller reboot or EEPROM wear.
- **Strict Hardware VESC CAN ID Detection:**
  - Fixed phantom 3rd ESC issue. Removed arbitrary/hardcoded `1` fallback.
  - The app now exclusively registers the local controller (ESC 0) and actual responding CAN IDs reported by VESC firmware via `COMM_PING_CAN`.
- **Automatic Simultaneous Multi-ESC Writing:**
  - Enabled "WRITE TO ALL ESCS AUTOMATICALLY" by default in VESC Tuning.
  - Adjusting motor or battery currents applies them simultaneously across all connected master and slave controllers in a single tap without requiring manual per-ESC writes.
- **In-App GitHub Release Updater & Dedicated Release Repo:**
  - Created standalone public release repository (`darkrepublik/BitDrive-Release`) specifically for distributing compiled APKs/AABs without exposing app source code.
  - Built `AppUpdater` engine and interactive `UpdateModal` dialog that checks for new releases on app startup and via manual button in Settings.
  - Direct 1-tap download and installation of latest `.apk` release assets.

---

## 📱 Version 1.0.26 (code 26)
**Release Date:** October 28, 2026  
**Type:** BLE MTU Packet Chunking, Immediate Drive Modes & TC Sync, Dual/Multi-ESC CAN Discovery & Cockpit Layout Polish

### 🛠️ Changes Implemented:
- **BLE MTU Packet Chunking (`writeRaw`):** Solved silent packet drops on Android/iOS when sending payloads > 20 bytes. All outgoing packets (such as `COMM_SET_MCCONF_TEMP`, `COMM_SET_APPCONF`, and `COMM_SET_MCCONF`) are now automatically chunked into 20-byte ATT_MTU units with sequential pacing, ensuring VESC hardware UART ring buffers never discard commands.
- **Immediate Drive Mode Scaling (Cambios 1, 2, 3):** Fixed drive modes not applying power changes. Now scales both motor current limits and wattage ceilings (ECO: 45% / 800W, STD: 75% / 2200W, PRO: 100% / 1500000W) with direct CAN forward routing to each connected slave controller.
- **Traction Control Instant Toggle (`TC ON / OFF`):** Added optimistic UI updates for instant state toggle upon touch, background auto-persistence in AsyncStorage, and reliable multi-packet transmission.
- **Dual & Multi-ESC Discovery & Management:**
  - Guaranteed dual-ESC default availability (`[0, 1]`) in the cockpit tuning modal so slave controllers are immediately accessible even before manual scanning.
  - Added on-demand "SCAN CAN" button with live status feedback in the VESC Tuning Modal.
  - Added "+ AGREGAR CAN" button to manually add any custom slave CAN ID (0-254) with persistent storage.
  - Added "Apply to All ESCs" batch mode in Tuning Modal.
- **Ergonomic Bottom Cockpit Controls:** Moved QuickControlsBar to the bottom of the Home screen (above bottom navigation tabs) with comfortable margins (`marginBottom: 8`, `marginHorizontal: 12`, `borderRadius: 14`) to prevent accidental touches on the Home navigation button or Android system gesture bar.

---

## 📱 Version 1.0.25 (code 25)
**Release Date:** October 28, 2026  
**Type:** VESC Controller Tuning, Drive Modes (1, 2, 3), Traction Control & Clean Cockpit Layout

### 🛠️ Changes Implemented:
- **Drive Mode Selector (Cambios 1, 2, 3):** Added instantaneous drive mode buttons (`1 ECO` 50%, `2 STD` 75%, `3 PRO` 100%) to Home/Dashboard using `COMM_SET_MCCONF_TEMP` broadcast across master and CAN slave controllers.
- **Traction Control (TC ON / OFF):** Implemented read, write, and quick-toggle functions for VESC Traction Control across PPM, ADC, and Chuk control paths for primary and CAN slave controllers.
- **Motor & Battery Current Limits (Amps):** Added support to read and modify `l_current_max` (Motor Amps), `l_current_min` (Braking Amps), `l_in_current_max` (Battery Amps), and `l_in_current_min` (Battery Regen Amps) across both Primary (ESC 0) and CAN slave controllers (`COMM_FORWARD_CAN`).
- **VESC Tuning Cockpit Modal:** Interactive modal with precision steppers and direct numeric inputs to view, calibrate, read from VESC, and apply settings with live success/error feedback.
- **Clean Dashboard Home Layout:** Removed the legacy top bar (reset trip) and bottom bar (distance) to make ample space for the Quick Controls bar while maximizing the speed gauge and telemetry viewport.
- **Settings Integration:** Added a dedicated "VESC CONTROLLER TUNING" section in Settings for complete controller parameter access.

---

## 📱 Version 1.0.24 (code 24)
**Release Date:** October 12, 2026  
**Type:** Total Pack Minimum Cutoff Voltage (BMS 0%) Configuration & Real-Time Sync

### 🛠️ Changes Implemented:
- **Direct Total Pack Cutoff Configuration:** Added dedicated `VOLTAJE MÍNIMO DEL PACK (0% / BMS)` configuration in Settings, allowing riders to enter their total pack cutoff voltage directly (e.g. `62.0V` on a 20S pack) with steppers and live per-cell equivalent display.
- **Bidirectional Voltage Synchronization:** Synchronized total pack cutoff and per-cell danger voltage bidirectionally: adjusting either one automatically updates the other in real time.
- **Accurate State-of-Charge Calculation:** Calibrated `calculateBatteryPercentage` to compute against the pack minimum cutoff floor across all cells ($69.6\text{V} \implies 35\%$ on a 62V–84V 20S pack), preventing false high readings on battery bars.
- **Settings Hydration & Self-Healing:** Auto-healed legacy or stale cutoff values (< 3.0V/cell) to standard safe thresholds (3.1V/cell / 62.0V total on 20S).

---

## 📱 Version 1.0.23 (code 23)
**Release Date:** October 12, 2026  
**Type:** Dynamic Battery Cutoff Floor Calibration & Battery Gauge Polarity Correction

### 🛠️ Changes Implemented:
- **Configurable Cutoff Floor:** Tied battery percentage calculation directly to the user-configured per-cell danger/cutoff voltage (`voltage_danger_per_cell`), ensuring the battery reaches 0% when the physical pack reaches BMS cutoff (e.g. 62.0V on 20S Molicel P45B) rather than a rigid 3.0V default.
- **Battery Gauge Polarity Correction:** Corrected inverted color progression on Pixelated and GT3 segmented battery gauges. Low battery (0-20%) now displays in Red (`#FF1744`), mid-charge in Amber/Yellow, and full charge (80-100%) in Green (`#00E676`).
- **Telemetry Consistency:** Synchronized custom cutoff floor across Pixelated, Minimal, GT3 views, DualCard voltage progress bars, and Android home widget telemetry updates.

---

## 📱 Version 1.0.22 (code 22)
**Release Date:** October 8, 2026  
**Type:** GT3 Chromatic Tachometer Color Progression (Green to Red)

### 🛠️ Changes Implemented:
- **Smooth Chromatic Progression:** Upgraded GT3 vertical ERPM bar with continuous segment-by-segment color interpolation from Electric Green (`#00E676`) -> Lime (`#76FF03`) -> Yellow (`#FFD600`) -> Orange (`#FF9100`) -> Redline (`#FF1744`).
- **Low & Mid ERPM Visual Feedback:** Recalibrated color stops across real-world eskate RPM range so acceleration dynamically illuminates multi-color progression rather than remaining solid green.
- **Redline Critical Flashing:** Maintained flashing redline state for critical ERPM conditions (>90% duty cycle).

---

## 📱 Version 1.0.21 (code 21)
**Release Date:** October 8, 2026  
**Type:** GT3 Digital Tachometer Visual Feedback & Dynamic RPM Color Bands

### 🛠️ Changes Implemented:
- **Progressive Digital Tachometer:** Enhanced GT3 vertical ERPM bar with initial color progression.
- **Distraction-Free Telemetry:** Pure visual color-band feedback representing ERPM percentage dynamically without numeric label clutter along the vertical gauge.

---

## 📱 Version 1.0.20 (code 20)
**Release Date:** October 8, 2026  
**Type:** GT3 Foldable Layout Fix, Dynamic Geometry & Side Border Alignment

### 🛠️ Changes Implemented:
- **GT3 Foldable Layout Adaptation:** Dynamic `useWindowDimensions()` viewport metrics preventing telemetry grid overflow on compact/foldable screens (e.g., Samsung Galaxy Z Fold).
- **Collision Elimination:** Budgeted vertical gauge container and metric cell scale, eliminating overlap between `BATTERY STATE` / battery blocks and `TEMP` / `TRIP` values.
- **Side Margin Normalization:** Responsive horizontal padding and proportional content offsets aligning seamlessly with the top toolbar buttons and card borders.
- **Automated Test Coverage:** Added unit test suite for `Gt3DashboardView` rendering and telemetry fidelity.

---

## 📱 Version 1.0.19 (code 19)
**Release Date:** October 7, 2026  
**Type:** Pixelated Fold Layout, Speed Readout Scaling & Release Artifacts

### 🛠️ Changes Implemented:
- **Pixelated Fold Layout Optimization:** Responsive aspect ratio adaptation for tall and foldable displays, optimizing spacing and gaps.
- **Enlarged Speed Readout:** Scaled speed display to maximize readability without clipping.
- **Configurable Indicators:** Indicator count toggle between 3 and 6 lower tiles with persisted preferences.
- **Android Release:** Release compilation with signing configuration and reproducible native build scaffold.

---

## 📱 Version 1.0.18 (code 18)
**Release Date:** June 12, 2026  
**Type:** Layout Centering, Bigger Indicators & Configurable Bottom Tiles

### 🛠️ Changes Implemented:
- **Cleaned and Centered GT3 Dashboard Layout:** Removed the unused center compass box/cylinder in the GT3 dashboard. Centered the telemetry values and speedometer within the right content column (the area of the screen to the right of the vertical tachometer bar) using `left: 80, right: 15`.
- **Large Symmetrical Telemetry Indicators:** Significantly enlarged the center telemetry indicators for RPM, Trip, Range, and Temperature to improve readability.
  - Increased widget value font size from `20` to `26` and labels from `10` to `12`.
  - Added matching icons for RPM (`speedometer` icon) and Trip (`map-marker-distance` icon) with a size of `22` (was `18`), establishing a fully symmetric 2x2 grid.
  - Enlarged the temperature segmented blocks to match.
- **Configurable Bottom Indicators:** Fully integrated bottom grid indicators for both Pixelated and GT3 themes, allowing users to toggle which metrics are shown (such as Battery Volts/Amps, Motor Current, Duty Cycle, Peak Power, Efficiency, and G-Force) while maintaining symmetric layouts (3, 6, or 9 indicators).
- **Android Native Prebuild:** Regenerated clean native Android assets and successfully verified all TypeScript typing and unit tests.

---

## 📱 Version 1.0.15 (code 16)
**Release Date:** June 5, 2026  
**Type:** Critical Fix — Session Logging, Expo SDK 54 Compatibility & Play Store Preparation

### 🐛 Bugs Fixed:
- **Session Logging Completely Broken on Android:** Fixed a critical regression introduced in Expo SDK 54 where `expo-file-system` v19 deprecated all legacy functions (`getInfoAsync`, `writeAsStringAsync`, `makeDirectoryAsync`, `deleteAsync`) and replaced them with a class-based API (`File`, `Directory`, `Paths`). Every call to save a CSV session was silently throwing at runtime, resulting in **zero CSV files written** and **zero history records saved**. Solution: imported from `expo-file-system/legacy` to restore backward compatibility.
- **CSV Files Not Appearing in History:** The `AsyncStorage` write that persisted session records was inside the same `try/catch` block as the `FileSystem.writeAsStringAsync` call. When the file write failed (see above), the exception was caught and the history record was never saved. Fixed by decoupling — history is now persisted **first**, independently of the CSV file write.
- **Scoped Storage Incompatibility:** Android 10+ enforces scoped storage, making direct writes to `file:///storage/emulated/0/Download/` unreliable or impossible. Changed the primary CSV storage to `FileSystem.documentDirectory` (app-internal storage, guaranteed writable on all Android versions). Users can still export via the OS Share Sheet.
- **Settings Screen Developer Credit Missing:** Added developer name ("desarrollado por Ronny R") to the Settings footer below the connection state and above the app version.

### 🛠️ Changes Implemented:
- **expo-file-system Legacy Import:** Changed `import * as FileSystem from 'expo-file-system'` to `import * as FileSystem from 'expo-file-system/legacy'` in `SessionLogger.ts` to restore the legacy API that was removed in Expo SDK 54.
- **Session History Persistence Decoupled:** `stopRecording()` now saves the `SessionRecord` to `AsyncStorage` in its own `try/catch` block before attempting the CSV file write. Even if the disk write fails, the history entry is preserved.
- **Internal Storage as Primary:** CSV files are now stored at `{FileSystem.documentDirectory}bitdrive-logs/` (app-private, always accessible) instead of the external Downloads folder. The Share Sheet export still works for user-initiated sharing.
- **Directory Creation Caching:** Added `_logsDirPromise` cache to avoid redundant `makeDirectoryAsync` calls on every recording stop.
- **Play Store Texts Generated:** Created `PLAYSTORE_LISTING.md` with short description, full descriptions (EN/ES), What's New, tags, Data Safety section answers, Content Rating questionnaire, and publishing checklist.
- **Privacy Policy Updated:** All 4 privacy policy files (EN/ES × MD/HTML) updated to reflect that CSV files are now stored in internal app storage rather than Downloads. Updated "Last updated" date to June 5, 2026.
- **Developer Credit Added:** Added `developedBy` translation key ("developed by Ronny R" / "desarrollado por Ronny R") to translations and displayed it in the Settings screen footer.
- **Build Script Updated:** `build-release.bat` updated to generate AAB (App Bundle) via `gradlew bundleRelease` (required by Google Play) instead of APK. Added keystore restoration from backup after `expo prebuild`.
- **Version Bump:** Bumped to `1.0.15` (versionCode: `16`) in `app.json` and `package.json`.
- **AAB Generated:** Successfully compiled signed App Bundle at `android/app/build/outputs/bundle/release/app-release.aab` (92.6 MB).

### ⚠️ Breaking Changes (Internal):
- `expo-file-system` v19 API is completely different. All functions (`getInfoAsync`, `writeAsStringAsync`, `makeDirectoryAsync`, `deleteAsync`, `documentDirectory`) are now in the `expo-file-system/legacy` export or require the new `File`/`Directory`/`Paths` class API. This affects `SessionLogger.ts` only — no other files use `expo-file-system`.

---

## 📱 Version 1.0.14 (code 15)
**Release Date:** June 2, 2026  
**Type:** Code Quality, Bug Fixes & Log Storage

### 🛠️ Changes Implemented:
- **Shared Speed Calculator:** Extracted duplicated ERPM→km/h formula into `src/utils/speedCalculator.ts`. All 4 files (`DashboardScreen`, `SpeedGauge`, `SessionLogger`, `useVescStore`) now use the same utility.
- **Shared Constants:** Extracted battery/voltage defaults into `src/utils/constants.ts` — `calculateBatteryPercentage()`, `calculatePackEnergyWh()`, cell voltage limits.
- **Error Boundary:** Added `ErrorBoundary` component wrapping the entire navigation tree — catches render crashes and shows recovery screen instead of white screen.
- **Font Loading Timeout:** If custom fonts fail to load within 10 seconds, the app proceeds with system fonts instead of hanging on the loading screen.
- **Dynamic Voltage Range:** `DualCard` now uses battery cell configuration instead of hardcoded 36V–50.4V range.
- **Release Keystore:** Generated proper release keystore (`bitdrive-release.keystore`). Release builds now signed with app-specific key instead of debug certificate.
- **Settings Validation:** Error dialog now shows exactly which fields are invalid with their current values, instead of a generic message.
- **Log History Refresh:** History tab now auto-refreshes when Logs screen gains focus and when recording stops (manual or auto-stop).
- **CSV File Verification:** SessionLogger now verifies the CSV file was actually written to disk before saving the history record.
- **CSV Storage Location:** Changed from internal app storage to `Downloads/bitdrive-logs/` folder for easy access via file manager. Falls back to internal storage if external is not accessible.
- **Version Bump:** Bumped to `1.0.14` (versionCode: `15`).

---

## 📱 Version 1.0.13 (code 14)
**Release Date:** May 28, 2026  
**Type:** Critical Fixes & Stability Release

### 🛠️ Changes Implemented:
- **Android BLE Permissions Fix:** Added explicit `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT`, `BLUETOOTH_ADVERTISE`, `ACCESS_FINE_LOCATION` and legacy `BLUETOOTH`/`BLUETOOTH_ADMIN` permissions to `app.json` and iOS `infoPlist` strings for BLE and GPS. Fixes broken BLE on Android 12+ release builds.
- **BLE Plugin Config:** Upgraded `react-native-ble-plx` from simple string to plugin array config with proper peripheral/central modes declaration.
- **Motor Temp Warning Fields:** Added missing `temp_motor_warning` and `temp_motor_danger` input fields to the Settings screen. These were defined in the store but never exposed in the UI since v1.0.2.
- **Current Limit Fields:** Added `current_warning` and `current_danger` editable fields to the Settings screen. These values are used for haptic safety alerts but were previously fixed to hardcoded defaults and never persisted.
- **Auto-Reconnect BLE:** Implemented exponential-backoff auto-reconnect logic (5 attempts: 0.5s → 1s → 2s → 4s → 8s) that triggers automatically on unexpected disconnections (not on intentional user disconnect).
- **Last Device Persistence:** Saves last connected BLE device (ID + name) to AsyncStorage. A "Quick Connect" button now appears on the Devices screen for one-tap reconnection to the last known VESC.
- **Reconnecting Banner:** Shows a status banner on the Devices screen when auto-reconnect is in progress.
- **Mock Telemetry Fix:** Mock ERPM calculations now use the actual user-configured motor poles, gear ratio, and wheel diameter from Settings instead of hardcoded values (14p, 4.2, 107mm).
- **Dead Dependency Removal:** Removed `moti` from `package.json` — the library was fully replaced by native `Animated` API in v1.0.6 but the dependency was never cleaned up.
- **FileSystem Type Safety:** Removed unsafe `as any` cast on expo-file-system imports in `SessionLogger.ts`. Now uses `FileSystem.X()` direct access pattern.
- **Version Bump:** Bumped to `1.0.13` (versionCode: `14`).

---

## 📱 Version 1.0.8 (code 9)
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
