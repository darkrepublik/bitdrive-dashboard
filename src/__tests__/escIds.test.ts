import { getEscLabel, resolvePolledEscIds } from '../utils/escIds';
import { parseAppConf } from '../ble/VescPacket';

describe('resolvePolledEscIds', () => {
  it('uses the CAN scan result as the source of truth and drops stale IDs', () => {
    expect(resolvePolledEscIds([11], [0, 1, 48])).toEqual([0, 11]);
  });

  it('keeps only the master when the bus answered with no other ESC', () => {
    expect(resolvePolledEscIds([], [0, 1, 48])).toEqual([0]);
  });

  it('keeps the saved IDs when the scan got no answer (timeout/error)', () => {
    expect(resolvePolledEscIds(null, [0, 11])).toEqual([0, 11]);
    expect(resolvePolledEscIds(null, [])).toEqual([0]);
  });

  it('ignores invalid CAN IDs and duplicates, and sorts the result', () => {
    expect(resolvePolledEscIds([12, 0, 255, 11, 12, 300], [])).toEqual([0, 11, 12]);
  });
});

describe('getEscLabel', () => {
  it('shows the real CAN ID of the connected controller', () => {
    expect(getEscLabel(0, 10)).toBe('ESC 10 (MASTER)');
  });

  it('does not invent an ID while the controller ID is unknown', () => {
    expect(getEscLabel(0, null)).toBe('MASTER');
  });

  it('labels CAN slaves with their own ID', () => {
    expect(getEscLabel(11, 10)).toBe('ESC 11 (SLAVE)');
    expect(getEscLabel(11, null)).toBe('ESC 11 (SLAVE)');
  });
});

describe('parseAppConf controller_id', () => {
  it('reads the controller CAN ID right after the signature', () => {
    const buf = new Uint8Array(200);
    buf[4] = 10;
    expect(parseAppConf(buf).controller_id).toBe(10);
  });
});
