import { describe, expect, it } from "vitest";
import { MARKETS, marketById } from "../src/session/markets";
import { defaultHolidays } from "../src/session/holidayProvider";
import { isOpen, marketUtcOffsetMinutes } from "../src/session/status";
import type { Market } from "../src/session/types";

// 2026-06-10 and 2026-12-09 are normal non-holiday Wednesdays for all 18 markets
// (2026-12-16 is Day of Reconciliation, a Johannesburg holiday in holidays.json).
const WEDNESDAYS = ["2026-06-10", "2026-12-09"];

function atLocal(market: Market, date: string, h: number, mi: number, s: number): number {
  const [y, mo, d] = date.split("-").map(Number);
  const wallUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  const guessOff = marketUtcOffsetMinutes(market, Date.UTC(y, mo - 1, d, 12, 0, 0));
  const firstGuess = wallUtc - guessOff * 60_000;
  const refinedOff = marketUtcOffsetMinutes(market, firstGuess);
  return wallUtc - refinedOff * 60_000;
}

describe("isOpen hours and weekends", () => {
  it("is true strictly between open and close, false at the exact ends, on June and December Wednesdays", () => {
    for (const m of MARKETS) {
      for (const day of WEDNESDAYS) {
        const openH = Math.floor(m.openSeconds / 3600);
        const openM = Math.floor((m.openSeconds % 3600) / 60);
        const openS = m.openSeconds % 60;
        const closeH = Math.floor(m.closeSeconds / 3600);
        const closeM = Math.floor((m.closeSeconds % 3600) / 60);
        const closeS = m.closeSeconds % 60;
        const mid = atLocal(m, day, openH, openM, openS) + 60_000; // one minute after open
        expect(isOpen(m, atLocal(m, day, openH, openM, openS), defaultHolidays), `${m.id} ${day} exact open`).toBe(false);
        expect(isOpen(m, atLocal(m, day, openH, openM, openS) - 1000, defaultHolidays), `${m.id} ${day} 1s before open`).toBe(false);
        expect(isOpen(m, atLocal(m, day, openH, openM, openS) + 1000, defaultHolidays), `${m.id} ${day} 1s after open`).toBe(true);
        expect(isOpen(m, mid, defaultHolidays), `${m.id} ${day} mid`).toBe(true);
        expect(isOpen(m, atLocal(m, day, closeH, closeM, closeS) - 1000, defaultHolidays), `${m.id} ${day} 1s before close`).toBe(true);
        expect(isOpen(m, atLocal(m, day, closeH, closeM, closeS), defaultHolidays), `${m.id} ${day} exact close`).toBe(false);
        expect(isOpen(m, atLocal(m, day, closeH, closeM, closeS) + 1000, defaultHolidays), `${m.id} ${day} 1s after close`).toBe(false);
      }
    }
  });

  it("closes Dubai and Riyadh on Friday and Saturday, opens them on a non-holiday Sunday; others closed Sat–Sun and open Monday", () => {
    // 2026-06-14 Sunday, 2026-06-15 Monday, 2026-06-19 Friday, 2026-06-20 Saturday.
    const sun = "2026-06-14";
    const mon = "2026-06-15";
    const fri = "2026-06-19";
    const sat = "2026-06-20";
    for (const m of MARKETS) {
      const midH = Math.floor((m.openSeconds + 3600) / 3600);
      if (m.id === "dubai" || m.id === "riyadh") {
        expect(isOpen(m, atLocal(m, fri, midH, 0, 0), defaultHolidays), `${m.id} Friday`).toBe(false);
        expect(isOpen(m, atLocal(m, sat, midH, 0, 0), defaultHolidays), `${m.id} Saturday`).toBe(false);
        expect(isOpen(m, atLocal(m, sun, midH, 0, 0), defaultHolidays), `${m.id} Sunday`).toBe(true);
      } else {
        expect(isOpen(m, atLocal(m, sat, midH, 0, 0), defaultHolidays), `${m.id} Saturday`).toBe(false);
        expect(isOpen(m, atLocal(m, sun, midH, 0, 0), defaultHolidays), `${m.id} Sunday`).toBe(false);
        expect(isOpen(m, atLocal(m, mon, midH, 0, 0), defaultHolidays), `${m.id} Monday`).toBe(true);
      }
    }
  });

  it("keeps Tokyo, Hong Kong, Shanghai, and Singapore open through mid-session (no lunch)", () => {
    const tokyo = marketById("tokyo");
    // 2026-06-10 Wednesday 12:00 JST
    expect(isOpen(tokyo, atLocal(tokyo, "2026-06-10", 12, 0, 0), defaultHolidays)).toBe(true);
    for (const id of ["hongkong", "shanghai", "singapore"] as const) {
      const m = marketById(id);
      expect(isOpen(m, atLocal(m, "2026-06-10", 12, 0, 0), defaultHolidays), id).toBe(true);
    }
  });
});
