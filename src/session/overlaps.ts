import type { OverlapZone } from "./types";
import { marketById } from "./markets";
import { marketUtcOffsetMinutes } from "./status";

export const OVERLAP_WINDOWS_UTC: Record<OverlapZone, { startSeconds: number; endSeconds: number }> = {
  1: { startSeconds: 0, endSeconds: 7200 },
  2: { startSeconds: 25200, endSeconds: 39600 },
  3: { startSeconds: 45000, endSeconds: 61200 },
  4: { startSeconds: 68400, endSeconds: 72000 },
  5: { startSeconds: 72000, endSeconds: 75600 },
};

export function activeOverlapZones(instantMs: number): OverlapZone[] {
  const d = new Date(instantMs);
  const sec = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
  const zones: OverlapZone[] = [];
  if (0 < sec && sec < 7200) zones.push(1);
  if (25200 < sec && sec < 39600) zones.push(2);
  if (45000 < sec && sec < 61200) zones.push(3);
  const ny = marketById("newyork");
  const dstOn = marketUtcOffsetMinutes(ny, instantMs) > -5 * 60;
  if (dstOn) {
    if (68400 < sec && sec < 72000) zones.push(4);
  } else if (68400 < sec && sec < 75600) {
    zones.push(4, 5);
  }
  return zones;
}
