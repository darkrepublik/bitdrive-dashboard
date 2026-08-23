// VescBLE.ts
// Handles BLE scanning, connections, packet reassembly, polling, and mock telemetry.

import { BleManager, Device, Subscription } from 'react-native-ble-plx';
import {
  decode,
  buildGetValues,
  buildForwardCan,
  buildPingCan,
  parseGetValues,
  VescValues,
} from './VescPacket';
import { useVescStore } from '../store/useVescStore';
import BitDriveNative from '../native/BitDriveNative';

export interface BleDevice {
  id: string;
  name: string;
  rssi: number;
  isVesc: boolean;
}

export interface Observable<T> {
  subscribe(observer: (value: T) => void): { unsubscribe: () => void };
}

// UUIDs NRF UART
const UART_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const UART_RX_CHAR_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
const UART_TX_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

// Custom base64 converter since atob/btoa are not globally available in React Native (Hermes)
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < BASE64_CHARS.length; i++) {
  BASE64_LOOKUP[BASE64_CHARS.charCodeAt(i)] = i;
}

function base64ToBytes(base64: string): Uint8Array {
  const len = base64.length;
  let bufferLength = len * 0.75;
  if (base64[len - 1] === '=') {
    bufferLength--;
    if (base64[len - 2] === '=') {
      bufferLength--;
    }
  }

  const bytes = new Uint8Array(bufferLength);
  let p = 0;

  for (let i = 0; i < len; i += 4) {
    const encoded1 = BASE64_LOOKUP[base64.charCodeAt(i)];
    const encoded2 = BASE64_LOOKUP[base64.charCodeAt(i + 1)];
    const encoded3 = BASE64_LOOKUP[base64.charCodeAt(i + 2)];
    const encoded4 = BASE64_LOOKUP[base64.charCodeAt(i + 3)];

    bytes[p++] = (encoded1 << 2) | (encoded2 >> 4);
    if (p < bufferLength) {
      bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
    }
    if (p < bufferLength) {
      bytes[p++] = ((encoded3 & 3) << 6) | (encoded4 & 63);
    }
  }

  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let result = '';
  const len = bytes.length;

  for (let i = 0; i < len; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < len ? bytes[i + 1] : NaN;
    const b3 = i + 2 < len ? bytes[i + 2] : NaN;

    const c1 = b1 >> 2;
    const c2 = ((b1 & 3) << 4) | (isNaN(b2) ? 0 : b2 >> 4);
    const c3 = isNaN(b2) ? 64 : ((b2 & 15) << 2) | (isNaN(b3) ? 0 : b3 >> 6);
    const c4 = isNaN(b3) ? 64 : b3 & 63;

    result +=
      BASE64_CHARS[c1] +
      BASE64_CHARS[c2] +
      (c3 === 64 ? '=' : BASE64_CHARS[c3]) +
      (c4 === 64 ? '=' : BASE64_CHARS[c4]);
  }

  return result;
}

class VescBLEManager {
  private manager: BleManager | null = null;
  private connectedDevice: Device | null = null;
  private txCharacteristicSubscription: Subscription | null = null;
  private isScanning = false;
  private accumulatedBuffer = new Uint8Array(0);

  // Dynamic resolved UUIDs for compatibility with multiple Bluetooth chips (Spintend, NUS, HM-10)
  private activeServiceUuid = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  private activeRxCharUuid = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
  private activeTxCharUuid = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

  // Polling states
  private pollingIntervalId: NodeJS.Timeout | null = null;
  private mockIntervalId: NodeJS.Timeout | null = null;

  // Auto-reconnect state
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimeoutId: NodeJS.Timeout | null = null;
  private lastPolledEscIds: number[] = [0];
  private lastPollingHz = 10;
  private isIntentionalDisconnect = false;
  private _pendingIsReconnect = false;

  // Active settings
  public isMockMode = false;
  private connectedDeviceId: string | null = null;

