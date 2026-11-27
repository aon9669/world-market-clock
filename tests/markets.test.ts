import { describe, expect, it } from "vitest";
import { MARKETS, marketById } from "../src/session/markets";
import type { MarketId } from "../src/session/types";

const SECONDS: Record<MarketId, { open: number; close: number }> = {
  wellington: { open: 36000, close: 60300 },
  sydney: { open: 36000, close: 57600 },
  tokyo: { open: 32400, close: 54000 },
  singapore: { open: 32400, close: 61200 },
  shanghai: { open: 34200, close: 54000 },
  hongkong: { open: 34200, close: 57600 },
  mumbai: { open: 33300, close: 55800 },
  dubai: { open: 36000, close: 53100 },
  moscow: { open: 35400, close: 67140 },
  riyadh: { open: 36000, close: 55200 },
  johannesburg: { open: 32400, close: 61200 },
  zurich: { open: 32400, close: 63000 },
  frankfurt: { open: 32400, close: 63000 },
  london: { open: 28800, close: 59100 },
  saopaulo: { open: 36000, close: 60900 },
  newyork: { open: 34200, close: 57600 },
  toronto: { open: 34200, close: 57600 },
  chicago: { open: 30600, close: 54000 },
};

const LABELS: Record<MarketId, string> = {
  wellington: "NZX - WELLINGTON",
  sydney: "ASX - SYDNEY",
  tokyo: "JPX - TOKYO",
  singapore: "SGX - SINGAPORE",
  shanghai: "SSE - SHANGHAI",
  hongkong: "HKEX - HONG KONG",
  mumbai: "NSE - MUMBAI",
  dubai: "DFM - DUBAI",
  moscow: "MOEX - MOSCOW",
  riyadh: "TADAWUL - RIYADH",
  johannesburg: "JSE - JOHANNESBURG",
  zurich: "SIX - ZURICH",
  frankfurt: "FWB - FRANKFURT",
  london: "LSE - LONDON",
  saopaulo: "BM&FBOVESPA - SÃO PAULO",
  newyork: "NYSE, NASDAQ - NEW YORK",
  toronto: "TSX - TORONTO",
  chicago: "NYSE - CHICAGO",
};

const IANA: Record<MarketId, string> = {
  wellington: "Pacific/Auckland",
  sydney: "Australia/Sydney",
  tokyo: "Asia/Tokyo",
  singapore: "Asia/Singapore",
  shanghai: "Asia/Shanghai",
  hongkong: "Asia/Hong_Kong",
  mumbai: "Asia/Kolkata",
  dubai: "Asia/Dubai",
  moscow: "Europe/Moscow",
  riyadh: "Asia/Riyadh",
  johannesburg: "Africa/Johannesburg",
  zurich: "Europe/Zurich",
  frankfurt: "Europe/Berlin",
  london: "Europe/London",
  saopaulo: "America/Sao_Paulo",
  newyork: "America/New_York",
  toronto: "America/Toronto",
  chicago: "America/Chicago",
};

const RINGS: Record<MarketId, { inner: number; outer: number }> = {
  wellington: { inner: 220, outer: 234 },
  saopaulo: { inner: 220, outer: 234 },
  dubai: { inner: 220, outer: 234 },
  sydney: { inner: 202, outer: 216 },
  chicago: { inner: 202, outer: 216 },
  riyadh: { inner: 202, outer: 216 },
  mumbai: { inner: 184, outer: 198 },
  toronto: { inner: 184, outer: 198 },
  newyork: { inner: 164, outer: 180 },
  singapore: { inner: 164, outer: 180 },
  hongkong: { inner: 147, outer: 162 },
  johannesburg: { inner: 129, outer: 144 },
  shanghai: { inner: 129, outer: 144 },
  tokyo: { inner: 111, outer: 126 },
  moscow: { inner: 111, outer: 126 },
  frankfurt: { inner: 94, outer: 108 },
  zurich: { inner: 76, outer: 90 },
  london: { inner: 59, outer: 73 },
};

const DOTS: MarketId[] = [
  "wellington",
  "sydney",
  "singapore",
  "hongkong",
  "shanghai",
  "tokyo",
  "riyadh",
  "london",
  "newyork",
];

describe("MARKETS catalogue", () => {
  it("has exactly 18 unique markets", () => {
    expect(MARKETS).toHaveLength(18);
    expect(new Set(MARKETS.map((m) => m.id)).size).toBe(18);
  });

  // B10: This test was proven able to fail by temporarily setting London closeSeconds
  // to 59400 (16:30); npm test -- tests/markets.test.ts failed, then the value was
  // reverted to 59100 (16:25) and the test passed again.
  it("matches open/close seconds including London 16:25, Moscow 09:50–18:39, Dubai 14:45, São Paulo 16:55, Chicago 08:30–15:00", () => {
    for (const [id, sec] of Object.entries(SECONDS) as [MarketId, { open: number; close: number }][]) {
      const m = marketById(id);
      expect(m.openSeconds, id).toBe(sec.open);
      expect(m.closeSeconds, id).toBe(sec.close);
    }
  });

  it("uses the specified labels, IANA zones, rings, weekends, and dots", () => {
    for (const m of MARKETS) {
      expect(m.arcLabel).toBe(LABELS[m.id]);
      expect(m.ianaTz).toBe(IANA[m.id]);
      expect(m.ring).toEqual(RINGS[m.id]);
      if (m.id === "dubai" || m.id === "riyadh") {
        expect([...m.weekend].sort()).toEqual([5, 6]);
      } else {
        expect([...m.weekend].sort()).toEqual([0, 6]);
      }
      expect(m.hasDot).toBe(DOTS.includes(m.id));
    }
  });
});
