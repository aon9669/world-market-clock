export interface ClockPort {
  now(): number;
}

export function systemNow(): number {
  return Date.now();
}

export function fixedClock(epochMs: number): ClockPort {
  return { now: () => epochMs };
}
