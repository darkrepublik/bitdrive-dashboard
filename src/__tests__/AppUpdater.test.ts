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
