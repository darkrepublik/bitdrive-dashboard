# Política de Privacidad — BitDrive Dashboard

**Última actualización:** 5 de junio de 2026

## Resumen

BitDrive Dashboard no recopila, almacena ni transmite ningún dato personal a servidores externos. Toda la información procesada por la aplicación permanece exclusivamente en el dispositivo del usuario.

---

## 1. Información que recopilamos

### 1.1 Datos de telemetría VESC (Bluetooth LE)
La aplicación se conecta mediante Bluetooth Low Energy a controladores de motor VESC para leer datos de telemetría en modo de solo lectura:
- Velocidad, RPM, temperatura, voltaje, corriente, ciclo de trabajo, consumo energético
- Códigos de falla del controlador

Estos datos se muestran en tiempo real en el dashboard y **nunca se envían a ningún servidor**.

### 1.2 Ubicación (GPS)
- **Propósito exclusivo:** Calcular velocidad como alternativa al cálculo basado en RPM del VESC.
- **Uso solo en primer plano:** La ubicación solo se solicita mientras la aplicación está visible.
- **Precisión:** Se utiliza `BestForNavigation` para máxima exactitud.
- **Frecuencia:** Una muestra cada 400ms.
- Los datos de ubicación **no se almacenan ni transmiten**.

### 1.3 Acelerómetro
- **Propósito:** Medir fuerzas G (gravedad) durante la conducción.
- **Frecuencia:** 10Hz con filtro de media móvil.
- Los datos de acelerómetro **no se almacenan ni transmiten**.

### 1.4 Archivos CSV de sesión
- La aplicación permite grabar sesiones de conducción en archivos CSV.
- Los archivos se guardan localmente en el almacenamiento interno de la aplicación (accesible solo por la app).
- El usuario controla explícitamente cuándo iniciar/detener la grabación.
- La exportación se realiza mediante el sistema de compartición nativo del dispositivo (Share Sheet), lo que permite guardar o enviar el archivo a cualquier destino.
- Los archivos CSV **no se envían automáticamente a ningún servidor**.

### 1.5 Preferencias de usuario
- Configuraciones mecánicas, umbrales de alerta, preferencias de UI y odómetro.
- Se almacenan localmente mediante `AsyncStorage`.
- **No se sincronizan ni respaldan en la nube** (a menos que el sistema operativo lo haga mediante su propio backup local cifrado).

---

## 2. Permisos que solicita la aplicación

| Permiso | Propósito |
|---|---|
| `BLUETOOTH_SCAN` | Detectar y conectar controladores VESC |
| `BLUETOOTH_CONNECT` | Mantener conexión BLE con el VESC |
| `ACCESS_FINE_LOCATION` | Velocidad GPS alternativa |
| `ACCESS_COARSE_LOCATION` | Necesario para BLE en Android 12+ |
| `POST_NOTIFICATIONS` | Servicio en primer plano para mantener conexión BLE activa |

---

## 3. No recopilamos

- **No** creamos cuentas de usuario
- **No** solicitamos correo electrónico ni información personal
- **No** usamos SDKs de análisis (analytics)
- **No** usamos SDKs de publicidad
- **No** compartimos datos con terceros
- **No** transmitimos datos a servidores externos
- **No** almacenamos ubicación GPS de forma persistente
- **No** grabamos audio ni video

---

## 4. Almacenamiento y seguridad

- Todos los datos residen exclusivamente en el almacenamiento local del dispositivo.
- No existe infraestructura en la nube, backend ni API externa.
- Los archivos CSV se almacenan en el directorio de Descargas accesible por el usuario.
- No se implementan mecanismos de cifrado adicionales porque los datos nunca salen del dispositivo.

---

## 5. Servicios de terceros

La aplicación utiliza los siguientes servicios y librerías de código abierto:

| SDK/Librería | Propósito |
|---|---|
| `react-native-ble-plx` | Comunicación Bluetooth LE con VESC |
| `expo-location` | Velocidad GPS |
| `expo-sensors` (Accelerometer) | Medición de fuerzas G |
| `expo-file-system` | Almacenamiento de logs CSV |
| `expo-sharing` | Exportación de archivos vía Share Sheet |
| `@react-native-async-storage/async-storage` | Almacenamiento local de preferencias |

Ninguno de estos servicios recopila datos en nuestro nombre. Todos operan localmente en el dispositivo.

---

## 6. Retención y eliminación de datos

- **Archivos CSV:** Permiten al usuario iniciar/detener la grabación en cualquier momento. Los archivos pueden eliminarse manualmente desde la aplicación (pantalla de Logs → pestaña History) o directamente desde el administrador de archivos del dispositivo.
- **Preferencias:** Se eliminan al desinstalar la aplicación o al borrar los datos de la app desde Ajustes del sistema.
- **No existe retención por nuestra parte** porque no almacenamos datos en servidores.

---

## 7. Cambios en esta política

Podemos actualizar esta política de privacidad ocasionalmente. La fecha de "Última actualización" al inicio del documento refleja el cambio más reciente. Notificaremos cambios sustanciales a través de la descripción de la aplicación en Google Play Store.

---

## 8. Contacto

**Desarrollador:** Ronny R  
**Correo electrónico:** darkrepublik@gmail.com  
**Aplicación:** BitDrive Dashboard para Android

---

## 9. Cumplimiento legal

Esta política cumple con:
- **GDPR (Reglamento General de Protección de Datos de la UE)** — dado que no recopilamos datos personales, no aplica la necesidad de consentimiento para tratamiento de datos.
- **CCPA (California Consumer Privacy Act)** — no vendemos ni compartimos información personal.
- **Google Play Data Safety** — todos los datos declarados en esta política se reflejan en la sección de Seguridad de Datos de Google Play.