  // Callbacks
  public onValues: (escId: number, values: VescValues) => void = () => {};
  public onFault: (escId: number, faultCode: number) => void = () => {};
  public onConnectionChange: (
    state: 'connected' | 'disconnected' | 'error',
    isReconnect?: boolean,
  ) => void = () => {};
  public onCanScanResults: (canIds: number[]) => void = () => {};

  // Mock telemetry internal states for riding simulator
  private mockTime = 0;
  private mockAmpHours = 0;
  private mockWattHours = 0;
  private mockTachometer = 0;
  private mockBatteryVoltage = 50.4; // 12S battery fully charged
  private simulatedFaultTriggered = false;
  private faultTriggerTimer: NodeJS.Timeout | null = null;

  constructor() {
    try {
      this.manager = new BleManager();
    } catch (e) {
      console.warn(
        'BLE Manager could not be initialized (likely in a simulator). Defaulting to Mock Mode.',
        e,
      );
      this.isMockMode = true;
    }
  }

  /**
   * Returns current Bluetooth adapter state
   */
  public async getBluetoothState(): Promise<string> {
    if (this.isMockMode || !this.manager) {
      return 'PoweredOn';
    }
    try {
      return await this.manager.state();
    } catch (e) {
      console.error('[BLE] Failed to get state:', e);
      return 'Unknown';
    }
  }

  /**
   * Scan for BLE devices. Emits updated list of unique devices.
   */
  public scan(): Observable<BleDevice[]> {
    return {
      subscribe: (observer: (value: BleDevice[]) => void) => {
        const foundDevicesMap = new Map<string, BleDevice>();

        if (this.isMockMode || !this.manager) {
          // Mock scanning
          console.log('[BLE] Starting Mock Scan...');
          this.isScanning = true;

          const mockDevices: BleDevice[] = [
            { id: 'MOCK-VESC-01', name: 'VESC Dual Pro Max', rssi: -58, isVesc: true },
            { id: 'MOCK-VESC-02', name: 'Flipsky VESC 6.6', rssi: -72, isVesc: true },
            { id: 'MOCK-REMOTE-01', name: 'VX2 Remote Screen', rssi: -85, isVesc: false },
            { id: 'MOCK-BIKE-01', name: 'Super73 Electric Bike', rssi: -64, isVesc: true },
            { id: 'MOCK-OTHER-01', name: 'AirPods Pro', rssi: -90, isVesc: false },
          ];

          let tick = 0;
          const interval = setInterval(() => {
            tick++;
            // Slowly reveal devices to simulate scanning radar
            const currentList = mockDevices.slice(0, Math.min(tick, mockDevices.length));
            // Add some RSSI variation
            const listWithRssiJitter = currentList.map((dev) => ({
              ...dev,
              rssi: dev.rssi + Math.floor(Math.random() * 5) - 2,
            }));
            observer(listWithRssiJitter);
          }, 800);

          return {
            unsubscribe: () => {
              console.log('[BLE] Stopping Mock Scan');
              clearInterval(interval);
              this.isScanning = false;
            },
          };
        }

        // Real BLE scanning
        console.log('[BLE] Starting Physical Scan...');
        this.isScanning = true;

        try {
          this.manager.startDeviceScan(
            null, // Scan all services, check UUID inside
            { allowDuplicates: true },
            (error, device) => {
              if (error) {
                console.error('[BLE] Scan Error callback:', error);
                this.onConnectionChange('error');
                this.isScanning = false;
                observer([]);
                return;
              }

              if (device) {
                const name = device.name || device.localName || 'Unknown Device';

                const VESC_SERVICE_UUID = '69400001-ccf9-e7c1-c757-f1267dd021e8';
                const NORDIC_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
                const HM10_SERVICE_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';

                const serviceUUIDs = (device.serviceUUIDs || []).map((uuid) => uuid.toLowerCase());
                const isVesc =
                  serviceUUIDs.includes(VESC_SERVICE_UUID) ||
                  serviceUUIDs.includes(NORDIC_SERVICE_UUID) ||
                  serviceUUIDs.includes(HM10_SERVICE_UUID) ||
                  name.toLowerCase().includes('vesc') ||
                  name.toLowerCase().includes('esc') ||
                  name.toLowerCase().includes('ubox') ||
                  name.toLowerCase().includes('spintend');

                const bleDevice: BleDevice = {
                  id: device.id,
                  name: name,
                  rssi: device.rssi || -100,
                  isVesc: isVesc,
                };

                foundDevicesMap.set(device.id, bleDevice);
                observer(Array.from(foundDevicesMap.values()));
              }
            },
          );
        } catch (scanError) {
          console.error('[BLE] startDeviceScan synchronously threw:', scanError);
          this.onConnectionChange('error');
          this.isScanning = false;
          observer([]);
        }

        return {
          unsubscribe: () => {
            console.log('[BLE] Stopping Physical Scan');
            if (this.manager) {
              try {
                this.manager.stopDeviceScan();
              } catch (e) {
                console.error('[BLE] stopDeviceScan failed:', e);
              }
            }
            this.isScanning = false;
          },
        };
      },
    };
  }

