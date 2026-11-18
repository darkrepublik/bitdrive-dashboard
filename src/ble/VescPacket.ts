// VescPacket.ts
// VESC BLE Protocol Encoder/Decoder with CRC16-CCITT and telemetry parser.

export const COMM_PACKET_ID = {
  COMM_FW_VERSION: 0,
  COMM_JUMP_TO_BOOTLOADER: 1,
  COMM_ERASE_NEW_APP: 2,
  COMM_WRITE_NEW_APP_DATA: 3,
  COMM_GET_VALUES: 4,
  COMM_SET_DUTY: 5,
  COMM_SET_CURRENT: 6,
  COMM_SET_CURRENT_BRAKE: 7,
  COMM_SET_RPM: 8,
  COMM_SET_POS: 9,
  COMM_SET_HANDBRAKE: 10,
  COMM_SET_DETECT: 11,
  COMM_SET_SERVO_POS: 12,
  COMM_SET_MCCONF: 13,
  COMM_GET_MCCONF: 14,
  COMM_GET_MCCONF_DEFAULT: 15,
  COMM_SET_APPCONF: 16,
  COMM_GET_APPCONF: 17,
  COMM_GET_APPCONF_DEFAULT: 18,
  COMM_SAMPLE_PRINT: 19,
  COMM_TERMINAL_CMD: 20,
  COMM_PRINT: 21,
  COMM_ROTOR_POSITION: 22,
  COMM_EXPERIMENT_SAMPLE: 23,
  COMM_DETECT_MOTOR_PARAM: 24,
  COMM_DETECT_MOTOR_R_L: 25,
  COMM_ALIVE: 29,
  COMM_FORWARD_CAN: 33,
  COMM_SET_MCCONF_TEMP: 48,
  COMM_SET_MCCONF_TEMP_SETUP: 49,
  COMM_PING_CAN: 62,
  COMM_GET_MCCONF_TEMP: 91,
} as const;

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

export interface VescMcConfig {
  signature: number;
  current_max: number; // Motor current max limit in Amps
  current_min: number; // Motor current min/braking limit in Amps (negative)
  in_current_max: number; // Battery current max limit in Amps
  in_current_min: number; // Battery current min/regen limit in Amps (negative)
  rawBuffer: Uint8Array;
}

export interface VescAppConfig {
  signature: number;
  /** CAN ID of the controller itself (what VESC Tool shows), byte 4 of the APPCONF. */
  controller_id?: number;
  app_to_use: number;
  tc_enabled: boolean;
  tc_max_diff: number;
  rawBuffer: Uint8Array;
}

export interface VescMcConfTemp {
  current_min_scale: number;
  current_max_scale: number;
  min_erpm: number;
  max_erpm: number;
  min_duty: number;
  max_duty: number;
  watt_min: number;
  watt_max: number;
  in_current_min: number;
  in_current_max: number;
}

/**
 * Reads a 32-bit floating point number (VESC float32_auto big-endian).
 */
export function readFloat32Auto(buffer: Uint8Array, offset: number): number {
  if (offset + 4 > buffer.length) return 0;
  const view = new DataView(buffer.buffer, buffer.byteOffset + offset, 4);
  return view.getFloat32(0, false);
}

/**
 * Writes a 32-bit floating point number (VESC float32_auto big-endian).
 */
export function writeFloat32Auto(buffer: Uint8Array, offset: number, value: number): void {
  if (offset + 4 > buffer.length) return;
  const view = new DataView(buffer.buffer, buffer.byteOffset + offset, 4);
  view.setFloat32(0, value, false);
}

/**
 * Reads a 16-bit signed integer and divides by scale.
 */
export function readFloat16(buffer: Uint8Array, offset: number, scale: number): number {
  if (offset + 2 > buffer.length) return 0;
  const view = new DataView(buffer.buffer, buffer.byteOffset + offset, 2);
  return view.getInt16(0, false) / scale;
}

/**
 * Writes a 16-bit signed integer multiplied by scale.
 */
export function writeFloat16(
  buffer: Uint8Array,
  offset: number,
  value: number,
  scale: number,
): void {
  if (offset + 2 > buffer.length) return;
  const view = new DataView(buffer.buffer, buffer.byteOffset + offset, 2);
  view.setInt16(0, Math.round(value * scale), false);
}

/**
 * Reads an unsigned 32-bit integer big-endian.
 */
