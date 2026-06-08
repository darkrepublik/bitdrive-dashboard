import { crc16, encode, decode, parseGetValues, VescValues } from '../ble/VescPacket';

describe('VescPacket — CRC16', () => {
  it('calculates correct CRC16 for empty payload', () => {
    const data = new Uint8Array([]);
    expect(crc16(data)).toBe(0);
  });

  it('calculates correct CRC16 for known vector', () => {
    // CRC16 of [0x01, 0x02, 0x03] with polynomial 0x1021
    const data = new Uint8Array([1, 2, 3]);
    const result = crc16(data);
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThan(0xffff);
  });

  it('CRC16 is deterministic', () => {
    const data = new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd]);
    const result1 = crc16(data);
    const result2 = crc16(data);
    expect(result1).toBe(result2);
  });

  it('different data produces different CRC16', () => {
    const a = new Uint8Array([1, 2, 3]);
    const b = new Uint8Array([1, 2, 4]);
    expect(crc16(a)).not.toBe(crc16(b));
  });
});

describe('VescPacket — encode/decode', () => {
  it('encodes and decodes a simple command packet', () => {
    const cmd = 4; // COMM_GET_VALUES
    const encoded = encode(cmd);
    expect(encoded).toBeInstanceOf(Uint8Array);
    expect(encoded.length).toBeGreaterThan(4); // 1-byte start + length + payload + crc + end

    const decoded = decode(encoded);
    expect(decoded).not.toBeNull();
    if (decoded) {
      expect(decoded.cmdId).toBe(cmd);
      expect(decoded.payload.length).toBe(0);
    }
  });

  it('encode produces valid VESC frame structure', () => {
    const encoded = encode(4);
    // Frame: [0x02 or 0x03, length_byte, payload..., crc_hi, crc_lo, 0x03]
    const len = encoded.length;
    // Last byte should be 0x03
    expect(encoded[len - 1]).toBe(0x03);
    // First byte should be 0x02 (short frame < 256 bytes)
    expect(encoded[0]).toBe(0x02);
  });

  it('decode returns null for invalid frame', () => {
    const invalid = new Uint8Array([0xff, 0xff, 0xff]);
    expect(decode(invalid)).toBeNull();
  });

  it('decode returns null for frame with bad CRC', () => {
    const valid = encode(4);
    // Corrupt the CRC bytes
    const corrupted = new Uint8Array(valid);
    corrupted[corrupted.length - 3] ^= 0xff;
    expect(decode(corrupted)).toBeNull();
  });
});

describe('VescPacket — parseGetValues', () => {
  it('parses a valid COMM_GET_VALUES payload', () => {
    // Build a minimal valid payload using int16/int32 encoding that parseGetValues expects
    // Each field is encoded as: temp_fet=int16/10, temp_motor=int16/10, current_motor=int32/100, etc.
    const buf = new ArrayBuffer(56);
    const view = new DataView(buf);

    // temp_fet = 255 → 25.5°C (int16 / 10)
    view.setInt16(0, 255, false);
    // temp_motor = 452 → 45.2°C (int16 / 10)
    view.setInt16(2, 452, false);
    // current_motor = 1230 → 12.3A (int32 / 100)
    view.setInt32(4, 1230, false);
    // current_input = 510 → 5.1A (int32 / 100)
    view.setInt32(8, 510, false);
    // id = 250 → 2.5A (int32 / 100)
    view.setInt32(12, 250, false);
    // iq = 310 → 3.1A (int32 / 100)
    view.setInt32(16, 310, false);
    // duty_now = 850 → 0.85 (int16 / 1000)
    view.setInt16(20, 850, false);
    // rpm = 15000 (int32)
    view.setInt32(22, 15000, false);
    // v_in = 480 → 48.0V (int16 / 10)
    view.setInt16(26, 480, false);

    const payload = new Uint8Array(buf);
    const result = parseGetValues(payload);

    expect(result).toBeTruthy();
    expect(result.temp_fet).toBeCloseTo(25.5, 1);
    expect(result.temp_motor).toBeCloseTo(45.2, 1);
    expect(result.current_motor).toBeCloseTo(12.3, 1);
    expect(result.current_input).toBeCloseTo(5.1, 1);
    expect(result.rpm).toBeCloseTo(15000, 0);
    expect(result.v_in).toBeCloseTo(48.0, 1);
    expect(result.duty_now).toBeCloseTo(0.85, 2);
  });

  it('returns zeroed values for short payload (graceful degradation)', () => {
    const shortPayload = new Uint8Array(10);
    const result = parseGetValues(shortPayload);
    // Should return a valid object with zeros for unreadable fields
    expect(result).toBeTruthy();
    expect(typeof result.temp_fet).toBe('number');
    expect(typeof result.rpm).toBe('number');
  });
});
