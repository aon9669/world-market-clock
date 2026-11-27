import { describe, expect, it } from "vitest";
import { renderClockFace } from "../src/render/ClockFace";
import { arcStartDeg, handAngles, positiveMod } from "../src/session/angles";
import { defaultHolidays } from "../src/session/holidayProvider";
import { MARKETS, marketById } from "../src/session/markets";
import {
  formatOffsetLabel,
  formatTimePill,
  OFFSET_TOKENS,
  parseOffsetToken,
} from "../src/session/offsets";
import { isOpen } from "../src/session/status";
import { FROZEN_UTC_MS } from "./helpers";

const PLUS7 = 7 * 60;
const PLUS0 = 0;

describe("handAngles", () => {
  it("matches 10:55:04 in UTC+7 within 0.1 degrees", () => {
    const a = handAngles(FROZEN_UTC_MS, PLUS7);
    const hour = (360 * (10 + 55 / 60 + 4 / 3600)) / 24;
    const minute = (360 * (55 + 4 / 60)) / 60;
    const second = (360 * 4) / 60;
    expect(Math.abs(a.hourDeg - hour)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(a.minuteDeg - minute)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(a.secondDeg - second)).toBeLessThanOrEqual(0.1);
  });
});

describe("display timezone vs status", () => {
  it("keeps rendered open/closed states unchanged across display offsets while rotating arcs and hour hand by 360 * Δminutes / 1440", () => {
    const face7 = renderClockFace({
      instantMs: FROZEN_UTC_MS,
      displayOffsetMinutes: PLUS7,
      theme: "light",
      holidays: defaultHolidays,
      markets: MARKETS,
    });
    const face0 = renderClockFace({
      instantMs: FROZEN_UTC_MS,
      displayOffsetMinutes: PLUS0,
      theme: "light",
      holidays: defaultHolidays,
      markets: MARKETS,
    });
    const openStates7 = [...face7.querySelectorAll("[data-market]")].map(
      (el) => `${el.getAttribute("data-market")}:${el.getAttribute("data-open")}`
    );
    const openStates0 = [...face0.querySelectorAll("[data-market]")].map(
      (el) => `${el.getAttribute("data-market")}:${el.getAttribute("data-open")}`
    );
    expect(openStates0).toEqual(openStates7);

    const tokyo = marketById("tokyo");
    expect(isOpen(tokyo, FROZEN_UTC_MS, defaultHolidays)).toBe(true);
    const start7 = arcStartDeg(tokyo, FROZEN_UTC_MS, PLUS7);
    const start0 = arcStartDeg(tokyo, FROZEN_UTC_MS, PLUS0);
    const deltaDeg = 360 * ((PLUS0 - PLUS7) / 1440);
    expect(positiveMod(start0 - start7, 360)).toBeCloseTo(positiveMod(deltaDeg, 360), 5);

    const hands7 = handAngles(FROZEN_UTC_MS, PLUS7);
    const hands0 = handAngles(FROZEN_UTC_MS, PLUS0);
    expect(positiveMod(hands0.hourDeg - hands7.hourDeg, 360)).toBeCloseTo(positiveMod(deltaDeg, 360), 5);
  });
});

describe("offsets and time pill", () => {
  it("formats the frozen pill as UTC+7:00 10:55:04 and lists every offset token", () => {
    expect(formatTimePill(7 * 60, FROZEN_UTC_MS)).toBe("UTC+7:00 10:55:04");
    expect(OFFSET_TOKENS.join(",")).toBe(
      "-12,-11,-10,-9:30,-9,-8,-7,-6,-5,-4,-3:30,-3,-2,-1,+0,+1,+2,+3,+3:30,+4,+4:30,+5,+5:30,+5:45,+6,+6:30,+7,+8,+8:30,+8:45,+9,+9:30,+10,+10:30,+11,+12,+12:45,+13,+14"
    );
    expect(OFFSET_TOKENS).toContain("+5:45");
    expect(OFFSET_TOKENS).toContain("-9:30");
    expect(OFFSET_TOKENS).toHaveLength(39);
    expect(parseOffsetToken("+5:30")).toBe(330);
    expect(parseOffsetToken("-3:30")).toBe(-210);
  });

  it("formats timezone labels and negative time pills with the U+2212 minus sign (−)", () => {
    expect(formatOffsetLabel("-12")).toBe("UTC\u221212");
    expect(formatOffsetLabel("-9:30")).toBe("UTC\u22129:30");
    expect(formatOffsetLabel("+0")).toBe("UTC+0");
    expect(formatOffsetLabel("+5:45")).toBe("UTC+5:45");
    expect(formatTimePill(-5 * 60, FROZEN_UTC_MS)).toBe("UTC\u22125:00 22:55:04");
    expect(formatTimePill(-3.5 * 60, FROZEN_UTC_MS)).toBe("UTC\u22123:30 00:25:04");
  });
});