  /**
   * Connects to a device by ID (supports physical and mock IDs)
   */
  public async connect(deviceId: string): Promise<void> {
    console.log(`[BLE] Connecting to ${deviceId}...`);
    const isReconnect = this._pendingIsReconnect;
    this._pendingIsReconnect = false;
    this.connectedDeviceId = deviceId;
    this.onConnectionChange('disconnected');

    if (deviceId.startsWith('MOCK-') || this.isMockMode) {
      // Simulate mock connection
      this.isMockMode = true;
      await new Promise((resolve) => setTimeout(resolve, 1500));
      this.onConnectionChange('connected', isReconnect);
      console.log('[BLE] Mock connected successfully.');
      return;
    }

    if (!this.manager) {
      throw new Error('BLE Manager is not initialized.');
    }

    try {
      this.onConnectionChange('disconnected'); // Reset state
      const device = await this.manager.connectToDevice(deviceId);
      this.connectedDevice = device;

      // Discover services and characteristics
      await device.discoverAllServicesAndCharacteristics();
      console.log('[BLE] Services and characteristics discovered.');

      // Check which UART service is available on the device
      const services = await device.services();
      const serviceUuids = services.map((s) => s.uuid.toLowerCase());

      const VESC_SERVICE_UUID = '69400001-ccf9-e7c1-c757-f1267dd021e8';
      const VESC_RX_CHAR_UUID = '69400002-ccf9-e7c1-c757-f1267dd021e8';
      const VESC_TX_CHAR_UUID = '69400003-ccf9-e7c1-c757-f1267dd021e8';

      const NORDIC_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
      const NORDIC_RX_CHAR_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
      const NORDIC_TX_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

      const HM10_SERVICE_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
      const HM10_CHAR_UUID = '0000ffe1-0000-1000-8000-00805f9b34fb';

      if (serviceUuids.includes(VESC_SERVICE_UUID)) {
        this.activeServiceUuid = VESC_SERVICE_UUID;
        this.activeRxCharUuid = VESC_RX_CHAR_UUID;
        this.activeTxCharUuid = VESC_TX_CHAR_UUID;
        console.log('[BLE] Dynamic Service Check: Using standard VESC BLE Service UUIDs');
      } else if (serviceUuids.includes(NORDIC_SERVICE_UUID)) {
        this.activeServiceUuid = NORDIC_SERVICE_UUID;
        this.activeRxCharUuid = NORDIC_RX_CHAR_UUID;
        this.activeTxCharUuid = NORDIC_TX_CHAR_UUID;
        console.log('[BLE] Dynamic Service Check: Using Nordic NUS Service UUIDs');
      } else if (serviceUuids.includes(HM10_SERVICE_UUID)) {
        this.activeServiceUuid = HM10_SERVICE_UUID;
        this.activeRxCharUuid = HM10_CHAR_UUID;
        this.activeTxCharUuid = HM10_CHAR_UUID;
        console.log('[BLE] Dynamic Service Check: Using HM-10 Service UUIDs');
      } else {
        // Fallback
        this.activeServiceUuid = VESC_SERVICE_UUID;
        this.activeRxCharUuid = VESC_RX_CHAR_UUID;
        this.activeTxCharUuid = VESC_TX_CHAR_UUID;
        console.log(
          '[BLE] Dynamic Service Check: No known service found. Defaulting to standard VESC BLE UUIDs',
        );
      }

      // Increase MTU if possible for faster packet transfers
      try {
        await device.requestMTU(247);
        console.log('[BLE] MTU negotiated to 247');
      } catch (mtuError) {
        console.log(
          '[BLE] MTU negotiation failed, using default MTU (usually 20-23 bytes)',
          mtuError,
        );
      }

      // Subscribe to TX characteristic (notifications sent by VESC)
      this.txCharacteristicSubscription = device.monitorCharacteristicForService(
        this.activeServiceUuid,
        this.activeTxCharUuid,
        (error, char) => {
          if (error) {
            console.error('[BLE] Notification Monitor Error:', error);
            this.handleDisconnect();
            return;
          }
          if (char?.value) {
            // Decode base64 value to Uint8Array using custom helper
            const chunk = base64ToBytes(char.value);
            this.handleIncomingChunk(chunk);
          }
        },
      );

      this.onConnectionChange('connected', isReconnect);
      // Start foreground service for background BLE
      try {
        BitDriveNative.startBackgroundService();
      } catch (e) {
        console.log('[BLE] Foreground service start skipped:', e);
      }
    } catch (e) {
      console.error('[BLE] Connection failed:', e);
      this.onConnectionChange('error');
      throw e;
    }
  }

