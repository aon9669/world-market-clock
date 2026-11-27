import { describe, expect, it } from "vitest";
import { marketById } from "../src/session/markets";
import { defaultHolidays } from "../src/session/holidayProvider";
import { isOpen, marketUtcOffsetMinutes } from "../src/session/status";
import { utcMs } from "./helpers";

describe("DST offsets", () => {
  it("New York is UTC−5 in January 2026 and UTC−4 in July 2026", () => {
    const ny = marketById("newyork");
    expect(marketUtcOffsetMinutes(ny, utcMs("2026-01-15T12:00:00Z"))).toBe(-300);
    expect(marketUtcOffsetMinutes(ny, utcMs("2026-07-15T12:00:00Z"))).toBe(-240);
  });

  it("New York is closed at 09:29 and open at 09:31 local on Wednesday 2026-03-11 (after the second Sunday in March)", () => {
    const ny = marketById("newyork");
    // 2026-03-11 is in EDT (UTC−4). 09:29 EDT = 13:29 UTC; 09:31 EDT = 13:31 UTC.
    expect(isOpen(ny, utcMs("2026-03-11T13:29:00Z"), defaultHolidays)).toBe(false);
    expect(isOpen(ny, utcMs("2026-03-11T13:31:00Z"), defaultHolidays)).toBe(true);
  });

  it("London is UTC+1 in July 2026 and UTC+0 in January 2027", () => {
    const lon = marketById("london");
    expect(marketUtcOffsetMinutes(lon, utcMs("2026-07-15T12:00:00Z"))).toBe(60);
    expect(marketUtcOffsetMinutes(lon, utcMs("2027-01-15T12:00:00Z"))).toBe(0);
  });

  it("Sydney is UTC+11 in January 2026 and UTC+10 in June 2026; Wellington is +13 then +12", () => {
    const syd = marketById("sydney");
    const wel = marketById("wellington");
    expect(marketUtcOffsetMinutes(syd, utcMs("2026-01-15T12:00:00Z"))).toBe(11 * 60);
    expect(marketUtcOffsetMinutes(syd, utcMs("2026-06-15T12:00:00Z"))).toBe(10 * 60);
    expect(marketUtcOffsetMinutes(wel, utcMs("2026-01-15T12:00:00Z"))).toBe(13 * 60);
    expect(marketUtcOffsetMinutes(wel, utcMs("2026-06-15T12:00:00Z"))).toBe(12 * 60);
  });

  it("São Paulo stays UTC−3 in January and July 2026", () => {
    const sp = marketById("saopaulo");
    expect(marketUtcOffsetMinutes(sp, utcMs("2026-01-15T12:00:00Z"))).toBe(-180);
    expect(marketUtcOffsetMinutes(sp, utcMs("2026-07-15T12:00:00Z"))).toBe(-180);
  });
});
