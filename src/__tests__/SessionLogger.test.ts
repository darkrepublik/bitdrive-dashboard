import { SessionLogger } from '../utils/SessionLogger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useVescStore } from '../store/useVescStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///mock-documents/',
  cacheDirectory: 'file:///mock-cache/',
  getInfoAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

describe('SessionLogger', () => {
  let logger: SessionLogger;
  let mockStorage: Record<string, string>;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    mockStorage = {};
    (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
      Promise.resolve(mockStorage[key] || null),
    );
    (AsyncStorage.setItem as jest.Mock).mockImplementation((key: string, val: string) => {
      mockStorage[key] = val;
      return Promise.resolve();
    });
    (AsyncStorage.removeItem as jest.Mock).mockImplementation((key: string) => {
      delete mockStorage[key];
      return Promise.resolve();
    });

    (FileSystem.getInfoAsync as jest.Mock).mockImplementation(async (uri: string) => {
      if (uri.endsWith('/')) {
        // Directory
        return { exists: true, isDirectory: true };
      }
      return { exists: true, isDirectory: false };
    });
    (FileSystem.makeDirectoryAsync as jest.Mock).mockResolvedValue(undefined);
    (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);
    (FileSystem.deleteAsync as jest.Mock).mockResolvedValue(undefined);

    logger = new SessionLogger();
  });

  afterEach(async () => {
    if (logger.isRecording()) {
      await logger.stopRecording();
    }
    jest.useRealTimers();
  });

  test('starts recording and writes initial CSV file with headers immediately', async () => {
    logger.startRecording();
    expect(logger.isRecording()).toBe(true);

    // Allow microtasks to complete for the async initial CSV write
    await Promise.resolve();
    await Promise.resolve();

    // Initial CSV should be written immediately
    expect(FileSystem.writeAsStringAsync).toHaveBeenCalled();
    const [writtenPath, writtenContent] = (FileSystem.writeAsStringAsync as jest.Mock).mock
      .calls[0];
    expect(writtenPath).toContain('bitdrive-logs/session_');
    expect(writtenContent).toContain('Timestamp (ms),Speed (km/h)');

    // Initial history entry should be saved to AsyncStorage
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'vesc_session_history',
      expect.stringContaining('"duration":0'),
    );
  });

  test('records telemetry rows and flushes to CSV on checkpoint and stop', async () => {
    useVescStore.setState({
      activeEscId: 0,
      values: {
        0: {
          temp_fet: 45.2,
          temp_motor: 50.1,
          current_motor: 12.5,
          current_input: 5.0,
          id: 0,
          iq: 12.5,
          duty_now: 0.35,
          rpm: 5000,
          v_in: 48.2,
          amp_hours: 1.2,
          amp_hours_charged: 0.1,
          watt_hours: 57.8,
          watt_hours_charged: 4.8,
          tachometer: 1000,
          tachometer_abs: 1000,
          fault_code: 0,
          pid_pos_now: 0,
          controller_id: 0,
          temp_mos1: 44.0,
          temp_mos2: 44.5,
          temp_mos3: 45.0,
          vd: 0,
          vq: 15.0,
        },
      },
      sessionDistance: 1.25,
      gForce: 0.15,
    });

    logger.startRecording();

    // Advance timer by 500ms to capture 1 sample
    jest.advanceTimersByTime(550);

    const sessionId = await logger.stopRecording();
    expect(sessionId).toBeTruthy();
    expect(logger.isRecording()).toBe(false);

    // The final CSV should have the sample data
    const lastWriteCall = (FileSystem.writeAsStringAsync as jest.Mock).mock.calls.pop();
    expect(lastWriteCall[1]).toContain('48.2'); // voltage
    expect(lastWriteCall[1]).toContain('12.5'); // current
  });

  test('getHistory returns parsed array or empty array on corrupted data', async () => {
    mockStorage['vesc_session_history'] = JSON.stringify([
      { id: '1', filename: '1.csv', date: 'now', duration: 10, distance: 0.5, maxPower: 100 },
    ]);

    const history = await logger.getHistory();
    expect(history.length).toBe(1);
    expect(history[0].id).toBe('1');

    // Corrupted non-array JSON
    mockStorage['vesc_session_history'] = '{"not":"an array"}';
    const corruptedHistory = await logger.getHistory();
    expect(corruptedHistory).toEqual([]);
  });

  test('deleteSession removes record from history even if file deletion fails', async () => {
    mockStorage['vesc_session_history'] = JSON.stringify([
      {
        id: 'session_1',
        filename: 'session_1.csv',
        date: 'now',
        duration: 10,
        distance: 0.5,
        maxPower: 100,
      },
    ]);

    (FileSystem.deleteAsync as jest.Mock).mockRejectedValueOnce(new Error('File not found'));

    await logger.deleteSession('session_1');

    expect(AsyncStorage.setItem).toHaveBeenCalledWith('vesc_session_history', '[]');
  });

  test('exportCSV recreates missing CSV file before sharing', async () => {
    // Custom getInfoAsync: directory exists, but the session CSV file does not exist initially
    (FileSystem.getInfoAsync as jest.Mock).mockImplementation(async (uri: string) => {
      if (uri.endsWith('/')) {
        return { exists: true, isDirectory: true };
      }
      if (uri.includes('session_lost.csv')) {
        // If writeAsStringAsync was called, it now exists
        const written = (FileSystem.writeAsStringAsync as jest.Mock).mock.calls.some(
          (call) => call[0] === uri,
        );
        return { exists: written, isDirectory: false };
      }
      return { exists: true, isDirectory: false };
    });

    const record = {
      id: 'session_lost',
      filename: 'session_lost.csv',
      date: 'now',
      duration: 5,
      distance: 0.1,
      maxPower: 50,
    };

    await logger.exportCSV(record);

    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      expect.stringContaining('session_lost.csv'),
      expect.stringContaining('Timestamp (ms)'),
    );
    expect(Sharing.shareAsync).toHaveBeenCalled();
  });

  test('subscribe notifies listeners of recording state transitions', () => {
    const listener = jest.fn();
    const unsubscribe = logger.subscribe(listener);

    logger.startRecording();
    expect(listener).toHaveBeenCalledWith(true);

    logger.stopRecording();
    expect(listener).toHaveBeenCalledWith(false);

    unsubscribe();
    logger.startRecording();
    expect(listener).toHaveBeenCalledTimes(2); // no 3rd call
  });
});

describe('SessionLogger Auto-Recording Integration', () => {
  test('auto_record_logs starts recording on connect and stops on disconnect', async () => {
    // Import singleton instance with store subscription active
    const singleton = require('../utils/SessionLogger').default;

    // Enable auto-record in settings
    useVescStore.setState({
      connectionState: 'disconnected',
      settings: {
        ...useVescStore.getState().settings,
        auto_record_logs: true,
      },
    });

    expect(singleton.isRecording()).toBe(false);

    // Transition to connected
    useVescStore.setState({ connectionState: 'connected' });
    expect(singleton.isRecording()).toBe(true);

    // Transition to disconnected
    useVescStore.setState({ connectionState: 'disconnected' });
    expect(singleton.isRecording()).toBe(false);
  });
});
