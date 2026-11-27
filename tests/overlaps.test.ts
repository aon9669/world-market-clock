import { describe, expect, it } from "vitest";
import { activeOverlapZones } from "../src/session/overlaps";
import { utcMs } from "./helpers";

describe("activeOverlapZones", () => {
  it("maps the specified UTC instants to zones", () => {
    expect(activeOverlapZones(utcMs("2026-06-10T01:00:00Z"))).toEqual([1]);
    expect(activeOverlapZones(utcMs("2026-06-10T09:00:00Z"))).toEqual([2]);
    expect(activeOverlapZones(utcMs("2026-06-10T14:00:00Z"))).toEqual([3]);
    expect(activeOverlapZones(utcMs("2026-01-15T19:30:00Z")).sort()).toEqual([4, 5]);
    expect(activeOverlapZones(utcMs("2026-07-15T19:30:00Z"))).toEqual([4]);
    expect(activeOverlapZones(utcMs("2026-11-27T03:55:04Z"))).toEqual([]);
  });
});
