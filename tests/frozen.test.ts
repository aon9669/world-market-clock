import { describe, expect, it } from "vitest";
import { MARKETS } from "../src/session/markets";
import { defaultHolidays } from "../src/session/holidayProvider";
import { isOpen } from "../src/session/status";
import { FROZEN_UTC_MS } from "./helpers";

const OPEN: string[] = ["sydney", "tokyo", "singapore", "shanghai", "hongkong", "mumbai"];
const CLOSED: string[] = [
  "wellington",
  "dubai",
  "moscow",
  "riyadh",
  "johannesburg",
  "zurich",
  "frankfurt",
  "london",
  "saopaulo",
  "newyork",
  "toronto",
  "chicago",
];

describe("frozen instant 2026-11-27 03:55:04 UTC", () => {
  it("marks the expected markets open and closed (Wellington closed past 16:45 NZDT)", () => {
    for (const m of MARKETS) {
      const open = isOpen(m, FROZEN_UTC_MS, defaultHolidays);
      if (OPEN.includes(m.id)) expect(open, m.id).toBe(true);
      else if (CLOSED.includes(m.id)) expect(open, m.id).toBe(false);
      else throw new Error(`unlisted market ${m.id}`);
    }
  });
});