  /**
   * Returns the currently connected or connecting device ID.
   */
  public getConnectedDeviceId(): string | null {
    return this.connectedDeviceId;
  }

  public getConnectedDeviceName(): string | null {
    if (this.isMockMode) return 'MOCK-VESC-DUAL-PRO';
    return this.connectedDevice
      ? this.connectedDevice.name || this.connectedDevice.localName || 'VESC UART ADAPTER'
      : null;
  }

  /**
   * Scans for devices connected on the CAN bus using COMM_PING_CAN (62).
   */
  public async scanCanDevices(): Promise<number[]> {
    if (this.isMockMode) {
      console.log('[BLE] Mock mode: Discovered CAN IDs: [2]');
      return [2];
    }

    if (!this.connectedDevice) {
      console.warn('[BLE] CAN scan requested but not connected.');
      return [];
    }

    console.log('[BLE] Querying VESC for CAN devices...');
    return new Promise((resolve) => {
      let resolved = false;

      const timeoutId = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          this.onCanScanResults = () => {};
          console.log('[BLE] CAN scan timed out.');
          resolve([]);
        }
      }, 1500); // 1.5 second timeout

      this.onCanScanResults = (canIds) => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeoutId);
          this.onCanScanResults = () => {};
          resolve(canIds);
        }
      };

      this.writeRaw(buildPingCan()).catch((err) => {
        console.error('[BLE] Failed to write COMM_PING_CAN:', err);
        if (!resolved) {
          resolved = true;
          clearTimeout(timeoutId);
          this.onCanScanResults = () => {};
          resolve([]);
        }
      });
    });
  }

  /**
   * Disconnect current active device (intentional)
   */
  public disconnect(): void {
    console.log('[BLE] Intentional disconnect...');
    this.isIntentionalDisconnect = true;
    this.reconnectAttempts = 0;
    this.cancelReconnect();
    this.stopPolling();
    this.handleDisconnect();
  }

  private handleDisconnect(): void {
    if (this.txCharacteristicSubscription) {
      this.txCharacteristicSubscription.remove();
      this.txCharacteristicSubscription = null;
    }
    if (this.connectedDevice) {
      this.connectedDevice.cancelConnection().catch(() => {});
      this.connectedDevice = null;
    }
    this.accumulatedBuffer = new Uint8Array(0);
    this.onConnectionChange('disconnected');
    // Stop foreground service
    try {
      BitDriveNative.stopBackgroundService();
    } catch (e) {}
    console.log('[BLE] Disconnected.');

    // Attempt auto-reconnect if it was not intentional and we have a last device
    if (!this.isIntentionalDisconnect && this.connectedDeviceId && !this.isMockMode) {
      this.scheduleReconnect(this.connectedDeviceId);
    } else {
      this.connectedDeviceId = null;
    }
  }

  /**
   * Schedules an exponential-backoff auto-reconnect attempt.
   */
  private scheduleReconnect(deviceId: string): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn('[BLE] Max reconnect attempts reached. Giving up.');
      this.reconnectAttempts = 0;
      this.connectedDeviceId = null;
      return;
    }

    const delayMs = Math.min(500 * Math.pow(2, this.reconnectAttempts), 15000); // 0.5s, 1s, 2s, 4s, 8s
    this.reconnectAttempts++;
    console.log(
      `[BLE] Auto-reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delayMs}ms...`,
    );

    this.reconnectTimeoutId = setTimeout(async () => {
      try {
        console.log(`[BLE] Reconnecting to ${deviceId}...`);
        this._pendingIsReconnect = true;
        await this.connect(deviceId);
        this.reconnectAttempts = 0; // Reset on success
        // Re-start polling with last known ESC IDs
        this.startPolling(this.lastPolledEscIds, this.lastPollingHz);
      } catch (e) {
        console.warn('[BLE] Reconnect attempt failed:', e);
        this.scheduleReconnect(deviceId);
      }
    }, delayMs);
  }

  private cancelReconnect(): void {
    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }
  }

  /**
   * Reassembles fragmented BLE notifications and extracts complete packets.
   */
  public reassemblePacket(chunk: Uint8Array): Uint8Array | null {
    // Append chunk to buffer
    const newBuf = new Uint8Array(this.accumulatedBuffer.length + chunk.length);
    newBuf.set(this.accumulatedBuffer);
    newBuf.set(chunk, this.accumulatedBuffer.length);
    this.accumulatedBuffer = newBuf;

    // Search for start byte (0x02 or 0x03)
    let startIdx = -1;
    for (let i = 0; i < this.accumulatedBuffer.length; i++) {
      if (this.accumulatedBuffer[i] === 0x02 || this.accumulatedBuffer[i] === 0x03) {
        startIdx = i;
        break;
      }
    }

    if (startIdx === -1) {
      // No start byte found, clear the buffer
      this.accumulatedBuffer = new Uint8Array(0);
      return null;
    }

    // Discard any leading junk before the start byte
    if (startIdx > 0) {
      this.accumulatedBuffer = this.accumulatedBuffer.slice(startIdx);
    }

    if (this.accumulatedBuffer.length < 2) return null; // Wait for more data to read length

    const startByte = this.accumulatedBuffer[0];
    let payloadLen = 0;
    let headerLen = 0;

    if (startByte === 0x02) {
      payloadLen = this.accumulatedBuffer[1];
      headerLen = 2;
    } else {
      if (this.accumulatedBuffer.length < 3) return null; // Need 3 bytes to parse length for 0x03 start byte
      payloadLen = (this.accumulatedBuffer[1] << 8) | this.accumulatedBuffer[2];
      headerLen = 3;
    }

    const totalExpectedSize = headerLen + payloadLen + 3; // header + payload + 2 bytes CRC + 0x03 stop byte

    if (this.accumulatedBuffer.length < totalExpectedSize) {
      return null; // Wait for the remaining parts of the packet
    }

    // Extract the complete packet
    const completePacket = this.accumulatedBuffer.slice(0, totalExpectedSize);

    // Slice off the parsed packet from the accumulation buffer
    this.accumulatedBuffer = this.accumulatedBuffer.slice(totalExpectedSize);

    return completePacket;
  }

  /**
   * Handle incoming raw chunks from VESC
   */
  private handleIncomingChunk(chunk: Uint8Array): void {
    let packet = this.reassemblePacket(chunk);
    while (packet) {
      const decoded = decode(packet);
      if (decoded) {
        const { cmdId, payload } = decoded;

        // Check if local ESC telemetry (COMM_GET_VALUES = 4)
        if (cmdId === 4) {
          try {
            const values = parseGetValues(payload);
            this.onValues(0, values); // Local ESC is ID 0
            if (values.fault_code !== 0) {
              this.onFault(0, values.fault_code);
            }
          } catch (err) {
            console.error('[BLE] Failed to parse local VESC telemetry:', err);
          }
        }
        // Check if CAN forwarded response (COMM_FORWARD_CAN = 33)
        else if (cmdId === 33 && payload.length >= 2) {
          const senderCanId = payload[0];
          const innerCmdId = payload[1];
          const innerPayload = payload.slice(2);

          if (innerCmdId === 4) {
            try {
              const values = parseGetValues(innerPayload);
              this.onValues(senderCanId, values);
              if (values.fault_code !== 0) {
                this.onFault(senderCanId, values.fault_code);
              }
            } catch (err) {
              console.error(`[BLE] Failed to parse CAN ESC ${senderCanId} telemetry:`, err);
            }
          }
        }
        // Check if COMM_PING_CAN response (62)
        else if (cmdId === 62) {
          const canIds = Array.from(payload);
          console.log('[BLE] Discovered CAN IDs from packet:', canIds);
          this.onCanScanResults(canIds);
        }
      }

      // Check if there are more complete packets waiting in the buffer
      packet = this.reassemblePacket(new Uint8Array(0));
    }
  }

  /**
   * Sends packet command raw over Bluetooth
   */
  private async writeRaw(packet: Uint8Array): Promise<void> {
    if (!this.connectedDevice) return;

    // Encode to base64 using custom helper
    const base64Packet = bytesToBase64(packet);

    await this.connectedDevice.writeCharacteristicWithoutResponseForService(
      this.activeServiceUuid,
      this.activeRxCharUuid,
      base64Packet,
    );
  }

  /**
   * Starts periodic polling at standard Hz (usually 20Hz -> 50ms)
   */
  public startPolling(escIds: number[], hz: number): void {
    this.stopPolling();
    // Remember last polling config for auto-reconnect restoration
    this.lastPolledEscIds = escIds;
    this.lastPollingHz = hz;
    this.isIntentionalDisconnect = false;
    const intervalMs = Math.round(1000 / hz);
    console.log(
      `[BLE] Starting Polling for ESC IDs [${escIds.join(', ')}] at ${hz}Hz (${intervalMs}ms)...`,
    );

    if (this.isMockMode) {
      this.startMockTelemetry(escIds, intervalMs);
      return;
    }

    // Telemetry polling: alternated or parallel requests
    let scanToggle = 0;
    this.pollingIntervalId = setInterval(() => {
      if (escIds.length === 0) return;

      const activeIndex = scanToggle % escIds.length;
      const targetEsc = escIds[activeIndex];
      scanToggle++;

      if (targetEsc === 0) {
        // Request local ESC values directly
        this.writeRaw(buildGetValues()).catch(() => {});
      } else {
        // Request secondary ESC via CAN forward
        const innerGetValues = new Uint8Array([4]); // COMM_GET_VALUES cmdId
        const forwardPacket = buildForwardCan(targetEsc, innerGetValues);
        this.writeRaw(forwardPacket).catch(() => {});
      }
    }, intervalMs);
  }

  /**
   * Stops polling timers
   */
  public stopPolling(): void {
    console.log('[BLE] Stopping Polling...');
    if (this.pollingIntervalId) {
      clearInterval(this.pollingIntervalId);
      this.pollingIntervalId = null;
    }
    if (this.mockIntervalId) {
      clearInterval(this.mockIntervalId);
      this.mockIntervalId = null;
    }
    if (this.faultTriggerTimer) {
      clearTimeout(this.faultTriggerTimer);
      this.faultTriggerTimer = null;
    }
    this.cancelReconnect();
  }

  /**
   * Generates realistic simulated riding telemetry.
   */
  private startMockTelemetry(escIds: number[], intervalMs: number): void {
    this.mockTime = 0;
    this.mockAmpHours = 0.05;
    this.mockWattHours = 2.5;
    this.mockTachometer = 0;
    const storeSettings = useVescStore.getState().settings;
    const cells = storeSettings.battery_cells || 12;
    this.mockBatteryVoltage = cells * 4.2;

    // Periodically trigger a fault code simulation (e.g. overcurrent) for 3 seconds every 30 seconds
    const scheduleFaultTrigger = () => {
      this.faultTriggerTimer = setTimeout(() => {
        this.simulatedFaultTriggered = true;
        console.log('[MOCK BLE] Triggered ABS_OVER_CURRENT Fault code 4!');
        this.faultTriggerTimer = setTimeout(() => {
          this.simulatedFaultTriggered = false;
          console.log('[MOCK BLE] Fault cleared.');
          scheduleFaultTrigger();
        }, 3000);
      }, 25000);
    };
    scheduleFaultTrigger();

    this.mockIntervalId = setInterval(() => {
      this.mockTime += intervalMs / 1000.0;
      const t = this.mockTime;

      // Simulate a riding pattern (acceleration, cruising, coasting, braking)
      // 0s-5s: stationary
      // 5s-15s: strong acceleration up to 45kmh
      // 15s-25s: cruising around 40-45kmh with micro ripples
      // 25s-28s: braking (re-gen) to 20kmh
      // 28s-35s: slow cruising
      // 35s-40s: hard braking to 0kmh
      // Repeats every 40s
      const phaseTime = t % 40;
      let targetSpeedKmh = 0;
      let motorCurrent = 0;
      let batteryCurrent = 0;

      if (phaseTime < 5) {
        targetSpeedKmh = 0;
        motorCurrent = 0;
        batteryCurrent = 0;
      } else if (phaseTime < 15) {
        // Accelerating
        const progress = (phaseTime - 5) / 10;
        targetSpeedKmh = progress * 48;
        motorCurrent = 25 + Math.sin(t * 10) * 3 + progress * 20;
        batteryCurrent = motorCurrent * 0.7; // battery current is lower depending on duty
      } else if (phaseTime < 25) {
        // Cruising
        targetSpeedKmh = 45 + Math.sin(t * 2) * 1.5;
        motorCurrent = 8 + Math.sin(t * 5) * 2;
        batteryCurrent = motorCurrent * 0.8;
      } else if (phaseTime < 28) {
        // Braking
        const progress = (phaseTime - 25) / 3;
        targetSpeedKmh = 45 - progress * 25;
        motorCurrent = -15 - Math.random() * 5; // Regenerative braking motor current
        batteryCurrent = motorCurrent * 0.5; // Negative battery current charging
      } else if (phaseTime < 35) {
        // Slow cruise
        targetSpeedKmh = 20 + Math.sin(t) * 1;
        motorCurrent = 4 + Math.sin(t * 3) * 1;
        batteryCurrent = motorCurrent * 0.6;
      } else {
        // Hard braking
        const progress = (phaseTime - 35) / 5;
        targetSpeedKmh = 21 - progress * 21;
        motorCurrent = -22;
        batteryCurrent = motorCurrent * 0.4;
      }

      // Convert speed to RPM using the ACTUAL user-configured settings
      // speed_kmh = (erpm / poles) * (60 / ratio) * (wheel * PI / 1000) / 1000
      // erpm = speed_kmh * poles * ratio * 1000 * 1000 / (60 * wheel * PI)
      const wheelDiameterMm = storeSettings.wheel_diameter_mm || 107;
      const motorPoles = storeSettings.motor_poles || 14;
      const gearRatio = storeSettings.gear_ratio || 4.2;
      const erpm = Math.round(
        (targetSpeedKmh * motorPoles * gearRatio * 1000000) / (120 * wheelDiameterMm * Math.PI),
      );

      // Calculate voltage discharge based on battery integration
      // Drain battery at rate of battery current
      const cells = useVescStore.getState().settings.battery_cells || 12;
      const minMockV = cells * 3.0;
      const maxMockV = cells * 4.2;
      this.mockBatteryVoltage -= (batteryCurrent * (intervalMs / 1000)) / 10000; // very slow drain
      if (this.mockBatteryVoltage < minMockV) this.mockBatteryVoltage = maxMockV; // Recharge mock battery if empty

      // Power calculation
      const powerW = this.mockBatteryVoltage * batteryCurrent;

      // Energy calculation
      const hoursPassed = intervalMs / 1000 / 3600;
      this.mockAmpHours += Math.max(0, batteryCurrent) * hoursPassed;
      this.mockWattHours += Math.max(0, powerW) * hoursPassed;

      // Tachometer calculation
      this.mockTachometer += Math.round((erpm * (intervalMs / 1000)) / 60);

      // Temperatures rise based on current
      const tempBaseFet = 35 + Math.sin(t * 0.05) * 5;
      const tempRiseFet = Math.max(0, motorCurrent) * 0.2 + (this.simulatedFaultTriggered ? 25 : 0);
      const tempFET = parseFloat((tempBaseFet + tempRiseFet).toFixed(1));

      const tempBaseMotor = 42 + Math.sin(t * 0.03) * 3;
      const tempRiseMotor = Math.max(0, motorCurrent) * 0.4;
      const tempMotor = parseFloat((tempBaseMotor + tempRiseMotor).toFixed(1));

      const dutyNow = parseFloat((targetSpeedKmh / 60.0).toFixed(3)); // max speed ~60kmh
      const faultCode = this.simulatedFaultTriggered ? 4 : 0; // 4 = ABS_OVER_CURRENT

      escIds.forEach((escId) => {
        // Add small variations between ESC 0 and ESC 48 (e.g. Master and Slave ESCs)
        const idOffset = escId === 48 ? 0.02 : 0;
        const currentVariation = 1.0 + (escId === 48 ? -0.5 : 0.5) * Math.random();

        const mockValues: VescValues = {
          temp_fet: parseFloat((tempFET + idOffset * 10).toFixed(1)),
          temp_motor: parseFloat((tempMotor + idOffset * 5).toFixed(1)),
          current_motor: parseFloat((motorCurrent * currentVariation).toFixed(2)),
          current_input: parseFloat((batteryCurrent * currentVariation).toFixed(2)),
          id: 0,
          iq: parseFloat((motorCurrent * currentVariation).toFixed(2)),
          duty_now: Math.min(0.95, Math.max(-0.95, dutyNow + (escId === 48 ? -0.01 : 0.01))),
          rpm: Math.round(erpm * (escId === 48 ? 0.99 : 1.01)),
          v_in: parseFloat((this.mockBatteryVoltage + (escId === 48 ? -0.1 : 0.1)).toFixed(1)),
          amp_hours: parseFloat(this.mockAmpHours.toFixed(4)),
          amp_hours_charged: 0,
          watt_hours: parseFloat(this.mockWattHours.toFixed(4)),
          watt_hours_charged: 0,
          tachometer: this.mockTachometer,
          tachometer_abs: this.mockTachometer,
          fault_code: faultCode,
          pid_pos_now: 0,
          controller_id: escId,
          temp_mos1: parseFloat((tempFET + 0.1).toFixed(1)),
          temp_mos2: parseFloat((tempFET - 0.1).toFixed(1)),
          temp_mos3: parseFloat(tempFET.toFixed(1)),
          vd: 0.1,
          vq: 1.2,
        };

        this.onValues(escId, mockValues);
        if (mockValues.fault_code !== 0) {
          this.onFault(escId, mockValues.fault_code);
        }
      });
    }, intervalMs);
  }
}

export default new VescBLEManager();