export function readUint32(buffer: Uint8Array, offset: number): number {
  if (offset + 4 > buffer.length) return 0;
  const view = new DataView(buffer.buffer, buffer.byteOffset + offset, 4);
  return view.getUint32(0, false);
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

/**
 * Builds a packet to request motor configuration (COMM_GET_MCCONF = 14).
 */
export function buildGetMcConf(): Uint8Array {
  return encode(COMM_PACKET_ID.COMM_GET_MCCONF);
}

/**
 * Builds a packet to write motor configuration (COMM_SET_MCCONF = 13).
 */
export function buildSetMcConf(mcconfBuffer: Uint8Array): Uint8Array {
  return encode(COMM_PACKET_ID.COMM_SET_MCCONF, mcconfBuffer);
}

/**
 * Builds a packet to request app configuration (COMM_GET_APPCONF = 17).
 */
export function buildGetAppConf(): Uint8Array {
  return encode(COMM_PACKET_ID.COMM_GET_APPCONF);
}

/**
 * Builds a packet to write app configuration (COMM_SET_APPCONF = 16).
 */
export function buildSetAppConf(appconfBuffer: Uint8Array): Uint8Array {
  return encode(COMM_PACKET_ID.COMM_SET_APPCONF, appconfBuffer);
}

/**
 * Builds a packet to request temporary motor configuration (COMM_GET_MCCONF_TEMP = 91).
 */
export function buildGetMcConfTemp(): Uint8Array {
  return encode(COMM_PACKET_ID.COMM_GET_MCCONF_TEMP);
}

/**
 * Builds a packet to set temporary motor configuration limits (COMM_SET_MCCONF_TEMP = 48).
 * This dynamically applies current limits, ERPM limits, watt limits, etc. across CAN or locally.
 */
export function buildSetMcConfTemp(options: {
  store?: boolean;
  forwardCan?: boolean;
  ack?: boolean;
  divideByControllers?: boolean;
  currentMinScale?: number;
  currentMaxScale?: number;
  minErpm?: number;
  maxErpm?: number;
  minDuty?: number;
  maxDuty?: number;
  wattMin?: number;
  wattMax?: number;
  inCurrentMin?: number;
  inCurrentMax?: number;
}): Uint8Array {
  const store = options.store ? 1 : 0;
  const forwardCan = options.forwardCan ? 1 : 0;
  const ack = options.ack ? 1 : 0;
  const divideByControllers = options.divideByControllers ? 1 : 0;

  const currentMinScale = options.currentMinScale ?? 1.0;
  const currentMaxScale = options.currentMaxScale ?? 1.0;
  const minErpm = options.minErpm ?? -250000;
  const maxErpm = options.maxErpm ?? 250000;
  const minDuty = options.minDuty ?? -0.98;
  const maxDuty = options.maxDuty ?? 0.98;
  const wattMin = options.wattMin ?? -1500000;
  const wattMax = options.wattMax ?? 1500000;

  const hasInCurrent = options.inCurrentMin !== undefined || options.inCurrentMax !== undefined;
  const payloadLen = 4 + 8 * 4 + (hasInCurrent ? 8 : 0);
  const data = new Uint8Array(payloadLen);

  data[0] = store;
  data[1] = forwardCan;
  data[2] = ack;
  data[3] = divideByControllers;

  writeFloat32Auto(data, 4, currentMinScale);
  writeFloat32Auto(data, 8, currentMaxScale);
  writeFloat32Auto(data, 12, minErpm);
  writeFloat32Auto(data, 16, maxErpm);
  writeFloat32Auto(data, 20, minDuty);
  writeFloat32Auto(data, 24, maxDuty);
  writeFloat32Auto(data, 28, wattMin);
  writeFloat32Auto(data, 32, wattMax);

  if (hasInCurrent) {
    writeFloat32Auto(data, 36, options.inCurrentMin ?? -60.0);
    writeFloat32Auto(data, 40, options.inCurrentMax ?? 60.0);
  }

  return encode(COMM_PACKET_ID.COMM_SET_MCCONF_TEMP, data);
}

/**
 * Parses VESC Motor Configuration (COMM_GET_MCCONF = 14 response).
 * Extracts motor current limits and battery current limits.
 */
export function parseMcConf(payload: Uint8Array): VescMcConfig {
  const signature = readUint32(payload, 0);
  const current_max = readFloat32Auto(payload, 8);
  const current_min = readFloat32Auto(payload, 12);
  const in_current_max = readFloat32Auto(payload, 16);
  const in_current_min = readFloat32Auto(payload, 20);

  return {
    signature,
    current_max,
    current_min,
    in_current_max,
    in_current_min,
    rawBuffer: new Uint8Array(payload),
  };
}

/**
 * Returns a new mcconf buffer with updated current values, keeping the exact signature
 * and all other parameters intact.
 */
export function updateMcConfCurrents(
  rawBuffer: Uint8Array,
  currents: {
    current_max?: number;
    current_min?: number;
    in_current_max?: number;
    in_current_min?: number;
  },
): Uint8Array {
  const updated = new Uint8Array(rawBuffer);
  if (currents.current_max !== undefined) {
    writeFloat32Auto(updated, 8, currents.current_max);
  }
  if (currents.current_min !== undefined) {
    writeFloat32Auto(updated, 12, currents.current_min);
  }
  if (currents.in_current_max !== undefined) {
    writeFloat32Auto(updated, 16, currents.in_current_max);
  }
  if (currents.in_current_min !== undefined) {
    writeFloat32Auto(updated, 20, currents.in_current_min);
  }
  return updated;
}

/**
 * Parses VESC App Configuration (COMM_GET_APPCONF = 17 response).
 * Reads traction control status across PPM, ADC, and Chuk controllers.
 */
export function parseAppConf(payload: Uint8Array): VescAppConfig {
  const signature = readUint32(payload, 0);
  const layout = getAppConfTcLayout(payload) ?? DEFAULT_APPCONF_TC_LAYOUT;
  const app_to_use = payload.length > 33 ? payload[33] : 0;

  const tc_enabled = layout.sections.some(
    (section) => payload.length > section.tc && payload[section.tc] !== 0,
  );

  const first = layout.sections[0];
  const tc_max_diff =
    payload.length > first.maxDiff + 3 ? readFloat32Auto(payload, first.maxDiff) : 3000;

  return {
    signature,
    controller_id: payload.length > 4 ? payload[4] : undefined,
    app_to_use,
    tc_enabled,
    tc_max_diff,
    rawBuffer: new Uint8Array(payload),
  };
}

/** Offsets of one input app's traction control fields inside the APPCONF payload. */
interface AppConfTcSection {
  multiEsc: number; // bool
  tc: number; // bool
  maxDiff: number; // float32_auto (4 bytes)
}

interface AppConfTcLayout {
  sections: readonly AppConfTcSection[]; // PPM, ADC, Chuk
}

const section = (multiEsc: number): AppConfTcSection => ({
  multiEsc,
  tc: multiEsc + 1,
  maxDiff: multiEsc + 2,
});

/**
 * APPCONF layouts by firmware signature (first 4 bytes of the payload). The offsets are
 * computed from `confgenerator_serialize_appconf` in the VESC firmware sources
 * (vedderb/bldc: 5.00-5.03, 6.00-6.06, 7.00 and the 7.x development branch). Each layout change bumps APPCONF_SIGNATURE,
 * so an unknown signature means the offsets cannot be trusted and nothing is written.
 */
const APPCONF_TC_LAYOUTS: Record<number, AppConfTcLayout> = {
  2460147246: { sections: [section(63), section(129), section(167)] }, // 5.00 / 5.01
  3264926020: { sections: [section(64), section(130), section(168)] }, // 5.02
  3733512279: { sections: [section(70), section(134), section(172)] }, // 5.03
  486554156: { sections: [section(74), section(131), section(169)] }, // 6.00 / 6.02
  2099347128: { sections: [section(74), section(131), section(169)] }, // 6.05 / 6.06
  2384027283: { sections: [section(74), section(131), section(169)] }, // 7.00 (Spintend Ubox)
  2802465283: { sections: [section(74), section(131), section(175)] }, // 7.x development (master)
};

/** Used only to read the tc flag when the signature is unknown (never to write). */
const DEFAULT_APPCONF_TC_LAYOUT = APPCONF_TC_LAYOUTS[2099347128];

const APPCONF_TC_MAX_DIFF_LIMIT = 100000;

function getAppConfTcLayout(rawBuffer: Uint8Array): AppConfTcLayout | null {
  if (rawBuffer.length < 4) return null;
  return APPCONF_TC_LAYOUTS[readUint32(rawBuffer, 0)] ?? null;
}

/**
 * Checks that an APPCONF buffer has a known firmware layout and that the fields we are
 * going to patch look right. A COMM_SET_APPCONF write is persisted to flash, so patching
 * the wrong bytes would corrupt the controller configuration.
 */
export function validateAppConfTcLayout(
  rawBuffer: Uint8Array,
): { ok: true } | { ok: false; reason: string } {
  if (rawBuffer.length < 4) {
    return { ok: false, reason: `APPCONF too short (${rawBuffer.length} bytes)` };
  }
  const layout = getAppConfTcLayout(rawBuffer);
  if (!layout) {
    return {
      ok: false,
      reason: `Unsupported APPCONF signature ${readUint32(rawBuffer, 0)} (firmware layout unknown)`,
    };
  }
  const last = layout.sections[layout.sections.length - 1];
  if (rawBuffer.length < last.maxDiff + 4) {
    return { ok: false, reason: `APPCONF too short (${rawBuffer.length} bytes)` };
  }
  for (const sec of layout.sections) {
    if (rawBuffer[sec.multiEsc] > 1 || rawBuffer[sec.tc] > 1) {
      return { ok: false, reason: `Unexpected APPCONF layout at byte ${sec.multiEsc}` };
    }
    const maxDiff = readFloat32Auto(rawBuffer, sec.maxDiff);
    if (!Number.isFinite(maxDiff) || maxDiff < 0 || maxDiff > APPCONF_TC_MAX_DIFF_LIMIT) {
      return { ok: false, reason: `Unexpected tc_max_diff at byte ${sec.maxDiff}` };
    }
  }
  return { ok: true };
}

/**
 * Returns a new appconf buffer with the traction control flag (`tc`) updated in the
 * PPM, ADC, and Chuk sections so it works regardless of the active input app.
 * Only the `tc` bytes of the buffer's firmware layout are modified: `multi_esc` and every
 * other field are left untouched. Call `validateAppConfTcLayout` first.
 */
export function updateAppConfTractionControl(
  rawBuffer: Uint8Array,
  tcEnabled: boolean,
): Uint8Array {
  const updated = new Uint8Array(rawBuffer);
  const tcVal = tcEnabled ? 1 : 0;
  const layout = getAppConfTcLayout(rawBuffer) ?? DEFAULT_APPCONF_TC_LAYOUT;

  for (const sec of layout.sections) {
    if (updated.length > sec.tc) {
      updated[sec.tc] = tcVal;
    }
  }

  return updated;
}

/**
 * Compares an APPCONF read back from the controller with the one read before the write.
 * The write is considered good only if the `tc` bytes hold the requested value and
 * every other byte is identical to the original.
 */
export function verifyAppConfTcWrite(
  original: Uint8Array,
  readBack: Uint8Array,
  tcEnabled: boolean,
): { ok: true } | { ok: false; reason: string } {
  if (readBack.length !== original.length) {
    return {
      ok: false,
      reason: `APPCONF length changed (${original.length} -> ${readBack.length})`,
    };
  }
  const layout = getAppConfTcLayout(original);
  if (!layout) {
    return { ok: false, reason: 'Unsupported APPCONF signature' };
  }
  const tcVal = tcEnabled ? 1 : 0;
  const tcOffsets = new Set<number>(layout.sections.map((sec) => sec.tc));
  for (let i = 0; i < original.length; i++) {
    const expected = tcOffsets.has(i) ? tcVal : original[i];
    if (readBack[i] !== expected) {
      return { ok: false, reason: `APPCONF byte ${i} differs after write` };
    }
  }
  return { ok: true };
}

/**
 * Parses COMM_GET_MCCONF_TEMP (cmd 91) response payload.
 */
export function parseMcConfTemp(payload: Uint8Array): VescMcConfTemp {
  return {
    current_min_scale: readFloat32Auto(payload, 0),
    current_max_scale: readFloat32Auto(payload, 4),
    min_erpm: readFloat32Auto(payload, 8),
    max_erpm: readFloat32Auto(payload, 12),
    min_duty: readFloat32Auto(payload, 16),
    max_duty: readFloat32Auto(payload, 20),
    watt_min: readFloat32Auto(payload, 24),
    watt_max: readFloat32Auto(payload, 28),
    in_current_min: readFloat32Auto(payload, 32),
    in_current_max: readFloat32Auto(payload, 36),
  };
}
