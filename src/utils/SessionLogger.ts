// SessionLogger.ts
// Handles recording, storing, listing, and exporting VESC riding sessions as CSV.

import * as FileSystem from 'expo-file-system';
const { documentDirectory, writeAsStringAsync, deleteAsync, getInfoAsync } = FileSystem as any;
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVescStore } from '../store/useVescStore';

export interface TelemetryRow {
  timestamp: number;
  speedKmh: number;
  currentMotorA: number;
  currentInputA: number;
  voltageV: number;
  tempFetC: number;
  tempMotorC: number;
  dutyCycle: number;
  erpm: number;
  faultCode: number;
  powerW: number;
}

export interface SessionRecord {
  id: string;
  filename: string;
  date: string;
  duration: number; // seconds
  distance: number; // km
  maxPower: number; // W
}

class SessionLogger {
  private recordingIntervalId: NodeJS.Timeout | null = null;
  private currentLogs: TelemetryRow[] = [];
  private isRecordingSession = false;
  private maxPowerRecorded = 0;
  private sessionStartTime = 0;

  public onRecordingStateChange: (isRecording: boolean) => void = () => {};

  public isRecording(): boolean {
    return this.isRecordingSession;
  }

  /**
   * Start a new recording session
   */
  public startRecording(): void {
    if (this.isRecordingSession) return;
    console.log('[LOGGER] Starting Session Recording...');
    this.currentLogs = [];
    this.isRecordingSession = true;
    this.maxPowerRecorded = 0;
    this.sessionStartTime = Date.now();
    this.onRecordingStateChange(true);

    this.recordingIntervalId = setInterval(() => {
      const storeState = useVescStore.getState();
      const activeId = storeState.activeEscId;
      const values = storeState.values[activeId];

      if (!values) return; // Skip if no values populated yet

      const speedKmh = Math.abs(
        (values.rpm / storeState.settings.motor_poles) *
          (60 / storeState.settings.gear_ratio) *
          ((storeState.settings.wheel_diameter_mm * Math.PI) / 1000.0) /
          1000.0
      );

      const power = values.v_in * values.current_input;
      if (power > this.maxPowerRecorded) {
        this.maxPowerRecorded = power;
      }

      const row: TelemetryRow = {
        timestamp: Date.now() - this.sessionStartTime,
        speedKmh: parseFloat(speedKmh.toFixed(2)),
        currentMotorA: values.current_motor,
        currentInputA: values.current_input,
        voltageV: values.v_in,
        tempFetC: values.temp_fet,
        tempMotorC: values.temp_motor,
        dutyCycle: parseFloat((values.duty_now * 100).toFixed(2)),
        erpm: values.rpm,
        faultCode: values.fault_code,
        powerW: parseFloat(power.toFixed(1)),
      };

      this.currentLogs.push(row);
    }, 500); // 500ms snapshots
  }

  /**
   * Stop current recording, save to filesystem, and return the session ID
   */
  public async stopRecording(): Promise<string | null> {
    if (!this.isRecordingSession) return null;
    console.log('[LOGGER] Stopping Session Recording...');
    this.isRecordingSession = false;
    this.onRecordingStateChange(false);

    if (this.recordingIntervalId) {
      clearInterval(this.recordingIntervalId);
      this.recordingIntervalId = null;
    }

    if (this.currentLogs.length === 0) {
      console.log('[LOGGER] No logs recorded, cancelling save.');
      return null;
    }

    const duration = (Date.now() - this.sessionStartTime) / 1000.0;
    const storeState = useVescStore.getState();
    const distance = storeState.sessionDistance;

    const sessionId = `session_${Date.now()}`;
    const filename = `${sessionId}.csv`;
    const fileUri = `${documentDirectory}${filename}`;

    // Convert logs to CSV string
    const csvContent = this.compileToCSV();

    try {
      // Write file
      await writeAsStringAsync(fileUri, csvContent);
      console.log(`[LOGGER] Session file written to: ${fileUri}`);

      // Save session record to history list
      const record: SessionRecord = {
        id: sessionId,
        filename: filename,
        date: new Date().toLocaleString(),
        duration: Math.round(duration),
        distance: parseFloat(distance.toFixed(3)),
        maxPower: parseFloat(this.maxPowerRecorded.toFixed(1)),
      };

      const history = await this.getHistory();
      history.unshift(record);
      await AsyncStorage.setItem('vesc_session_history', JSON.stringify(history));

      this.currentLogs = [];
      return sessionId;
    } catch (e) {
      console.error('[LOGGER] Error writing session log to storage:', e);
      return null;
    }
  }

  /**
   * Helper to compile recorded JSON data to CSV text
   */
  private compileToCSV(): string {
    const headers = [
      'Timestamp (ms)',
      'Speed (km/h)',
      'Motor Current (A)',
      'Battery Current (A)',
      'Battery Voltage (V)',
      'MOSFET Temp (C)',
      'Motor Temp (C)',
      'Duty Cycle (%)',
      'ERPM',
      'Fault Code',
      'Power (W)'
    ];

    const csvRows = [headers.join(',')];

    this.currentLogs.forEach(row => {
      const line = [
        row.timestamp,
        row.speedKmh,
        row.currentMotorA,
        row.currentInputA,
        row.voltageV,
        row.tempFetC,
        row.tempMotorC,
        row.dutyCycle,
        row.erpm,
        row.faultCode,
        row.powerW
      ];
      csvRows.push(line.join(','));
    });

    return csvRows.join('\n');
  }

  /**
   * Gets list of all stored session records
   */
  public async getHistory(): Promise<SessionRecord[]> {
    try {
      const rawHistory = await AsyncStorage.getItem('vesc_session_history');
      return rawHistory ? JSON.parse(rawHistory) : [];
    } catch (e) {
      console.error('[LOGGER] Failed to get session history list:', e);
      return [];
    }
  }

  /**
   * Share/Export a specific session using OS sharing sheet
   */
  public async exportCSV(record: SessionRecord): Promise<void> {
    const fileUri = `${documentDirectory}${record.filename}`;
    try {
      // Check if file exists
      const fileInfo = await getInfoAsync(fileUri);
      if (!fileInfo.exists) {
        throw new Error('CSV Session log file does not exist on disk.');
      }

      const available = await isAvailableAsync();
      if (!available) {
        alert('Sharing is not supported on this operating system/device.');
        return;
      }

      await shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: `Export Session ${record.date}`,
        UTI: 'public.comma-separated-values-text'
      });
    } catch (e: any) {
      console.error('[LOGGER] Failed to export CSV:', e);
      alert(`Export error: ${e.message}`);
    }
  }

  /**
   * Delete a session and its file
   */
  public async deleteSession(sessionId: string): Promise<void> {
    const history = await this.getHistory();
    const index = history.findIndex(r => r.id === sessionId);

    if (index !== -1) {
      const record = history[index];
      const fileUri = `${documentDirectory}${record.filename}`;
      
      try {
        await deleteAsync(fileUri, { idempotent: true });
        console.log(`[LOGGER] Session file deleted: ${fileUri}`);

        history.splice(index, 1);
        await AsyncStorage.setItem('vesc_session_history', JSON.stringify(history));
      } catch (e) {
        console.error('[LOGGER] Error deleting session file:', e);
      }
    }
  }
}

export default new SessionLogger();
