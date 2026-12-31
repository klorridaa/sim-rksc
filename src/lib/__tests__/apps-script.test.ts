import { afterEach, describe, expect, it, vi } from "vitest";

import { ConfigError, callAppsScript, toSettings } from "@/lib/apps-script";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.APPS_SCRIPT_URL;
  delete process.env.APPS_SCRIPT_SECRET;
});

describe("apps-script client", () => {
  it("wajib APPS_SCRIPT_URL dan APPS_SCRIPT_SECRET", async () => {
    await expect(callAppsScript("summary.get")).rejects.toThrow(ConfigError);
  });

  it("kirim { secret, action, payload } dan kembalikan data", async () => {
    process.env.APPS_SCRIPT_URL = "https://script.google.com/macros/s/test/exec";
    process.env.APPS_SCRIPT_SECRET = "rahasia";
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://script.google.com/macros/s/test/exec");
      expect(init.method).toBe("POST");
      return Response.json({ ok: true, data: { saldo: 12500 } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await callAppsScript("summary.get", { foo: "bar" });
    expect(data).toEqual({ saldo: 12500 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(String(init.body))).toEqual({
      secret: "rahasia",
      action: "summary.get",
      payload: { foo: "bar" },
    });
  });

  it("mapper public settings tidak menyertakan qris_static", () => {
    const mapped = toSettings({
      periode_tagihan: "bulanan",
      nominal_default: 2000,
      wa_aktif: "6281234500000",
      periode_aktif: "2026/12",
      wa_numbers_json: "[]",
    });
    expect(JSON.stringify(mapped)).not.toContain("qris_static");
    expect(mapped.waNumbers[0].nomor).toBe("6281234500000");
  });
});
