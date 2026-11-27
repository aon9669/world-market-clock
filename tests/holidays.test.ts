import { describe, expect, it, vi } from "vitest";
import { defaultHolidays, StaticHolidayProvider } from "../src/session/holidayProvider";
import { MARKETS, marketById } from "../src/session/markets";
import { isOpen, marketUtcOffsetMinutes } from "../src/session/status";
import type { MarketId } from "../src/session/types";
import holidays from "../src/session/holidays.json";

describe("StaticHolidayProvider", () => {
  it("reports 2026 as the only covered year", () => {
    expect(defaultHolidays.yearsCovered()).toEqual([2026]);
  });

  it("returns false and does not throw for 2027-01-01 on every market", () => {
    for (const m of MARKETS) {
      expect(defaultHolidays.isHoliday(m.id, { year: 2027, month: 1, day: 1 })).toBe(false);
    }
  });

  it("lists every 2026 date in the data file as a holiday, and a neighbouring weekday as not", () => {
    const yearData = (holidays as { "2026": Record<string, string[]> })["2026"];
    for (const m of MARKETS) {
      const dates = yearData[m.id];
      expect(dates?.length, m.id).toBeGreaterThan(0);
      for (const iso of dates) {
        const [y, mo, d] = iso.split("-").map(Number);
        expect(defaultHolidays.isHoliday(m.id, { year: y, month: mo, day: d }), `${m.id} ${iso}`).toBe(true);
      }
    }
    // Neighbouring non-holiday: New York 2026-01-02 (Friday after New Year's Day)
    expect(defaultHolidays.isHoliday("newyork", { year: 2026, month: 1, day: 2 })).toBe(false);
  });

  it("treats an empty provider as having no holidays", () => {
    const empty = new StaticHolidayProvider({});
    expect(empty.yearsCovered()).toEqual([]);
    expect(empty.isHoliday("london", { year: 2026, month: 1, day: 1 })).toBe(false);
  });
});

function atLocalId(id: MarketId, date: string, h: number, mi: number, s: number): number {
  const m = marketById(id);
  const [y, mo, d] = date.split("-").map(Number);
  const wallUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  const guessOff = marketUtcOffsetMinutes(m, Date.UTC(y, mo - 1, d, 12, 0, 0));
  const firstGuess = wallUtc - guessOff * 60_000;
  const refinedOff = marketUtcOffsetMinutes(m, firstGuess);
  return wallUtc - refinedOff * 60_000;
}

describe("isOpen on holidays", () => {
  it("is closed all local day on each 2026 holiday, even on a weekday, and open on a neighbouring non-holiday weekday during session", () => {
    const yearData = (holidays as { "2026": Record<string, string[]> })["2026"];
    for (const m of MARKETS) {
      for (const iso of yearData[m.id]) {
        const midHour = Math.floor((m.openSeconds + 60) / 3600);
        const midMin = Math.floor(((m.openSeconds + 60) % 3600) / 60);
        expect(isOpen(m, atLocalId(m.id, iso, midHour, midMin, 0), defaultHolidays), `${m.id} ${iso}`).toBe(false);
      }
    }
    // New York 2026-01-02 is a Friday, not a holiday, during session
    const ny = marketById("newyork");
    expect(isOpen(ny, atLocalId("newyork", "2026-01-02", 10, 0, 0), defaultHolidays)).toBe(true);
  });
});

describe("missing-year warning deduplication", () => {
  it("M18: warns only once per uncovered holiday year instead of repeating on every call", () => {
    const provider = new StaticHolidayProvider(holidays as Record<string, Record<string, string[]>>);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      for (const m of MARKETS) {
        expect(provider.isHoliday(m.id, { year: 2027, month: 1, day: 1 })).toBe(false);
      }
      expect(warnSpy).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
