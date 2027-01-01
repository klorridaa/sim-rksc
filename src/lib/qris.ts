import QRCode from "qrcode";

export type Tlv = { tag: string; length: number; value: string };

const UNAMBIGUOUS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // tanpa 0/O/1/I/L (mudah salah baca)

export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(input)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function encodeTlv(tag: string, value: string): string {
  const len = new TextEncoder().encode(value).length;
  if (len > 99) throw new Error(`Nilai TLV tag ${tag} terlalu panjang`);
  return `${tag}${String(len).padStart(2, "0")}${value}`;
}

export function parseTlv(input: string): Tlv[] {
  const out: Tlv[] = [];
  let i = 0;
  while (i < input.length) {
    const tag = input.slice(i, i + 2);
    const lenStr = input.slice(i + 2, i + 4);
    if (tag.length !== 2 || lenStr.length !== 2 || !/^\d{2}$/.test(lenStr)) {
      throw new Error("Format TLV QRIS tidak valid");
    }
    const length = Number(lenStr);
    const value = input.slice(i + 4, i + 4 + length);
    if (value.length !== length) throw new Error("Panjang TLV QRIS tidak valid");
    out.push({ tag, length, value });
    i += 4 + length;
  }
  return out;
}

export function verifyQrisCrc(payload: string): boolean {
  if (payload.length < 8) return false;
  const expected = payload.slice(-4);
  if (!/^[0-9A-F]{4}$/.test(expected)) return false;
  return crc16Ccitt(payload.slice(0, -4)) === expected;
}

export function convertStaticToDynamicQris(staticQris: string, nominal: number): string {
  if (!verifyQrisCrc(staticQris)) throw new Error("QRIS statis tidak valid (CRC tidak cocok)");
  if (!Number.isInteger(nominal) || nominal <= 0) {
    throw new Error("Nominal QRIS harus bilangan bulat positif");
  }

  const body = staticQris.slice(0, -8); // buang "6304" + 4 digit CRC
  const tlvs = parseTlv(body);
  if (!tlvs.some((t) => t.tag === "01")) throw new Error("QRIS statis tidak punya Tag 01");

  let out = "";
  let amountWritten = false;
  for (const tlv of tlvs) {
    if (tlv.tag === "63") continue;
    if (tlv.tag === "01") {
      out += encodeTlv("01", "12");
      continue;
    }
    if (tlv.tag === "54") {
      out += encodeTlv("54", String(nominal));
      amountWritten = true;
      continue;
    }
    if (tlv.tag === "58" && !amountWritten) {
      out += encodeTlv("54", String(nominal));
      amountWritten = true;
    }
    out += encodeTlv(tlv.tag, tlv.value);
  }
  if (!amountWritten) out += encodeTlv("54", String(nominal));

  const withCrcHeader = out + "6304";
  return withCrcHeader + crc16Ccitt(withCrcHeader);
}

export function generateSecureCode(length: number): string {
  if (!Number.isInteger(length) || length <= 0) throw new Error("Panjang kode tidak valid");
  const bytes = new Uint8Array(length);
  const limit = 256 - (256 % UNAMBIGUOUS.length); // rejection sampling, tanpa bias modulo
  let out = "";
  while (out.length < length) {
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < limit) out += UNAMBIGUOUS[b % UNAMBIGUOUS.length];
      if (out.length === length) break;
    }
  }
  return out;
}

export function generateConfirmationCode(): string {
  return generateSecureCode(4);
}

export function generateTemporaryPassword(): string {
  // 12 char unambiguous, aman disampaikan manual (WA/lisan) tanpa salah baca.
  return generateSecureCode(12);
}

export async function generateQrisImage(payload: string): Promise<{ dataUrl: string; svg: string }> {
  const [dataUrl, svg] = await Promise.all([
    QRCode.toDataURL(payload, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: "M",
      color: { dark: "#0F1432", light: "#FFFFFF" },
    }),
    QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" }),
  ]);
  return { dataUrl, svg };
}
