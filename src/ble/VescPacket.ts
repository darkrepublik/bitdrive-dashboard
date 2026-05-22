// VescPacket.ts
// VESC BLE Protocol Encoder/Decoder with CRC16-CCITT and telemetry parser.

export interface VescValues {
  temp_fet: number;
  temp_motor: number;
  current_motor: number;
  current_input: number;
  id: number;
  iq: number;
  duty_now: number;
  rpm: number;
  v_in: number;
  amp_hours: number;
  amp_hours_charged: number;
  watt_hours: number;
  watt_hours_charged: number;
  tachometer: number;
  tachometer_abs: number;
  fault_code: number;
  pid_pos_now: number;
  controller_id: number;
  temp_mos1: number;
  temp_mos2: number;
  temp_mos3: number;
  vd: number;
  vq: number;
}

/**
 * Calculates the standard CRC16-CCITT checksum for the VESC protocol.
 * Generator polynomial: 0x1021, Initial value: 0x0000.
 */
export function crc16(data: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < data.length; i++) {
    let x = (crc >> 8) ^ data[i];
    x ^= x >> 4;
    crc = ((crc << 8) ^ (x << 12) ^ (x << 5) ^ x) & 0xffff;
  }
  return crc;
}

/**
 * Encodes a command ID and optional payload into a VESC framed packet.
 */
export function encode(cmdId: number, commandData?: Uint8Array): Uint8Array {
  const payloadLen = 1 + (commandData ? commandData.length : 0);
  const payload = new Uint8Array(payloadLen);
  payload[0] = cmdId;
  if (commandData) {
    payload.set(commandData, 1);
  }

  const crcVal = crc16(payload);
  const crcMsb = (crcVal >> 8) & 0xff;
  const crcLsb = crcVal & 0xff;

  const isLong = payloadLen > 255;
  const headerLen = isLong ? 3 : 2;
  const totalLen = headerLen + payloadLen + 3; // header + payload + 2 bytes CRC + 0x03 stop
  const packet = new Uint8Array(totalLen);

  let idx = 0;
  if (!isLong) {
    packet[idx++] = 0x02;
    packet[idx++] = payloadLen;
  } else {
    packet[idx++] = 0x03;
    packet[idx++] = (payloadLen >> 8) & 0xff;
    packet[idx++] = payloadLen & 0xff;
  }

  packet.set(payload, idx);
  idx += payloadLen;
  packet[idx++] = crcMsb;
  packet[idx++] = crcLsb;
  packet[idx++] = 0x03; // Stop byte is 0x03

  return packet;
}

/**
 * Decodes a raw frame buffer. Returns the command ID and command payload (excluding the command ID byte)
 * or null if the frame is incomplete or invalid.
 */
export function decode(raw: Uint8Array): { cmdId: number; payload: Uint8Array } | null {
  if (raw.length < 6) return null;

  let idx = 0;
  const startByte = raw[idx++];
  let payloadLen = 0;

  if (startByte === 0x02) {
    payloadLen = raw[idx++];
  } else if (startByte === 0x03) {
    payloadLen = (raw[idx++] << 8) | raw[idx++];
  } else {
    return null; // Invalid frame start
  }

  const headerLen = startByte === 0x02 ? 2 : 3;
  const totalExpectedLen = headerLen + payloadLen + 3; // header + payload + 2 bytes CRC + 0x03 stop
  if (raw.length < totalExpectedLen) {
    return null; // Incomplete packet
  }

  const payload = raw.slice(headerLen, headerLen + payloadLen);
  const crcStartIdx = headerLen + payloadLen;

  const crcMsb = raw[crcStartIdx];
  const crcLsb = raw[crcStartIdx + 1];
  const stopByte = raw[crcStartIdx + 2];

  if (stopByte !== 0x03) {
    return null; // Invalid packet stop byte
  }

  const calculatedCrc = crc16(payload);
  const expectedCrc = (crcMsb << 8) | crcLsb;
  if (calculatedCrc !== expectedCrc) {
    return null; // Checksum error
  }

  if (payload.length === 0) {
    return null;
  }

  const cmdId = payload[0];
  const commandData = payload.slice(1);

  return { cmdId, payload: commandData };
}

