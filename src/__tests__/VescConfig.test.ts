import {
  COMM_PACKET_ID,
  encode,
  decode,
  buildForwardCan,
  buildGetMcConf,
  buildSetMcConf,
  buildGetAppConf,
  buildSetAppConf,
  buildGetMcConfTemp,
  buildSetMcConfTemp,
  parseMcConf,
  updateMcConfCurrents,
  parseAppConf,
  updateAppConfTractionControl,
  validateAppConfTcLayout,
  verifyAppConfTcWrite,
  parseMcConfTemp,
  readFloat32Auto,
  writeFloat32Auto,
  readFloat16,
  writeFloat16,
} from '../ble/VescPacket';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(null),
  removeItem: jest.fn().mockResolvedValue(null),
}));

describe('VescConfig & Protocol Extensions', () => {
  describe('Float32 Auto & Float16 helpers', () => {
    it('accurately encodes and decodes float32_auto big-endian numbers', () => {
      const buffer = new Uint8Array(16);
      const testNumbers = [0.0, 55.5, -45.25, 120.0];

      testNumbers.forEach((val, idx) => {
        writeFloat32Auto(buffer, idx * 4, val);
      });

      testNumbers.forEach((val, idx) => {
        const decoded = readFloat32Auto(buffer, idx * 4);
        expect(decoded).toBeCloseTo(val, 2);
      });
    });

    it('accurately encodes and decodes float16 scaled numbers', () => {
      const buffer = new Uint8Array(4);
      writeFloat16(buffer, 0, 3.456, 1000);
      expect(readFloat16(buffer, 0, 1000)).toBeCloseTo(3.456, 3);
    });
  });

  describe('MCCONF (Motor Configuration)', () => {
    it('builds COMM_GET_MCCONF packet', () => {
      const packet = buildGetMcConf();
      const decoded = decode(packet);
      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_GET_MCCONF);
    });

    it('builds COMM_SET_MCCONF packet with payload', () => {
      const dummyBuf = new Uint8Array([0x10, 0x20, 0x30, 0x40]);
      const packet = buildSetMcConf(dummyBuf);
      const decoded = decode(packet);
      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_SET_MCCONF);
      expect(Array.from(decoded!.payload)).toEqual([0x10, 0x20, 0x30, 0x40]);
    });

    it('parses MCCONF payload and extracts motor and battery currents', () => {
      const buffer = new Uint8Array(60);
      // Signature at 0..3
      buffer[0] = 0x3f;
      buffer[1] = 0x86;
      buffer[2] = 0x54;
      buffer[3] = 0x17;

      // write currents
      writeFloat32Auto(buffer, 8, 65.0); // current_max
      writeFloat32Auto(buffer, 12, -55.0); // current_min
      writeFloat32Auto(buffer, 16, 50.0); // in_current_max
      writeFloat32Auto(buffer, 20, -30.0); // in_current_min

      const config = parseMcConf(buffer);
      expect(config.current_max).toBeCloseTo(65.0, 2);
      expect(config.current_min).toBeCloseTo(-55.0, 2);
      expect(config.in_current_max).toBeCloseTo(50.0, 2);
      expect(config.in_current_min).toBeCloseTo(-30.0, 2);
    });

    it('updates MCCONF currents while preserving signature and other data', () => {
      const buffer = new Uint8Array(60);
      buffer[0] = 0xaa;
      buffer[1] = 0xbb;
      buffer[2] = 0xcc;
      buffer[3] = 0xdd;
      buffer[4] = 2; // pwm_mode
      writeFloat32Auto(buffer, 8, 50.0);

      const updated = updateMcConfCurrents(buffer, {
        current_max: 80.0,
        in_current_max: 60.0,
      });

      // Signature preserved
      expect(updated[0]).toBe(0xaa);
      expect(updated[1]).toBe(0xbb);
      expect(updated[4]).toBe(2);

      const config = parseMcConf(updated);
      expect(config.current_max).toBeCloseTo(80.0, 2);
      expect(config.in_current_max).toBeCloseTo(60.0, 2);
    });
  });

  describe('APPCONF (Application Configuration & Traction Control)', () => {
    it('builds COMM_GET_APPCONF packet', () => {
      const packet = buildGetAppConf();
      const decoded = decode(packet);
      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_GET_APPCONF);
    });

    it('builds COMM_SET_APPCONF packet with payload', () => {
      const dummyBuf = new Uint8Array([0x01, 0x02, 0x03]);
      const packet = buildSetAppConf(dummyBuf);
      const decoded = decode(packet);
      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_SET_APPCONF);
      expect(Array.from(decoded!.payload)).toEqual([0x01, 0x02, 0x03]);
    });

    it('parses traction control status from APPCONF', () => {
      const buffer = new Uint8Array(200);
      buffer[75] = 1; // ppm tc enabled
      buffer[132] = 1; // adc tc enabled

      const appConfig = parseAppConf(buffer);
      expect(appConfig.tc_enabled).toBe(true);
    });

    // Layouts computed from the VESC firmware sources (confgenerator.c serialize_appconf).
    const FW_6X = {
      signature: 2099347128, // 6.05 / 6.06
      ppm: { multiEsc: 74, tc: 75, maxDiff: 76 },
      adc: { multiEsc: 131, tc: 132, maxDiff: 133 },
      chuk: { multiEsc: 169, tc: 170, maxDiff: 171 },
    };
    const FW_5_03 = {
      signature: 3733512279,
      ppm: { multiEsc: 70, tc: 71, maxDiff: 72 },
      adc: { multiEsc: 134, tc: 135, maxDiff: 136 },
      chuk: { multiEsc: 172, tc: 173, maxDiff: 174 },
    };
    const FW_7_00 = { ...FW_6X, signature: 2384027283 }; // Spintend / VESC 7.00
    const FW_7_DEV = {
      signature: 2802465283, // vedderb/bldc master (7.x development)
      ppm: { multiEsc: 74, tc: 75, maxDiff: 76 },
      adc: { multiEsc: 131, tc: 132, maxDiff: 133 },
      chuk: { multiEsc: 175, tc: 176, maxDiff: 177 },
    };
    type Fw = typeof FW_6X;

    // Builds an APPCONF-shaped buffer for a firmware layout.
    const makeAppConf = (fw: Fw = FW_6X, tc = 0, multiEsc = 1): Uint8Array => {
      const buf = new Uint8Array(250);
      buf[0] = (fw.signature >>> 24) & 0xff;
      buf[1] = (fw.signature >>> 16) & 0xff;
      buf[2] = (fw.signature >>> 8) & 0xff;
      buf[3] = fw.signature & 0xff;
      for (const section of [fw.ppm, fw.adc, fw.chuk]) {
        buf[section.multiEsc] = multiEsc;
        buf[section.tc] = tc;
        writeFloat32Auto(buf, section.maxDiff, 3000);
      }
      return buf;
    };

    const changedOffsets = (a: Uint8Array, b: Uint8Array): number[] => {
      const changed: number[] = [];
      a.forEach((v, i) => {
        if (b[i] !== v) changed.push(i);
      });
      return changed;
    };

    it.each([
      ['6.x', FW_6X, [75, 132, 170]],
      ['5.03', FW_5_03, [71, 135, 173]],
      ['7.00', FW_7_00, [75, 132, 170]],
      ['7.x development', FW_7_DEV, [75, 132, 176]],
    ])(
      'patches only the tc bytes of the %s layout (PPM, ADC, Chuk) and round-trips',
      (_name, fw, expected) => {
        const original = makeAppConf(fw as Fw, 0, 0);
        const enabled = updateAppConfTractionControl(original, true);

        expect(changedOffsets(original, enabled)).toEqual(expected);
        expect(parseAppConf(enabled).tc_enabled).toBe(true);

        const disabled = updateAppConfTractionControl(enabled, false);
        expect(Array.from(disabled)).toEqual(Array.from(original));
        expect(parseAppConf(disabled).tc_enabled).toBe(false);
      },
    );

    it('reads Chuk traction control from its firmware offset, not from a neighbouring byte', () => {
      const wrongByte = makeAppConf(FW_6X, 0);
      wrongByte[176] = 1; // the offset this app used to patch by mistake
      expect(parseAppConf(wrongByte).tc_enabled).toBe(false);

      const chukOn = makeAppConf(FW_6X, 0);
      chukOn[170] = 1;
      expect(parseAppConf(chukOn).tc_enabled).toBe(true);
    });

    it('accepts APPCONF buffers of every supported firmware layout', () => {
      expect(validateAppConfTcLayout(makeAppConf(FW_6X))).toEqual({ ok: true });
      expect(validateAppConfTcLayout(makeAppConf(FW_5_03))).toEqual({ ok: true });
      expect(validateAppConfTcLayout(makeAppConf(FW_7_00))).toEqual({ ok: true });
      expect(validateAppConfTcLayout(makeAppConf(FW_7_DEV))).toEqual({ ok: true });
    });

    it('rejects an APPCONF with an unknown signature and reports it', () => {
      const buf = makeAppConf(FW_6X);
      buf[3] ^= 0xff;
      const result = validateAppConfTcLayout(buf);
      expect(result.ok).toBe(false);
      expect(result.ok === false && result.reason).toMatch(/signature/i);
    });

    it('rejects an APPCONF that is too short', () => {
      const buf = makeAppConf(FW_6X).slice(0, 100);
      expect(validateAppConfTcLayout(buf).ok).toBe(false);
    });

    it('rejects an APPCONF whose boolean bytes are not 0/1', () => {
      const buf = makeAppConf(FW_6X);
      buf[132] = 0x42;
      expect(validateAppConfTcLayout(buf).ok).toBe(false);
    });

    it('rejects an APPCONF whose tc_max_diff is not a sane value', () => {
      const buf = makeAppConf(FW_6X);
      writeFloat32Auto(buf, 171, 9e9);
      expect(validateAppConfTcLayout(buf).ok).toBe(false);
    });

    it('verifies a write only when tc bytes match and nothing else changed', () => {
      const original = makeAppConf(FW_6X, 0);
      const expected = updateAppConfTractionControl(original, true);

      expect(verifyAppConfTcWrite(original, expected, true)).toEqual({ ok: true });

      const tcNotApplied = new Uint8Array(original);
      expect(verifyAppConfTcWrite(original, tcNotApplied, true).ok).toBe(false);

      const collateral = new Uint8Array(expected);
      collateral[10] = 0x7f;
      expect(verifyAppConfTcWrite(original, collateral, true).ok).toBe(false);

      expect(verifyAppConfTcWrite(original, new Uint8Array(150), true).ok).toBe(false);
    });
  });

  describe('Drive Modes & COMM_SET_MCCONF_TEMP', () => {
    it('builds COMM_SET_MCCONF_TEMP packet with drive mode scaling', () => {
      const packet = buildSetMcConfTemp({
        store: false,
        forwardCan: true,
        ack: false,
        divideByControllers: false,
        currentMinScale: 0.85,
        currentMaxScale: 0.75,
        inCurrentMin: -25.0,
        inCurrentMax: 45.0,
      });

      const decoded = decode(packet);
      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_SET_MCCONF_TEMP);

      const payload = decoded!.payload;
      expect(payload[0]).toBe(0); // store: false
      expect(payload[1]).toBe(1); // forwardCan: true
      expect(payload[2]).toBe(0); // ack: false

      expect(readFloat32Auto(payload, 4)).toBeCloseTo(0.85, 2); // currentMinScale
      expect(readFloat32Auto(payload, 8)).toBeCloseTo(0.75, 2); // currentMaxScale
      expect(readFloat32Auto(payload, 12)).toBeCloseTo(-250000, 0); // minErpm (unrestricted default)
      expect(readFloat32Auto(payload, 16)).toBeCloseTo(250000, 0); // maxErpm (unrestricted default)
      expect(readFloat32Auto(payload, 20)).toBeCloseTo(-0.98, 2); // minDuty
      expect(readFloat32Auto(payload, 24)).toBeCloseTo(0.98, 2); // maxDuty
      expect(readFloat32Auto(payload, 36)).toBeCloseTo(-25.0, 2); // inCurrentMin
      expect(readFloat32Auto(payload, 40)).toBeCloseTo(45.0, 2); // inCurrentMax
    });

    it('builds COMM_GET_MCCONF_TEMP packet', () => {
      const packet = buildGetMcConfTemp();
      const decoded = decode(packet);
      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_GET_MCCONF_TEMP);
    });

    it('parses COMM_GET_MCCONF_TEMP response payload', () => {
      const payload = new Uint8Array(44);
      writeFloat32Auto(payload, 0, 0.8); // current_min_scale
      writeFloat32Auto(payload, 4, 0.75); // current_max_scale
      writeFloat32Auto(payload, 8, -50000); // min_erpm
      writeFloat32Auto(payload, 12, 60000); // max_erpm
      writeFloat32Auto(payload, 16, -0.9); // min_duty
      writeFloat32Auto(payload, 20, 0.9); // max_duty
      writeFloat32Auto(payload, 24, -1000000); // watt_min
      writeFloat32Auto(payload, 28, 1200000); // watt_max
      writeFloat32Auto(payload, 32, -35.0); // in_current_min
      writeFloat32Auto(payload, 36, 55.0); // in_current_max

      const tempConf = parseMcConfTemp(payload);
      expect(tempConf.current_min_scale).toBeCloseTo(0.8, 2);
      expect(tempConf.current_max_scale).toBeCloseTo(0.75, 2);
      expect(tempConf.in_current_min).toBeCloseTo(-35.0, 2);
      expect(tempConf.in_current_max).toBeCloseTo(55.0, 2);
    });
  });

  describe('CAN Bus Multi-ESC Forwarding for slave controllers', () => {
    it('wraps COMM_GET_MCCONF in COMM_FORWARD_CAN for slave ESC ID 2', () => {
      const innerCmd = new Uint8Array([COMM_PACKET_ID.COMM_GET_MCCONF]);
      const canPacket = buildForwardCan(2, innerCmd);
      const decoded = decode(canPacket);

      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_FORWARD_CAN);
      expect(decoded?.payload[0]).toBe(2); // Slave CAN ID
      expect(decoded?.payload[1]).toBe(COMM_PACKET_ID.COMM_GET_MCCONF);
    });

    it('wraps COMM_SET_APPCONF in COMM_FORWARD_CAN for slave ESC ID 48', () => {
      const dummyApp = new Uint8Array([COMM_PACKET_ID.COMM_SET_APPCONF, 0x12, 0x34]);
      const canPacket = buildForwardCan(48, dummyApp);
      const decoded = decode(canPacket);

      expect(decoded).not.toBeNull();
      expect(decoded?.cmdId).toBe(COMM_PACKET_ID.COMM_FORWARD_CAN);
      expect(decoded?.payload[0]).toBe(48); // Slave CAN ID
      expect(decoded?.payload[1]).toBe(COMM_PACKET_ID.COMM_SET_APPCONF);
    });
  });

  describe('Zustand Store Multi-ESC Management & Tuning Controls', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useVescStore } = require('../store/useVescStore');

    it('initializes with default multi-ESC support [0] (master only until CAN discovery)', () => {
      const polled = useVescStore.getState().polledEscIds;
      expect(polled).toContain(0);
      expect(polled.length).toBe(1);
    });

    it('stores and updates drive mode profiles with custom limits including top speed', async () => {
      const initialProfiles = useVescStore.getState().driveModeProfiles;
      expect(initialProfiles[1].current_scale).toBe(45);
      expect(initialProfiles[1].max_speed).toBe(25);
      expect(initialProfiles[2].current_scale).toBe(75);
      expect(initialProfiles[2].max_speed).toBe(45);
      expect(initialProfiles[3].current_scale).toBe(100);
      expect(initialProfiles[3].max_speed).toBe(0);

      await useVescStore.getState().updateDriveModeProfile(1, {
        current_scale: 50,
        brake_scale: 65,
        max_watt: 950,
        max_speed: 30,
      });

      const updated = useVescStore.getState().driveModeProfiles[1];
      expect(updated.current_scale).toBe(50);
      expect(updated.brake_scale).toBe(65);
      expect(updated.max_watt).toBe(950);
      expect(updated.max_speed).toBe(30);

      // Update gear 2 and gear 3 top speeds
      await useVescStore.getState().updateDriveModeProfile(2, {
        max_speed: 40,
      });
      expect(useVescStore.getState().driveModeProfiles[2].max_speed).toBe(40);

      await useVescStore.getState().updateDriveModeProfile(3, {
        max_speed: 65,
      });
      expect(useVescStore.getState().driveModeProfiles[3].max_speed).toBe(65);
    });

    it('supports toggling off drive mode to 0 (unrestricted in RAM)', async () => {
      const success = await useVescStore.getState().setDriveMode(0, 'all');
      expect(success).toBe(true);
      expect(useVescStore.getState().driveMode).toBe(0);
    });

    it('allows adding and removing custom CAN slave IDs', async () => {
      await useVescStore.getState().addConfiguredEscId(48);
      expect(useVescStore.getState().polledEscIds).toContain(48);

      await useVescStore.getState().removeConfiguredEscId(48);
      expect(useVescStore.getState().polledEscIds).not.toContain(48);

      // Ensures Master ESC 0 cannot be removed
      await useVescStore.getState().removeConfiguredEscId(0);
      expect(useVescStore.getState().polledEscIds).toContain(0);
    });

    it('toggles traction control state once the write is verified', async () => {
      const initialTc = useVescStore.getState().tractionControlEnabled;
      await useVescStore.getState().toggleTractionControl('all');
      expect(useVescStore.getState().tractionControlEnabled).toBe(!initialTc);
    });

    it('applies temporary motor and battery current limits via applyMcConfig', async () => {
      const success = await useVescStore.getState().applyMcConfig(0, {
        current_max: 55.0,
        current_min: -45.0,
        in_current_max: 40.0,
        in_current_min: -20.0,
      });

      expect(success).toBe(true);
      const updated = useVescStore.getState().mcConfigs[0];
      expect(updated).toBeDefined();
      expect(updated?.current_max).toBeCloseTo(55.0, 1);
      expect(updated?.current_min).toBeCloseTo(-45.0, 1);
      expect(updated?.in_current_max).toBeCloseTo(40.0, 1);
      expect(updated?.in_current_min).toBeCloseTo(-20.0, 1);
    });

    it('synchronizes hardware parameters on connect', async () => {
      await expect(useVescStore.getState().syncHardwareOnConnect()).resolves.not.toThrow();
    });
  });
});
