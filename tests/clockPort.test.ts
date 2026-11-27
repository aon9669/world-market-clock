import { describe, expect, it } from "vitest";
import { fixedClock, systemNow } from "../src/clockPort";
import { utcMs } from "./helpers";

describe("ClockPort", () => {
  it("fixedClock returns the injected epoch ms", () => {
    const instant = utcMs("2026-11-27T03:55:04Z");
    const clock = fixedClock(instant);
    expect(clock.now()).toBe(instant);
    expect(clock.now()).toBe(instant);
  });

  it("systemNow returns a finite number", () => {
    const n = systemNow();
    expect(Number.isFinite(n)).toBe(true);
  });
});
