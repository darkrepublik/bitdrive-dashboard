// SessionLogger.ts
// Handles recording, storing, listing, and exporting VESC riding sessions as CSV.

import { Alert } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVescStore } from '../store/useVescStore';
import { erpmToKmh } from './speedCalculator';
import { VescValues } from '../ble/VescPacket';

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
  escValues: Record<number, VescValues>;
}

export interface SessionRecord {
  id: string;
  filename: string;
  date: string;
  duration: number; // seconds
  distance: number; // km
  maxPower: number; // W
}

const CHECKPOINT_INTERVAL_MS = 15000;

class SessionLogger {
  private recordingIntervalId: NodeJS.Timeout | null = null;
  private checkpointIntervalId: NodeJS.Timeout | null = null;
  private currentLogs: TelemetryRow[] = [];
  private isRecordingSession = false;
  private maxPowerRecorded = 0;
  private sessionStartTime = 0;
  private currentSessionId: string | null = null;
  private currentFilename: string | null = null;
  private polledEscIds: number[] = [0];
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
    this.currentSessionId = `session_${Date.now()}`;
    this.currentFilename = `${this.currentSessionId}.csv`;
    const initialPolledIds = useVescStore.getState().polledEscIds;
    this.polledEscIds = initialPolledIds.length > 0 ? [...initialPolledIds] : [0];
    this.onRecordingStateChange(true);

    // Create an initial history entry immediately so a killed app still leaves a record
    this.upsertHistoryRecord({
      id: this.currentSessionId,
      filename: this.currentFilename,
      date: new Date().toLocaleString(),
      duration: 0,
      distance: 0,
      maxPower: 0,
    }).catch((e) => console.error('[LOGGER] Failed to create initial session record:', e));

    this.checkpointIntervalId = setInterval(() => {
      this.checkpoint().catch((e) => console.error('[LOGGER] Checkpoint failed:', e));
    }, CHECKPOINT_INTERVAL_MS);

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
            storeState.settings.wheel_diameter_mm,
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
        escValues: {},
      };

      this.polledEscIds.forEach((escId) => {
        const escVals = storeState.values[escId];
        if (escVals) {
          row.escValues[escId] = escVals;
        }
      });

      this.currentLogs.push(row);
    }, 500); // 500ms snapshots
  }

  /**
   * Inserts or replaces a session record in the persisted history list.
   */
  private async upsertHistoryRecord(record: SessionRecord): Promise<void> {
    const history = await this.getHistory();
    const index = history.findIndex((r) => r.id === record.id);
    if (index !== -1) {
      history[index] = record;
    } else {
      history.unshift(record);
    }
    await AsyncStorage.setItem('vesc_session_history', JSON.stringify(history));
  }

  /**
   * Persists the current in-progress session: writes the CSV so far and
   * updates its history entry, so a killed app doesn't lose the session.
   */
  private async checkpoint(): Promise<void> {
    if (!this.currentSessionId || !this.currentFilename) return;

    const storeState = useVescStore.getState();
    const duration = (Date.now() - this.sessionStartTime) / 1000.0;

    const record: SessionRecord = {
      id: this.currentSessionId,
      filename: this.currentFilename,
      date: new Date().toLocaleString(),
      duration: Math.round(duration),
      distance: parseFloat(storeState.sessionDistance.toFixed(3)),
      maxPower: parseFloat(this.maxPowerRecorded.toFixed(1)),
    };

    try {
      await this.upsertHistoryRecord(record);
    } catch (e) {
      console.error('[LOGGER] Failed to checkpoint session history:', e);
    }

    if (this.currentLogs.length > 0) {
      try {
        const logsDir = await this.getLogsDir();
        const fileUri = `${logsDir}${this.currentFilename}`;
        await FileSystem.writeAsStringAsync(fileUri, this.compileToCSV());
        console.log(
          `[LOGGER] Checkpoint CSV written: ${fileUri} (${this.currentLogs.length} rows)`,
        );
      } catch (e) {
        console.error('[LOGGER] Error writing checkpoint CSV:', e);
      }
    }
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
    if (this.checkpointIntervalId) {
      clearInterval(this.checkpointIntervalId);
      this.checkpointIntervalId = null;
    }

    const sessionId = this.currentSessionId;
    await this.checkpoint();
    console.log('[LOGGER] Session record saved to history:', sessionId);

    this.currentLogs = [];
    this.currentSessionId = null;
    this.currentFilename = null;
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
      'G-Force',
    ];

    // Append a full set of raw VESC columns per polled ESC (multi-CAN setups)
    const escFieldHeaders: [keyof VescValues, string][] = [
      ['temp_fet', 'Temp FET (C)'],
      ['temp_motor', 'Temp Motor (C)'],
      ['current_motor', 'Motor Current (A)'],
      ['current_input', 'Battery Current (A)'],
      ['id', 'Id Current (A)'],
      ['iq', 'Iq Current (A)'],
      ['duty_now', 'Duty Cycle'],
      ['rpm', 'ERPM'],
      ['v_in', 'Voltage (V)'],
      ['amp_hours', 'Amp Hours (Ah)'],
      ['amp_hours_charged', 'Amp Hours Charged (Ah)'],
      ['watt_hours', 'Watt Hours (Wh)'],
      ['watt_hours_charged', 'Watt Hours Charged (Wh)'],
      ['tachometer', 'Tachometer'],
      ['tachometer_abs', 'Tachometer Abs'],
      ['fault_code', 'Fault Code'],
      ['pid_pos_now', 'PID Position'],
      ['controller_id', 'Controller ID'],
      ['temp_mos1', 'Temp MOS1 (C)'],
      ['temp_mos2', 'Temp MOS2 (C)'],
      ['temp_mos3', 'Temp MOS3 (C)'],
      ['vd', 'Vd Voltage (V)'],
      ['vq', 'Vq Voltage (V)'],
    ];

    this.polledEscIds.forEach((escId) => {
      escFieldHeaders.forEach(([, label]) => {
        headers.push(`ESC${escId} ${label}`);
      });
    });

    const csvRows = [headers.join(',')];

    this.currentLogs.forEach((row) => {
      const line: (number | string)[] = [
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
        row.gForce,
      ];

      this.polledEscIds.forEach((escId) => {
        const escVals = row.escValues[escId];
        escFieldHeaders.forEach(([field]) => {
          line.push(escVals ? escVals[field] : '');
        });
      });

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
        Alert.alert('Error', 'Session CSV file not found. The file may have been deleted.');
        return;
      }

      const available = await isAvailableAsync();
      if (!available) {
        Alert.alert('Error', 'Sharing is not supported on this operating system/device.');
        return;
      }

      await shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: `Export Session ${record.date}`,
        UTI: 'public.comma-separated-values-text',
      });
    } catch (e: any) {
      console.error('[LOGGER] Failed to export CSV:', e);
      Alert.alert('Error', `Export error: ${e.message}`);
    }
  }

  /**
   * Delete a session and its file
   */
  public async deleteSession(sessionId: string): Promise<void> {
    const history = await this.getHistory();
    const index = history.findIndex((r) => r.id === sessionId);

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
