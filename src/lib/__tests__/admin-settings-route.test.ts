import { describe, expect, it } from "vitest";

import { validatePatch } from "@/app/api/admin/settings/route";

const VALID_QRIS = "0002010102112653001614ID.CO.QRIS.WWW022015ID2020033100455238030503UMI5204454953033605802ID5916KAS KELAS CIPHER6007CILACAP6304F055";

describe("admin settings validatePatch", () => {
  it("terima qris_static valid dan normalisasi trim", () => {
    expect(validatePatch({ qris_static: ` ${VALID_QRIS} ` })).toEqual({ qris_static: VALID_QRIS });
  });

  it("tolak qris_static CRC invalid", () => {
    expect(() => validatePatch({ qris_static: VALID_QRIS.slice(0, -1) + "0" })).toThrow(/CRC/i);
  });

  it("izinkan qris_static kosong untuk clear", () => {
    expect(validatePatch({ qris_static: "   " })).toEqual({ qris_static: "" });
  });
});