/**
 * Builds a packet to request VESC values (COMM_GET_VALUES = 4).
 */
export function buildGetValues(): Uint8Array {
  return encode(4);
}

/**
 * Builds a keepalive packet (COMM_ALIVE = 29).
 */
export function buildAlive(): Uint8Array {
  return encode(29);
}

/**
 * Builds a ping CAN packet (COMM_PING_CAN = 62).
 */
export function buildPingCan(): Uint8Array {
  return encode(62);
}

/**
 * Wraps a VESC payload into a CAN-forwarding wrapper packet (COMM_FORWARD_CAN = 33).
 */
export function buildForwardCan(canId: number, innerPayload: Uint8Array): Uint8Array {
  const data = new Uint8Array(1 + innerPayload.length);
  data[0] = canId;
  data.set(innerPayload, 1);
  return encode(33, data);
}

/**
 * Parses VESC values from a COMM_GET_VALUES command data payload (excluding the command ID).
 */
export function parseGetValues(payload: Uint8Array): VescValues {
  let offset = 0;

  const readInt16 = () => {
    if (offset + 2 > payload.length) return 0;
    let val = (payload[offset] << 8) | payload[offset + 1];
    if (val & 0x8000) val -= 0x10000;
    offset += 2;
    return val;
  };

  const readInt32 = () => {
    if (offset + 4 > payload.length) return 0;
    let val =
      (payload[offset] << 24) |
      (payload[offset + 1] << 16) |
      (payload[offset + 2] << 8) |
      payload[offset + 3];
    offset += 4;
    return val;
  };

  const readUInt8 = () => {
    if (offset + 1 > payload.length) return 0;
    let val = payload[offset];
    offset += 1;
    return val;
  };

  const temp_fet = readInt16() / 10.0;
  const temp_motor = readInt16() / 10.0;
  const current_motor = readInt32() / 100.0;
  const current_input = readInt32() / 100.0;
  const id = readInt32() / 100.0;
  const iq = readInt32() / 100.0;
  const duty_now = readInt16() / 1000.0;
  const rpm = readInt32();
  const v_in = readInt16() / 10.0;
  const amp_hours = readInt32() / 10000.0;
  const amp_hours_charged = readInt32() / 10000.0;
  const watt_hours = readInt32() / 10000.0;
  const watt_hours_charged = readInt32() / 10000.0;
  const tachometer = readInt32();
  const tachometer_abs = readInt32();
  const fault_code = readUInt8();
  const pid_pos_now = readInt32() / 1000000.0;
  const controller_id = readUInt8();

  // Safety buffer parsing for varying firmware versions
  const temp_mos1 = offset + 2 <= payload.length ? readInt16() / 10.0 : temp_fet;
  const temp_mos2 = offset + 2 <= payload.length ? readInt16() / 10.0 : temp_fet;
  const temp_mos3 = offset + 2 <= payload.length ? readInt16() / 10.0 : temp_fet;
  const vd = offset + 4 <= payload.length ? readInt32() / 100.0 : 0;
  const vq = offset + 4 <= payload.length ? readInt32() / 100.0 : 0;

  return {
    temp_fet,
    temp_motor,
    current_motor,
    current_input,
    id,
    iq,
    duty_now,
    rpm,
    v_in,
    amp_hours,
    amp_hours_charged,
    watt_hours,
    watt_hours_charged,
    tachometer,
    tachometer_abs,
    fault_code,
    pid_pos_now,
    controller_id,
    temp_mos1,
    temp_mos2,
    temp_mos3,
    vd,
    vq,
  };
}
