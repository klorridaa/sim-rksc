import { describe, expect, it } from "vitest";

import {
  crc16Ccitt,
  generateConfirmationCode,
  generateTemporaryPassword,
  parseTlv,
  verifyQrisCrc,
  convertStaticToDynamicQris,
} from "@/lib/qris";

// EMVCo QRIS statis valid dengan CRC16-CCITT poly 0x1021, init 0xFFFF.
const STATIC_QRIS =
  "0002010102112653001614ID.CO.QRIS.WWW022015ID2020033100455238030503UMI5204454953033605802ID5916KAS KELAS CIPHER6007CILACAP6304F055";
const EXPECTED_DYNAMIC_2500 =
  "0002010102122653001614ID.CO.QRIS.WWW022015ID2020033100455238030503UMI520445495303360540425005802ID5916KAS KELAS CIPHER6007CILACAP63043CD6";

describe("qris", () => {
  it("hitung CRC16-CCITT sesuai EMVCo", () => {
    expect(crc16Ccitt(STATIC_QRIS.slice(0, -4))).toBe("F055");
    expect(crc16Ccitt(EXPECTED_DYNAMIC_2500.slice(0, -4))).toBe("3CD6");
    expect(verifyQrisCrc(STATIC_QRIS)).toBe(true);
    expect(verifyQrisCrc(EXPECTED_DYNAMIC_2500)).toBe(true);
  });

  it("tolak CRC invalid", () => {
    const tampered = STATIC_QRIS.slice(0, -1) + (STATIC_QRIS.endsWith("8") ? "9" : "8");
    expect(verifyQrisCrc(tampered)).toBe(false);
    expect(() => convertStaticToDynamicQris(tampered, 2500)).toThrow(/CRC/i);
  });

  it("konversi statis -> dinamis: tag 01 jadi 12, tag 54 sebelum 58, CRC dihitung ulang", () => {
    const dynamic = convertStaticToDynamicQris(STATIC_QRIS, 2500);
    expect(dynamic).toBe(EXPECTED_DYNAMIC_2500);

    const tlvs = parseTlv(dynamic.slice(0, -8));
    expect(tlvs.find((t) => t.tag === "01")?.value).toBe("12");
    const i54 = tlvs.findIndex((t) => t.tag === "54");
    const i58 = tlvs.findIndex((t) => t.tag === "58");
    expect(i54).toBeGreaterThan(-1);
    expect(i54).toBeLessThan(i58);
    expect(verifyQrisCrc(dynamic)).toBe(true);
  });

  it("replace tag 54 yang sudah ada dan tolak nominal tidak valid", () => {
    const withAmount = convertStaticToDynamicQris(EXPECTED_DYNAMIC_2500, 10000);
    expect(parseTlv(withAmount.slice(0, -8)).find((t) => t.tag === "54")?.value).toBe("10000");
    expect(parseTlv(withAmount.slice(0, -8)).filter((t) => t.tag === "54")).toHaveLength(1);
    expect(verifyQrisCrc(withAmount)).toBe(true);

    expect(() => convertStaticToDynamicQris(STATIC_QRIS, 0)).toThrow(/nominal/i);
    expect(() => convertStaticToDynamicQris(STATIC_QRIS, 12.5)).toThrow(/nominal/i);
  });

  it("kode konfirmasi 4 karakter alfanumerik unambiguous", () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (let i = 0; i < 50; i++) {
      const code = generateConfirmationCode();
      expect(code).toMatch(/^[A-Z0-9]{4}$/);
      for (const ch of code) expect(chars).toContain(ch);
    }
  });

  it("temporary password 12 karakter unambiguous", () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (let i = 0; i < 30; i++) {
      const pwd = generateTemporaryPassword();
      expect(pwd).toHaveLength(12);
      for (const ch of pwd) expect(chars).toContain(ch);
    }
  });
});
