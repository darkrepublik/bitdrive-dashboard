# BitDrive Dashboard

Una aplicación React Native (Expo) premium para el monitoreo de telemetría en tiempo real de controladores de velocidad VESC (Vedder ESC) a través de Bluetooth Low Energy (BLE). Diseñada con una estética oscura estilo Tesla/Linear para vehículos eléctricos personalizados como e-skates, e-bikes y más.

La aplicación es de **solo lectura (monitoreo)**, evitando controles de motor para garantizar la máxima seguridad durante la visualización.

---

## Características Principales

- **Dashboard en Tiempo Real**: Visualización de velocidad en km/h, RPM eléctricas (ERPM), corriente del motor/batería, temperaturas MOSFET y del motor, y voltaje de la batería.
- **SpeedGauge de Alta Performance**: Velocímetro semicircular animado con gradiente utilizando `@shopify/react-native-skia` y físicas de resorte mediante `react-native-reanimated`.
- **Alertas y Umbrales Críticos**: Los valores de corriente, MOSFET y motor se colorean dinámicamente y activan alertas hápticas (`expo-haptics`) al cruzar límites configurables.
- **Monitoreo Dual ESC (Multi-ESC)**: Soporte para monitoreo de 2 controladores VESC (ID local 0 y secundario 48 por CAN-Bus) utilizando tramas de reenvío `COMM_FORWARD_CAN`.
- **Fallas de Diagnóstico**: Banner deslizante animado que decodifica y muestra los códigos de error críticos del VESC (DRV, Overcurrent, Over-temp, etc.).
- **Gráficos e Historial de Sesión**: 4 gráficos apilados en tiempo real (Velocidad, Amperios, Temperatura FET, Voltaje) utilizando `victory-native` con renderizado de alto rendimiento.
- **Grabador de Sesiones CSV**: Exportación de la telemetría en tiempo real a archivos CSV para posterior análisis mediante `expo-file-system` y `expo-sharing`.
- **Modo Simulador Integrado**: Simulación de conducción a 20Hz para explorar todas las pantallas y gráficos de forma interactiva en simuladores sin hardware real.

---

## Arquitectura del Proyecto

El código está estructurado en módulos claros y fuertemente tipados:

```
/vesc-ble-commander
  ├── App.tsx                   # Punto de entrada principal, carga de fuentes y barra de pestañas
  ├── /src
  │     ├── /ble
  │     │     ├── VescPacket.ts # Serialización/deserialización, CRC16-CCITT y parser de bytes
  │     │     └── VescBLE.ts    # Conector BLE, reensamblador de fragmentación MTU y simulador
  │     ├── /store
  │     │     └── useVescStore.ts # Manejo de estado con Zustand (historial circular, configuraciones)
  │     ├── /utils
  │     │     └── SessionLogger.ts # Registro periódico de snapshots a disco y exportación CSV
  │     ├── /components
  │     │     ├── ConnectionStatusPill.tsx # Indicador animado de conexión BLE
  │     │     ├── SpeedGauge.tsx           # Velocímetro Skia conTicks y ERPM
  │     │     ├── MetricCard.tsx           # Tarjeta individual con alert dot, barra y sparkline
  │     │     ├── DualCard.tsx             # Tarjeta ancha (Voltaje y Duty) con barra animada
  │     │     ├── FaultBanner.tsx          # Alerta de fallas VESC decodificadas con hápticos
  │     │     ├── SessionBar.tsx           # Resumen fijo de distancia y tiempo acumulados
  │     │     └── EscSelector.tsx          # Selector de controlador Master (0) o Slave (48)
  │     └── /screens
  │           ├── DashboardScreen.tsx      # Cabina principal de telemetría consolidada
  │           ├── DevicesScreen.tsx        # Escáner BLE, radar y estado de enlace multi-ESC
  │           └── LogsScreen.tsx           # Panel de gráficos apilados y logs guardados
```

---

## Cómo Conectar al Controlador VESC (Hardware)

Para establecer comunicación real entre la aplicación y tu controlador VESC, debes configurar los siguientes parámetros:

### 1. Configuración en VESC Tool (Software de tu VESC)
1. Conecta tu VESC a tu computadora usando USB y abre la aplicación **VESC Tool**.
2. Dirígete a **App Settings** -> **General**.
3. Configura **App to Use** en **UART** (o **PPM and UART** si utilizas un receptor remoto de gatillo clásico por PPM).
4. Dirígete a **App Settings** -> **UART**.
5. Asegura que la velocidad **Baudrate** esté configurada en **115200 bps** (velocidad estándar que espera la app).

### 2. Módulo de Bluetooth Requerido (Hardware)
El VESC requiere un módulo transceptor serial Bluetooth para comunicarse. Los siguientes son 100% compatibles:
- **Módulo Oficial VESC NRF51 / NRF52**: Módulos BLE basados en chips nRF de Nordic Semiconductor.
- **ESP32**: Módulo programado como puente UART-BLE.
- **Módulos genéricos HM-10 / AT-09**: Aunque son compatibles, el firmware oficial de VESC Tool prefiere los chips nRF.

*Conexión física en el VESC (Puerto UART/COMM):*
- VCC Módulo BLE  --->  5V o 3.3V del puerto UART del VESC
- GND Módulo BLE  --->  GND del VESC
- TXD Módulo BLE  --->  RX del puerto UART del VESC
- RXD Módulo BLE  --->  TX del puerto UART del VESC

---

## Cómo Instalar y Ejecutar la Aplicación

### Requisitos Previos
- Node.js v18 o superior instalado.
- Dispositivo móvil real con la app **Expo Go** instalada (disponible en Google Play Store y Apple App Store).

### Instrucciones de Arranque
1. Clona el proyecto o navega al directorio del código:
   ```bash
   cd C:/Users/rrope/.gemini/antigravity/scratch/vesc-ble-commander
   ```
2. Instala los paquetes de Node:
   ```bash
   npm install
   ```
3. Inicia el servidor de desarrollo de Expo:
   ```bash
   npm run start
   ```
4. Abre la cámara de tu teléfono móvil y escanea el código QR que se imprime en tu consola para abrir la aplicación instantáneamente dentro de **Expo Go**.

### Pruebas en el Simulador (Modo Demo)
Si estás probando la app en un simulador Android Studio o Xcode sin hardware físico:
1. Dirígete a la pestaña **Devices** (Dispositivos).
2. Activa el interruptor **SIMULATOR** en la parte superior derecha.
3. Presiona el botón **SEARCH VESC** y verás aparecer una lista de controladores simulados (ej. *VESC Dual Pro Max*).
4. Presiona **CONNECT** en el dispositivo simulado.
5. El dashboard cobrará vida inmediatamente, simulando una ruta de conducción a 20Hz con curvas de corriente y calentamiento MOSFET. Podrás iniciar/detener grabaciones en **Logs** e interactuar con los gráficos Victory de 60 segundos.
