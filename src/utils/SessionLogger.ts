// SessionLogger.ts
// Handles recording, storing, listing, and exporting VESC riding sessions as CSV.

import * as FileSystem from 'expo-file-system/legacy';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVescStore } from '../store/useVescStore';
import { erpmToKmh } from './speedCalculator';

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
  ampHours: number;
  ampHoursCharged: number;
  wattHours: number;
  wattHoursCharged: number;
  tachometer: number;
  tachometerAbs: number;
  idCurrent: number;
  iqCurrent: number;
  vdVoltage: number;
  vqVoltage: number;
  pidPos: number;
  controllerId: number;
  tempMos1: number;
  tempMos2: number;
  tempMos3: number;
  gForce: number;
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
  private _logsDirPromise: Promise<string> | null = null;

  public onRecordingStateChange: (isRecording: boolean) => void = () => {};

  /**
   * Returns the logs directory URI.
   * Uses app internal document directory for guaranteed write access on all Android versions.
   * External Downloads access requires SAF on Android 10+ and is handled via sharing.
   */
  private getLogsDir(): Promise<string> {
    if (this._logsDirPromise) return this._logsDirPromise;
    this._logsDirPromise = (async () => {
      const dir = `${FileSystem.documentDirectory}bitdrive-logs/`;
      try {
        const dirInfo = await FileSystem.getInfoAsync(dir);
        if (!dirInfo.exists) {
          await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
          console.log('[LOGGER] Created logs directory:', dir);
        }
        return dir;
      } catch (e) {
        console.error('[LOGGER] Failed to create logs directory:', e);
        throw e;
      }
    })();
    return this._logsDirPromise;
  }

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
      let values = storeState.values[activeId];

      if (!values) {
        const availableIds = Object.keys(storeState.values);
        if (availableIds.length > 0) {
          values = storeState.values[Number(availableIds[0])];
        }
      }

      if (!values) return; // Skip if no values populated yet

      const speedKmh = storeState.settings.use_gps_speed
        ? storeState.gpsSpeedKmh
        : erpmToKmh(
            values.rpm,
            storeState.settings.motor_poles,
            storeState.settings.gear_ratio,
            storeState.settings.wheel_diameter_mm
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
        ampHours: values.amp_hours,
        ampHoursCharged: values.amp_hours_charged,
        wattHours: values.watt_hours,
        wattHoursCharged: values.watt_hours_charged,
        tachometer: values.tachometer,
        tachometerAbs: values.tachometer_abs,
        idCurrent: values.id,
        iqCurrent: values.iq,
        vdVoltage: values.vd,
        vqVoltage: values.vq,
        pidPos: values.pid_pos_now,
        controllerId: values.controller_id,
        tempMos1: values.temp_mos1,
        tempMos2: values.temp_mos2,
        tempMos3: values.temp_mos3,
        gForce: parseFloat(storeState.gForce.toFixed(2)),
      };

      this.currentLogs.push(row);
    }, 500); // 500ms snapshots
  }

  /**
   * Stop current recording, persist history + file, and return the session ID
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

    const duration = (Date.now() - this.sessionStartTime) / 1000.0;
    const storeState = useVescStore.getState();
    const distance = storeState.sessionDistance;

    const sessionId = `session_${Date.now()}`;
    const filename = `${sessionId}.csv`;

    // Build the session record
    const record: SessionRecord = {
      id: sessionId,
      filename: filename,
      date: new Date().toLocaleString(),
      duration: Math.round(duration),
      distance: parseFloat(distance.toFixed(3)),
      maxPower: parseFloat(this.maxPowerRecorded.toFixed(1)),
    };

    // 1. Save history FIRST — always, even if file write fails
    try {
      const history = await this.getHistory();
      history.unshift(record);
      await AsyncStorage.setItem('vesc_session_history', JSON.stringify(history));
      console.log('[LOGGER] Session record saved to history:', sessionId);
    } catch (e) {
      console.error('[LOGGER] Failed to save session history:', e);
    }

    // 2. Write CSV file to internal storage (guaranteed writable)
    if (this.currentLogs.length > 0) {
      try {
        const logsDir = await this.getLogsDir();
        const fileUri = `${logsDir}${filename}`;
        const csvContent = this.compileToCSV();

        await FileSystem.writeAsStringAsync(fileUri, csvContent);
        const fileInfo = await FileSystem.getInfoAsync(fileUri);
        if (fileInfo.exists) {
          console.log(`[LOGGER] CSV written: ${fileUri} (${fileInfo.size} bytes)`);
        } else {
          console.error(`[LOGGER] CSV write verification failed: ${fileUri}`);
        }
      } catch (e) {
        console.error('[LOGGER] Error writing session CSV:', e);
      }
    } else {
      console.log('[LOGGER] No data logged, skipping CSV write.');
    }

    this.currentLogs = [];
    return sessionId;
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
      'Power (W)',
      'Amp Hours (Ah)',
      'Amp Hours Charged (Ah)',
      'Watt Hours (Wh)',
      'Watt Hours Charged (Wh)',
      'Tachometer',
      'Tachometer Abs',
      'Id Current (A)',
      'Iq Current (A)',
      'Vd Voltage (V)',
      'Vq Voltage (V)',
      'PID Position',
      'Controller ID',
      'MOSFET 1 Temp (C)',
      'MOSFET 2 Temp (C)',
      'MOSFET 3 Temp (C)',
      'G-Force'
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
        row.powerW,
        row.ampHours,
        row.ampHoursCharged,
        row.wattHours,
        row.wattHoursCharged,
        row.tachometer,
        row.tachometerAbs,
        row.idCurrent,
        row.iqCurrent,
        row.vdVoltage,
        row.vqVoltage,
        row.pidPos,
        row.controllerId,
        row.tempMos1,
        row.tempMos2,
        row.tempMos3,
        row.gForce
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
   * Share/Export a specific session using OS sharing sheet.
   * On Android also tries to copy to Downloads for user convenience.
   */
  public async exportCSV(record: SessionRecord): Promise<void> {
    const logsDir = await this.getLogsDir();
    const fileUri = `${logsDir}${record.filename}`;
    try {
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (!fileInfo.exists) {
        alert('Session CSV file not found. The file may have been deleted.');
        return;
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
      const logsDir = await this.getLogsDir();
      const fileUri = `${logsDir}${record.filename}`;
      
      try {
        await FileSystem.deleteAsync(fileUri, { idempotent: true });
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
