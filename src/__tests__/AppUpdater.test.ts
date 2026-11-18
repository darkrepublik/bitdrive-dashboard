// AppUpdater.test.ts
import { compareVersions } from '../utils/AppUpdater';

describe('AppUpdater Version Comparison', () => {
  it('correctly compares semantic versions', () => {
    expect(compareVersions('1.0.27', '1.0.26')).toBeGreaterThan(0);
    expect(compareVersions('1.0.26', '1.0.27')).toBeLessThan(0);
    expect(compareVersions('1.0.27', '1.0.27')).toBe(0);
    expect(compareVersions('v1.0.27', '1.0.26')).toBeGreaterThan(0);
    expect(compareVersions('1.1.0', '1.0.27')).toBeGreaterThan(0);
    expect(compareVersions('2.0.0', '1.9.9')).toBeGreaterThan(0);
  });
});

describe('downloadAndInstallApk', () => {
  const mockInstallApk = jest.fn();
  const mockOpenURL = jest.fn().mockResolvedValue(undefined);

  const loadUpdater = () => {
    jest.resetModules();
    jest.doMock('react-native', () => ({
      Platform: { OS: 'android' },
      Linking: { openURL: mockOpenURL },
      NativeModules: {},
    }));
    jest.doMock('../native/BitDriveNative', () => ({
      __esModule: true,
      default: { installApk: mockInstallApk },
    }));
    jest.doMock('expo-file-system/legacy', () => ({
      cacheDirectory: 'file:///cache/',
      getInfoAsync: jest.fn().mockResolvedValue({ exists: false }),
      deleteAsync: jest.fn().mockResolvedValue(undefined),
      createDownloadResumable: jest.fn(() => ({
        downloadAsync: jest.fn().mockResolvedValue({ uri: 'file:///cache/BitDrive-Update.apk' }),
      })),
    }));
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('../utils/AppUpdater') as typeof import('../utils/AppUpdater');
  };

  beforeEach(() => {
    mockInstallApk.mockReset();
    mockOpenURL.mockClear();
  });

  it('reports success when the native installer launches', async () => {
    mockInstallApk.mockResolvedValue('INSTALL_LAUNCHED');
    const { downloadAndInstallApk } = loadUpdater();

    const res = await downloadAndInstallApk('https://example.com/app.apk');

    expect(res.success).toBe(true);
    expect(res.status).toBe('INSTALL_LAUNCHED');
    expect(mockOpenURL).not.toHaveBeenCalled();
  });

  it('falls back to the browser when the native module is only the no-op stub', async () => {
    mockInstallApk.mockResolvedValue('NOOP');
    const { downloadAndInstallApk } = loadUpdater();

    const res = await downloadAndInstallApk('https://example.com/app.apk');

    expect(res.success).toBe(false);
    expect(res.status).toBe('NOOP');
    expect(res.localUri).toBe('file:///cache/BitDrive-Update.apk');
    expect(mockOpenURL).toHaveBeenCalledWith('https://example.com/app.apk');
  });
});
